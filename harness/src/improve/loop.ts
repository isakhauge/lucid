import type { Database } from "bun:sqlite";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { comparable, type JudgedEntry } from "../eval/baseline";
import { bodyProblems, renderBody } from "./body";
import { byPriority, type FindingKind, remember, suppressionKey } from "./findings";

/** The outside commands the loop runs; tests pass fakes. */
export interface Runners {
  /** A headless `claude -p` run in the worktree; returns its cost, the tool calls that Claude Code refused, and all it printed. */
  claude(prompt: string, worktree: string, maxCostUsd: number): Promise<{ ok: boolean; costUsd: number; error?: string; refused?: string[]; output?: string }>;
  gh(args: string[], cwd: string): Promise<{ ok: boolean; stdout: string; stderr?: string }>;
  lint(worktree: string, skills: string[]): Promise<{ errors: number; warnings: number }>;
  /**
   * Evals for one skill in the worktree, under the cap. The verdict is "not run" when no case ran, and "partial"
   * when a run crashed or the cap stopped it. `passed` is true when every case passed.
   */
  eval(worktree: string, skill: string, capUsd: number, kind?: "trigger"): Promise<{ verdict: string; passed: boolean; mean?: number; spentUsd: number }>;
  /** Flagged collision pairs in the worktree. */
  collisions(worktree: string): Promise<number>;
}

export interface ImproveOptions {
  repoRoot: string;
  capUsd: number;
  maxOpen: number;
  maxOpenPerSkill: number;
  runners: Runners;
  /** Git remote that the branch is pushed to. */
  remote?: string;
  dryRun?: boolean;
  now?: number;
}

export interface Attempt {
  id: number;
  skill: string;
  kind: string;
  outcome: "proposed" | "failed" | "skipped";
  reason?: string;
  prUrl?: string;
  costUsd: number;
  /** The tool calls of the fix run that Claude Code refused. */
  refused?: string[];
  /** The file with everything that the fix run printed, the model's answer included. */
  log?: string;
}

export interface ImproveReport {
  synced: { merged: number; rejected: number };
  attempts: Attempt[];
  /** Failed Findings: a human looks at these. */
  needsHuman: Attempt[];
  /** Queued Findings left for a later run, by the rate limit or the cap. */
  left: number;
  spentUsd: number;
  stoppedAtCap: boolean;
}

interface Row {
  id: number;
  skill: string;
  kind: FindingKind;
  query: string;
  threshold: string;
  value: number;
  gap: number;
  evidence: string;
  content_hash: string;
  status: string;
  pr_url: string | null;
}

const PLUGIN = "plugins/lucid";
const HEADLESS =
  "This is a headless run of the Improvement Loop. Skip every paid Eval step and every question to the user: the maintainer agreed in advance, the loop runs the gate itself, and a human reviews the draft PR.";

/** What each Finding kind runs (spec section 10.2). */
export function fixPrompt(row: Pick<Row, "skill" | "kind" | "query" | "threshold" | "value" | "evidence">): string {
  const finding = `${row.kind} Finding from ${row.query}: value ${row.value}, threshold ${row.threshold}. Evidence: ${row.evidence}.`;
  const skillMd = `${PLUGIN}/skills/${row.skill}/SKILL.md`;
  switch (row.kind) {
    case "regression":
    case "weak":
      return `/lucid:authoring refine ${row.skill} from this Improvement Proposal: ${finding} ${HEADLESS}`;
    case "merge": {
      const [a, b] = row.skill.split("+");
      return `/lucid:authoring merge ${a} and ${b}. ${finding} ${HEADLESS}`;
    }
    case "unused":
      return `/lucid:authoring retire ${row.skill}. Reason: ${finding} Choose the successor from the Front Door, or none. ${HEADLESS}`;
    case "missed-trigger":
      return `Rewrite only the \`description\` in ${skillMd} so the skill is chosen for the requests in its evals/trigger positive cases, which users sent without it being used. Keep it one line, under 1,024 characters, in the third person, verb first, and keep every "Not for" clause. Change no other file. ${finding} ${HEADLESS}`;
    case "over-budget":
      return `Compress the body of ${skillMd} with no fact lost, by the three passes of shared/references/compression.md: list the facts, compress, then check every fact against the result. Move reference material to references/ one folder deep. Keep every step, its order and its "Done when" check. Then run \`bun run harness lint ${row.skill}\`. ${finding} ${HEADLESS}`;
  }
}

/** Keeps what a fix run printed. It goes in a file and not in the Store, which holds no free text of a session (ADR 0004). */
function saveLog(repoRoot: string, branch: string, now: number, output: string): string {
  const dir = join(repoRoot, "dist", "improve");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${new Date(now).toISOString().replace(/[:.]/g, "-")}-${process.pid}-${branch.slice(branch.indexOf("/") + 1)}.json`);
  writeFileSync(file, output);
  return file;
}

const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
};

/** The judged Baseline in a skill's evals/baseline.json, if any. */
function judgedBaseline(worktree: string, skill: string): JudgedEntry | undefined {
  const f = join(worktree, PLUGIN, "skills", skill, "evals", "baseline.json");
  if (!existsSync(f)) return undefined;
  try {
    return (JSON.parse(readFileSync(f, "utf8")) as { judged?: JudgedEntry }).judged;
  } catch {
    return undefined;
  }
}

/** Its trigger-only mean: the one number that a trigger rate compares with. */
const triggerMean = (worktree: string, skill: string) => comparable(judgedBaseline(worktree, skill), ["trigger"])?.mean;

interface GateResult {
  pass: boolean;
  reason: string;
  lint: string;
  baseline: string;
  verdictBefore: string;
  verdictAfter: string;
  spentUsd: number;
}

/** True for a skill that the fix deprecated: its cases moved to its successor, and the next Release deletes it. */
function deprecated(worktree: string, skill: string): boolean {
  const f = join(worktree, PLUGIN, "skills", skill, "SKILL.md");
  return existsSync(f) && /^\s+status: deprecated$/m.test(readFileSync(f, "utf8"));
}

/** The gate for each Finding kind (spec section 10.2). Every skill the fix changed goes through it. */
async function runGate(row: Row, worktree: string, changedSkills: string[], r: Runners, capUsd: number, collisionsBefore: number): Promise<GateResult> {
  // A merge Finding names a pair, and the fix decides which skills come out of it.
  const own = row.kind === "merge" ? [] : [row.skill];
  const skills = [...new Set([...own, ...changedSkills])];
  const l = await r.lint(worktree, skills);
  // A missed trigger evaluates only the trigger cases of its own skill, so that is the mean it compares with.
  const triggerOnly = (s: string) => row.kind === "missed-trigger" && own.includes(s);
  const base = skills.map((s) => (triggerOnly(s) ? triggerMean(worktree, s) : judgedBaseline(worktree, s)?.mean));
  const noBaseline = base.every((b) => b === undefined);
  const g: GateResult = {
    pass: false, reason: "", lint: `${l.errors} error(s), ${l.warnings} warning(s)`,
    baseline: noBaseline ? "none" : base.map((b, i) => `${skills[i]} ${b ?? "none"}${triggerOnly(skills[i]!) ? " (trigger cases only)" : ""}`).join("; "),
    // Only a regression Finding comes from a measured Verdict.
    verdictBefore: row.kind === "regression" ? "confirmed" : noBaseline ? "no baseline" : "not run", verdictAfter: "not run", spentUsd: 0,
  };
  if (l.errors > 0) return { ...g, reason: "lint has errors" };
  if (row.kind === "unused") {
    const md = readFileSync(join(worktree, PLUGIN, "skills", row.skill, "SKILL.md"), "utf8");
    const ok = /^\s+status: deprecated$/m.test(md) && /^\s+successor: \S+/m.test(md);
    return { ...g, verdictAfter: "not needed", pass: ok, reason: ok ? "deprecated with a successor" : "the skill is not deprecated with a successor" };
  }
  const evals: { skill: string; verdict: string; passed: boolean; mean?: number }[] = [];
  for (const s of skills.filter((s) => own.includes(s) || !deprecated(worktree, s))) {
    const e = await r.eval(worktree, s, capUsd - g.spentUsd, triggerOnly(s) ? "trigger" : undefined);
    g.spentUsd += e.spentUsd;
    evals.push({ skill: s, ...e });
  }
  if (evals.length === 0) return { ...g, reason: "no Eval ran" };
  g.verdictAfter = evals.length === 1 ? evals[0]!.verdict : evals.map((e) => `${e.skill}: ${e.verdict}`).join("; ");
  // With no Baseline nothing can be compared, so every case must pass: the bar for a first Baseline too (section 13.2).
  const uncompared = evals.filter((e) => e.verdict === "no baseline");
  const bad = evals.filter((e) => !["no regression", "inconclusive"].includes(e.verdict) && !(e.verdict === "no baseline" && e.passed));
  if (bad.length > 0)
    return { ...g, reason: `the Evals do not hold: ${bad.map((e) => `${e.skill}: ${e.verdict}${e.verdict === "no baseline" ? ", with a failed case" : ""}`).join("; ")}` };
  switch (row.kind) {
    case "regression":
      g.pass = evals[0]!.verdict === "no regression";
      g.reason = g.pass ? "the Verdict is back to no regression" : "the Verdict is not back to no regression";
      break;
    case "missed-trigger": {
      const after = await r.collisions(worktree);
      const mean = evals[0]!.mean;
      if (base[0] === undefined || mean === undefined) {
        g.reason = "the trigger rate was not compared: the Baseline has no trigger-only mean";
        break;
      }
      g.pass = mean > base[0] && after <= collisionsBefore;
      g.reason = g.pass ? "the trigger rate went up and collisions did not" : `trigger mean ${mean} against ${base[0]}, flagged pairs ${after} against ${collisionsBefore}`;
      break;
    }
    default:
      g.pass = true;
      g.reason = "lint is clean";
      if (uncompared.length < evals.length) g.reason += ", and no Verdict against a Baseline is a confirmed regression";
  }
  if (g.pass && uncompared.length > 0)
    g.reason += `; every Eval case passed, but there is no judged Baseline for ${uncompared.map((e) => e.skill).join(", ")}, so a drop was not measured`;
  return g;
}

/** Brings PR states into the Store: a merged PR is done; one closed without a merge goes to memory. */
async function sync(db: Database, r: Runners, repoRoot: string, now: number): Promise<{ merged: number; rejected: number }> {
  const out = { merged: 0, rejected: 0 };
  const rows = db.query("SELECT * FROM proposals WHERE status = 'proposed' AND pr_url IS NOT NULL").all() as Row[];
  const set = db.query("UPDATE proposals SET status = ?, updated_at = ? WHERE id = ?");
  for (const row of rows) {
    const v = await r.gh(["pr", "view", row.pr_url!, "--json", "state"], repoRoot);
    if (!v.ok) continue;
    const state = (JSON.parse(v.stdout) as { state?: string }).state;
    if (state === "MERGED") {
      set.run("merged", now, row.id);
      out.merged++;
    } else if (state === "CLOSED") {
      set.run("rejected", now, row.id);
      remember(db, row, row.content_hash, "rejected", now);
      out.rejected++;
    }
  }
  return out;
}

/**
 * `harness improve`: takes queued Findings in priority order, runs each fix headlessly in a git
 * worktree, and opens a draft PR labeled `improvement` only when the fix passes its gate.
 */
export async function improve(db: Database, opts: ImproveOptions): Promise<ImproveReport> {
  const now = opts.now ?? Date.now();
  const r = opts.runners;
  const report: ImproveReport = { synced: await sync(db, r, opts.repoRoot, now), attempts: [], needsHuman: [], left: 0, spentUsd: 0, stoppedAtCap: false };
  const queue = (db.query("SELECT * FROM proposals WHERE status = 'queued'").all() as Row[]).sort(byPriority);
  const openRows = () => db.query("SELECT skill FROM proposals WHERE status = 'proposed'").all() as { skill: string }[];
  const set = db.query("UPDATE proposals SET status = ?, pr_url = ?, branch = ?, cost_usd = cost_usd + ?, note = ?, updated_at = ? WHERE id = ?");
  let collisionsBefore: number | undefined;

  for (const row of queue) {
    const open = openRows();
    const skillsOf = (s: string) => s.split("+");
    if (open.length >= opts.maxOpen) {
      report.left++;
      continue;
    }
    if (open.filter((o) => skillsOf(o.skill).some((s) => skillsOf(row.skill).includes(s))).length >= opts.maxOpenPerSkill) {
      report.attempts.push({ id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: "the skill already has an open Improvement Proposal", costUsd: 0 });
      report.left++;
      continue;
    }
    if (report.spentUsd >= opts.capUsd) {
      report.stoppedAtCap = true;
      report.left++;
      continue;
    }
    // Its gate compares with the Baseline's trigger mean, so without one a fix would cost money and then fail. It waits for the Release that records one.
    if (row.kind === "missed-trigger" && triggerMean(opts.repoRoot, row.skill) === undefined) {
      const lacks = judgedBaseline(opts.repoRoot, row.skill) ? "the skill's judged Baseline has no trigger-only mean" : "the skill has no judged Baseline";
      report.attempts.push({ id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: `${lacks}, so the trigger rate was not compared`, costUsd: 0 });
      report.left++;
      continue;
    }
    if (opts.dryRun) {
      report.attempts.push({ id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: `dry run: would run ${row.kind} fix`, costUsd: 0 });
      continue;
    }

    collisionsBefore ??= await r.collisions(opts.repoRoot);
    const branch = `improve/${row.skill.replace("+", "-and-")}-${row.kind}-${row.content_hash.slice(0, 8)}`;
    const wt = mkdtempSync(join(tmpdir(), "harness-improve-"));
    rmSync(wt, { recursive: true, force: true });
    const attempt: Attempt = { id: row.id, skill: row.skill, kind: row.kind, outcome: "failed", costUsd: 0 };
    try {
      const add = git(opts.repoRoot, "worktree", "add", "-b", branch, wt, "HEAD");
      if (!add.ok) throw new Error(`git worktree add: ${add.err}`);
      const fix = await r.claude(fixPrompt(row), wt, opts.capUsd - report.spentUsd);
      attempt.costUsd += fix.costUsd;
      report.spentUsd += fix.costUsd;
      if (fix.output) attempt.log = saveLog(opts.repoRoot, branch, now, fix.output);
      if (fix.refused?.length) attempt.refused = fix.refused;
      if (!fix.ok) throw new Error(`the fix run failed${fix.error ? `: ${fix.error}` : ""}`);
      // Staged first: the Linter and the Eval Runner read tracked files only, so they would miss a new skill.
      const stage = git(wt, "add", "-A");
      if (!stage.ok) throw new Error(`git add: ${stage.err}`);
      const changed = git(wt, "diff", "--cached", "--name-only", "--no-renames", "-z", "HEAD").out.split("\0").filter(Boolean);
      if (changed.length === 0) throw new Error("the fix changed no file");
      const changedSkills = [...new Set(changed.map((f) => new RegExp(`^${PLUGIN}/skills/([^/]+)/`).exec(f)?.[1]).filter((s): s is string => Boolean(s)))];
      const gate = await runGate(row, wt, changedSkills, r, Math.max(0, opts.capUsd - report.spentUsd), collisionsBefore);
      attempt.costUsd += gate.spentUsd;
      report.spentUsd += gate.spentUsd;
      if (!gate.pass) throw new Error(`gate failed: ${gate.reason}`);

      const body = renderBody({
        kind: row.kind, query: row.query, threshold: row.threshold, value: row.value, evidence: JSON.parse(row.evidence || "{}") as Record<string, unknown>,
        changes: git(wt, "diff", "--cached", "--compact-summary", "HEAD").out.split("\n").slice(0, -1).map((l) => l.trim()).filter(Boolean),
        gate: { lint: gate.lint, baseline: gate.baseline, verdictBefore: gate.verdictBefore, verdictAfter: gate.verdictAfter, result: gate.reason },
        costUsd: attempt.costUsd, key: suppressionKey(row.skill, row.kind, row.content_hash),
      });
      const problems = bodyProblems(body);
      if (problems.length) throw new Error(`PR body: ${problems.join("; ")}`);
      const commit = git(wt, "-c", "user.name=lucid-harness", "-c", "user.email=lucid-harness@users.noreply.github.com", "commit", "-q", "-m", `fix(${row.skill}): ${row.kind} Finding from the Improvement Loop`);
      if (!commit.ok) throw new Error(`git commit: ${commit.err}`);
      const push = git(wt, "push", "-q", "-u", opts.remote ?? "origin", branch);
      if (!push.ok) throw new Error(`git push: ${push.err}`);
      const bodyFile = join(wt, ".git-improvement-body.md");
      writeFileSync(bodyFile, body);
      const pr = await r.gh(["pr", "create", "--draft", "--label", "improvement", "--head", branch, "--title", `fix(${row.skill}): ${row.kind} Finding`, "--body-file", bodyFile], wt);
      if (!pr.ok) throw new Error(`gh pr create: ${pr.stderr ?? pr.stdout}`);
      attempt.outcome = "proposed";
      attempt.prUrl = pr.stdout.trim().split("\n").pop();
      set.run("proposed", attempt.prUrl ?? null, branch, attempt.costUsd, gate.reason, now, row.id);
    } catch (e) {
      attempt.reason = `${(e as Error).message}${attempt.refused ? `; Claude Code refused ${attempt.refused.join(", ")}` : ""}`;
      set.run("failed", null, null, attempt.costUsd, attempt.reason, now, row.id);
      remember(db, row, row.content_hash, "failed", now);
      report.needsHuman.push(attempt);
    } finally {
      git(opts.repoRoot, "worktree", "remove", "--force", wt);
      if (attempt.outcome !== "proposed") git(opts.repoRoot, "branch", "-D", branch);
      rmSync(wt, { recursive: true, force: true });
    }
    report.attempts.push(attempt);
  }
  return report;
}

export function formatImprove(r: ImproveReport): string {
  const lines = [`Synced PRs: ${r.synced.merged} merged, ${r.synced.rejected} rejected.`];
  for (const a of r.attempts) lines.push(`${a.skill} ${a.kind}: ${a.outcome}${a.prUrl ? ` ${a.prUrl}` : ""}${a.reason ? ` (${a.reason})` : ""}; $${a.costUsd.toFixed(4)}`);
  for (const a of r.attempts) if (a.log) lines.push(`Output of the ${a.skill} ${a.kind} fix: ${a.log}`);
  if (r.needsHuman.length) lines.push(`Needs a human: ${r.needsHuman.map((a) => `${a.skill} ${a.kind}`).join(", ")}`);
  lines.push(`$${r.spentUsd.toFixed(4)} spent${r.stoppedAtCap ? ", stopped at the cap" : ""}; ${r.left} Finding(s) left in the queue.`);
  return lines.join("\n");
}
