import type { Database } from "bun:sqlite";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../core/config";
import { unknownCost } from "../core/money";
import { comparable, type JudgedEntry } from "../eval/baseline";
import { estimateEvals } from "../eval/run";
import { type Kind, KINDS as EVAL_KINDS } from "../eval/stage";
import { bodyProblems, renderBody } from "./body";
import { byPriority, type FindingKind, remember, suppressionKey } from "./findings";
import { casesHash, currentScore, triggerHash, type TriggerScore } from "./trigger-score";
import { git, lockReason, LOOP_EMAIL, pullRequests, remoteTip, removeWorktree, settle, type Settled, settleLeftovers, WORKTREE_PREFIX } from "./leftovers";

/** What a paid command cost. `unknownUsd` is the part that nobody knows: a run that gave no cost counts as all that it could spend. */
interface Paid {
  spentUsd: number;
  unknownUsd?: number;
}

/** The outside commands the loop runs; tests pass fakes. One that throws gave no result, which says nothing about the fix. */
export interface Runners {
  /** A headless `claude -p` run in the worktree; returns its cost, the tool calls that Claude Code refused, and all it printed. `capped`: the cost limit stopped it. */
  claude(prompt: string, worktree: string, maxCostUsd: number): Promise<{ ok: boolean; costUsd: number; unknownUsd?: number; error?: string; capped?: boolean; refused?: string[]; output?: string }>;
  gh(args: string[], cwd: string): Promise<{ ok: boolean; stdout: string; stderr?: string }>;
  lint(worktree: string, skills: string[]): Promise<{ errors: number; warnings: number }>;
  /**
   * Evals for one skill in the worktree, under the cap. The verdict is "not run" when no case ran, and "partial"
   * when a run crashed or the cap stopped it; `capped` tells the two apart. `passed` is true when every case passed.
   */
  eval(worktree: string, skill: string, capUsd: number, kind?: "trigger"): Promise<Paid & { verdict: string; passed: boolean; mean?: number; capped?: boolean }>;
  /** Flagged collision pairs in the worktree. */
  collisions(worktree: string): Promise<number>;
  /** The short trigger test of one Front Door in the worktree, under the cap. No `score` when it did not finish, with the `reason`; `capped` when that is the cap. */
  triggerScore(worktree: string, skill: string, capUsd: number): Promise<Paid & { score?: Pick<TriggerScore, "mean" | "cases" | "runs" | "models">; reason?: string; capped?: boolean }>;
}

export interface ImproveOptions {
  repoRoot: string;
  capUsd: number;
  maxOpen: number;
  maxOpenPerSkill: number;
  runners: Runners;
  /** Git remote that the branch is pushed to. */
  remote?: string;
  /** A person agreed to pay. Without it, the report shows what a paid run would do, and no fix or check starts. */
  paid?: boolean;
  /** A person asked for the paid trigger test of a missed-trigger fix. Without it such a fix waits, unless its skill has a judged trigger mean. */
  measure?: boolean;
  /** Shows a line before money is spent. */
  say?: (line: string) => void;
  now?: number;
}

export interface Attempt {
  id: number;
  skill: string;
  kind: string;
  /** `failed`: the fix did not pass its gate, or does not fit the cap, so the Finding is set aside. `error`: something else went wrong, so it stays in the queue. */
  outcome: "proposed" | "failed" | "error" | "skipped";
  reason?: string;
  prUrl?: string;
  costUsd: number;
  /** The part of `costUsd` that nobody knows; that part is then the most it can be. */
  unknownUsd?: number;
  /** What an attempt runs, known before anything is paid. */
  plan?: FixPlan;
  /** The tool calls of the fix run that Claude Code refused. */
  refused?: string[];
  /** The file with everything that the fix run printed, the model's answer included. */
  log?: string;
}

export interface FixPlan {
  /** In words: the fix, and the checks of its gate. */
  what: string;
  /** The least agent runs of the gate, when that is known. A mixed Eval case adds runs. */
  runs?: number;
  /** What those runs cost before, when that is known. */
  usd?: number;
}

export interface ImproveReport {
  /** False: a plan, and nothing in it was started. */
  paid: boolean;
  capUsd: number;
  synced: { merged: number; rejected: number };
  /** What earlier runs left when they were stopped, and whether this run removed it. */
  leftovers: Settled[];
  attempts: Attempt[];
  /** Failed Findings: a human looks at these. */
  needsHuman: Attempt[];
  /** Queued Findings left for a later run, by the rate limit or the cap. */
  left: number;
  spentUsd: number;
  /** The part of `spentUsd` that nobody knows. No other Finding started after it. */
  unknownUsd?: number;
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
  /** See migration 8. */
  cap_usd: number | null;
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

/** The fix itself is not good enough. Any other error says nothing about the fix. */
class GateFailure extends Error {}

/** The money ran out before the fix was done and measured. */
class OverCap extends Error {}

/** The Eval verdicts that measured nothing, or not all. */
const UNFINISHED = ["not run", "partial"];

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
}

/** True for a skill that the fix deprecated: its cases moved to its successor, and the next Release deletes it. */
function deprecated(worktree: string, skill: string): boolean {
  const f = join(worktree, PLUGIN, "skills", skill, "SKILL.md");
  return existsSync(f) && /^\s+status: deprecated$/m.test(readFileSync(f, "utf8"));
}

/** What is left to spend, and the place that every cost goes to at once, so that a later error does not lose it. */
interface Budget {
  left(): number;
  /** `unknownUsd`: the part of it that nobody knows. */
  spend(usd: number, unknownUsd?: number): void;
}

/** Runs a paid command and counts its cost. When it dies without a report, that is all that it could spend. */
async function pay<T extends Paid>(budget: Budget, run: (capUsd: number) => Promise<T>): Promise<T> {
  const capUsd = budget.left();
  const r = await run(capUsd).catch((e: unknown) => {
    budget.spend(capUsd, capUsd);
    throw e;
  });
  budget.spend(r.spentUsd, r.unknownUsd);
  return r;
}

/** The gate for each Finding kind (spec section 10.2). Every skill the fix changed goes through it. It throws when a check gave no result. */
async function runGate(row: Row, worktree: string, changedSkills: string[], r: Runners, budget: Budget, collisionsBefore: number | undefined, before: TriggerScore | undefined): Promise<GateResult> {
  // A merge Finding names a pair, and the fix decides which skills come out of it.
  const own = row.kind === "merge" ? [] : [row.skill];
  const skills = [...new Set([...own, ...changedSkills])];
  const l = await r.lint(worktree, skills);
  // A missed trigger evaluates only the trigger cases of its own skill, so that is the mean it compares with.
  const triggerOnly = (s: string) => row.kind === "missed-trigger" && own.includes(s);
  const base = skills.map((s) => (triggerOnly(s) ? (before?.mean ?? triggerMean(worktree, s)) : judgedBaseline(worktree, s)?.mean));
  const measuredBy = before ? `trigger score, ${before.runs} runs` : "trigger cases only";
  const noBaseline = base.every((b) => b === undefined);
  const g: GateResult = {
    pass: false, reason: "", lint: `${l.errors} error(s), ${l.warnings} warning(s)`,
    baseline: noBaseline ? "none" : base.map((b, i) => `${skills[i]} ${b === undefined ? "none" : round(b)}${triggerOnly(skills[i]!) ? ` (${measuredBy})` : ""}`).join("; "),
    // Only a regression Finding comes from a measured Verdict.
    verdictBefore: row.kind === "regression" ? "confirmed" : noBaseline ? "no baseline" : "not run", verdictAfter: "not run",
  };
  if (l.errors > 0) return { ...g, reason: "lint has errors" };
  if (row.kind === "unused") {
    const md = readFileSync(join(worktree, PLUGIN, "skills", row.skill, "SKILL.md"), "utf8");
    const ok = /^\s+status: deprecated$/m.test(md) && /^\s+successor: \S+/m.test(md);
    return { ...g, verdictAfter: "not needed", pass: ok, reason: ok ? "deprecated with a successor" : "the skill is not deprecated with a successor" };
  }
  const evals: { skill: string; verdict: string; passed: boolean; mean?: number; capped?: boolean }[] = [];
  for (const s of skills.filter((s) => own.includes(s) || !deprecated(worktree, s))) {
    if (before && triggerOnly(s)) {
      const t = await pay(budget, (capUsd) => r.triggerScore(worktree, s, capUsd));
      if (!t.score) throw new (t.capped ? OverCap : Error)(`the trigger test of the fix gave no score: ${t.reason ?? "no reason given"}`);
      const { models, runs, mean } = t.score;
      if (models.join() !== before.models.join() || runs !== before.runs)
        throw new Error(`the trigger scores do not compare: ${before.runs} runs on ${before.models.join(", ")} before, ${runs} runs on ${models.join(", ")} after. Measure the skill again`);
      evals.push({ skill: s, verdict: `trigger score ${round(mean)}`, passed: true, mean });
      continue;
    }
    const e = await pay(budget, (capUsd) => r.eval(worktree, s, capUsd, triggerOnly(s) ? "trigger" : undefined));
    evals.push({ skill: s, ...e });
  }
  if (evals.length === 0) return { ...g, reason: "no Eval ran" };
  g.verdictAfter = evals.length === 1 ? evals[0]!.verdict : evals.map((e) => `${e.skill}: ${e.verdict}`).join("; ");
  // With no Baseline nothing can be compared, so every case must pass: the bar for a first Baseline too (section 13.2).
  const uncompared = evals.filter((e) => e.verdict === "no baseline");
  const unfinished = evals.filter((e) => UNFINISHED.includes(e.verdict));
  const bad = evals.filter((e) => !(before && triggerOnly(e.skill)) && !["no regression", "inconclusive", ...UNFINISHED].includes(e.verdict) && !(e.verdict === "no baseline" && e.passed));
  if (bad.length > 0)
    return { ...g, reason: `the Evals do not hold: ${bad.map((e) => `${e.skill}: ${e.verdict}${e.verdict === "no baseline" ? ", with a failed case" : ""}`).join("; ")}` };
  if (unfinished.length > 0) throw new (unfinished.some((e) => e.capped) ? OverCap : Error)(`the Evals did not finish: ${unfinished.map((e) => `${e.skill}: ${e.verdict}`).join("; ")}`);
  switch (row.kind) {
    case "regression":
      g.pass = evals[0]!.verdict === "no regression";
      g.reason = g.pass ? "the Verdict is back to no regression" : "the Verdict is not back to no regression";
      break;
    case "missed-trigger": {
      const after = await r.collisions(worktree);
      const mean = evals[0]!.mean;
      if (base[0] === undefined || mean === undefined || collisionsBefore === undefined) {
        g.reason = "the trigger rate was not compared: the Baseline has no trigger-only mean";
        break;
      }
      g.pass = mean > base[0] && after <= collisionsBefore;
      g.reason = g.pass ? "the trigger rate went up and collisions did not" : `trigger mean ${round(mean)} against ${round(base[0])}, flagged pairs ${after} against ${collisionsBefore}`;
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

const round = (x: number) => Math.round(x * 1000) / 1000;

const branchStem = (row: Pick<Row, "skill" | "kind">) => `improve/${row.skill.replace("+", "-and-")}-${row.kind}-`;

const usd = (x: number) => `$${x.toFixed(2)}`;

/** The least that is kept for a fix run. Earlier ones cost $0.10 to $0.18. */
const FIX_USD = 0.25;

const skillsDirOf = (root: string) => join(root, PLUGIN, "skills");

/** What the test of a fix may cost: a little more than the test before it, because no two runs cost the same. */
const testReserve = (before: TriggerScore) => before.costUsd * 1.25;

/** What a missed-trigger fix is compared with: a trigger score, or nothing here when it is the judged Baseline. `wait` says why the Finding has to wait. */
function triggerGate(db: Database, skill: string, opts: ImproveOptions, leftUsd: number): { score?: TriggerScore; wait?: string } {
  const score = currentScore(db, skillsDirOf(opts.repoRoot), skill);
  const baseline = triggerMean(opts.repoRoot, skill) !== undefined;
  if (baseline && !(score && opts.measure)) return {};
  if (!score) {
    const lacks = judgedBaseline(opts.repoRoot, skill) ? "the skill's judged Baseline has no trigger-only mean" : "the skill has no judged Baseline";
    return { wait: `${lacks}, so the trigger rate was not compared. A short paid test can score its current text; see the cost for free with \`bun run harness improve measure ${skill}\`` };
  }
  if (score.mean >= 1) return { wait: "its trigger score is already 1, so no fix can score higher. Add an Eval case with a request that it misses" };
  const test = `a trigger test of ${score.runs} agent run(s), about $${score.costUsd.toFixed(2)}`;
  if (!opts.measure) return { wait: `a fix needs ${test}. \`bun run harness improve --measure\` includes it, and shows the plan for free` };
  const needs = testReserve(score) + FIX_USD;
  if (leftUsd < needs) return { wait: `a fix needs ${test}, and $${Math.max(0, leftUsd).toFixed(2)} is left. Allow at least $${(Math.ceil(needs * 100) / 100).toFixed(2)} with --cap` };
  return { score };
}

/**
 * What the gate's Evals of a Finding would cost at least, from the runs of its skill's cases without a step-up and what such
 * runs cost in this Store. Undefined when nobody knows the runs, and with no `usd` when nobody knows their cost. CI and Release reports are left out: their total also pays for the Smoke Set and the Control.
 */
function gateCost(db: Database, row: Row, repoRoot: string): { runs: number; usd?: number } | undefined {
  // A merge decides itself which skills come out of it, and an unused skill needs no Eval.
  if (row.kind === "merge" || row.kind === "unused") return undefined;
  const kinds: readonly Kind[] = row.kind === "missed-trigger" ? ["trigger"] : EVAL_KINDS;
  const plan = estimateEvals({ pluginRoot: join(repoRoot, PLUGIN), skills: [row.skill], config: loadConfig(), budget: "local", kinds }).invocations;
  if (plan.length === 0) return undefined;
  const perRun = db.query(
    `SELECT SUM(usd) / SUM(runs) AS usd FROM (
       SELECT e.spent_usd AS usd, SUM(r.runs) AS runs FROM eval_runs e JOIN eval_results r ON r.eval_run_id = e.id
       WHERE e.budget IN ('local', 'nightly') GROUP BY e.id
       HAVING MIN(r.kind) = ?1 AND MAX(r.kind) = ?1 AND MIN(r.model LIKE '%' || ?2 || '%') = 1 AND SUM(r.runs) > 0)`,
  );
  const out: { runs: number; usd?: number } = { runs: 0, usd: 0 };
  for (const i of plan) {
    const each = (perRun.get(i.kind, i.model) as { usd: number | null }).usd;
    const runs = i.agentRuns - i.stepUpRuns;
    out.runs += runs;
    out.usd = each && out.usd !== undefined ? out.usd + runs * each : undefined;
  }
  return out;
}

/** Why a Finding does not fit in what is left of the cap, before anything is paid. `aside`: it does not fit the whole cap either. */
function tooDear(db: Database, row: Row, opts: ImproveOptions, leftUsd: number, tested: boolean): { why: string; aside: boolean } | undefined {
  if (row.cap_usd === 0) return undefined;
  // A skill with new text gets a new row, and its Evals still cost the same.
  const earlier = db.query("SELECT cap_usd FROM proposals WHERE skill = ? AND kind = ? AND id < ? ORDER BY id DESC LIMIT 1").get(row.skill, row.kind, row.id) as { cap_usd: number | null } | null;
  const known = row.cap_usd ?? earlier?.cap_usd ?? 0;
  if (known >= leftUsd) return { why: `an earlier attempt did not finish in ${usd(known)}`, aside: known >= opts.capUsd };
  // `triggerGate` already compared the cost of a trigger test, which is far below that of the Evals.
  const gate = tested ? undefined : gateCost(db, row, opts.repoRoot);
  if (gate?.usd === undefined) return undefined;
  const needs = gate.usd + FIX_USD;
  if (needs > leftUsd) return { why: `its Evals need at least ${gate.runs} agent run(s), about ${usd(gate.usd)}, and the fix up to ${usd(FIX_USD)}`, aside: needs > opts.capUsd };
  return undefined;
}

/** What the fix of a Finding and its gate would run. */
function planFix(db: Database, row: Row, repoRoot: string, before: TriggerScore | undefined): FixPlan {
  if (before) return { what: `the fix, and a trigger test of ${before.runs} agent run(s), about ${usd(before.costUsd)}`, runs: before.runs, usd: before.costUsd };
  if (row.kind === "unused") return { what: "the fix, which needs no Eval", runs: 0 };
  if (row.kind === "merge") return { what: "the fix, and the Evals of the skills that it makes or changes" };
  const gate = gateCost(db, row, repoRoot);
  if (!gate) return { what: "the fix, and no Eval: its skill has no case" };
  return { what: `the fix, and Evals of at least ${gate.runs} agent run(s), ${gate.usd === undefined ? "at a cost that no earlier run shows" : `about ${usd(gate.usd)}`}`, ...gate };
}

const mostItCosts = (capUsd: number) =>
  `The cap is ${usd(capUsd)} for all fixes and their checks, checked before each run, so the most it can cost is ${usd(capUsd)} plus the run that is under way.`;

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
 * worktree, and opens a draft PR labeled `improvement` only when the fix passes its gate. Without `paid` it only
 * shows what it would run.
 */
export async function improve(db: Database, opts: ImproveOptions): Promise<ImproveReport> {
  const now = opts.now ?? Date.now();
  const r = opts.runners;
  const remote = opts.remote ?? "origin";
  const report: ImproveReport = { paid: opts.paid === true, capUsd: opts.capUsd, synced: await sync(db, r, opts.repoRoot, now), leftovers: [], attempts: [], needsHuman: [], left: 0, spentUsd: 0, stoppedAtCap: false };
  const queued = () => db.query("SELECT * FROM proposals WHERE status = 'queued'").all() as Row[];
  const set = db.query("UPDATE proposals SET status = ?, pr_url = ?, branch = ?, cost_usd = cost_usd + ?, note = ?, updated_at = ? WHERE id = ?");
  if (report.paid) {
    report.leftovers = await settleLeftovers(opts.repoRoot, remote, r.gh);
    // A run that was stopped after it opened its pull request did not record it.
    for (const l of report.leftovers.filter((l) => l.prUrl)) {
      const row = queued().find((q) => l.branch.slice(0, -8) === branchStem(q));
      if (row) set.run("proposed", l.prUrl!, l.branch, 0, "the run that opened this pull request was stopped", now, row.id);
    }
  }
  const queue = queued().sort(byPriority);
  const openRows = () => db.query("SELECT skill FROM proposals WHERE status = 'proposed'").all() as { skill: string }[];
  const setCap = db.query("UPDATE proposals SET cap_usd = ? WHERE id = ?");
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
    if (report.unknownUsd || report.spentUsd >= opts.capUsd) {
      report.stoppedAtCap = !report.unknownUsd;
      report.left++;
      continue;
    }
    // Its gate compares with the Baseline's trigger mean, or with a trigger score of its text. Without either, a fix would cost money and then fail.
    const trigger = row.kind === "missed-trigger" ? triggerGate(db, row.skill, opts, opts.capUsd - report.spentUsd) : {};
    if (trigger.wait) {
      report.attempts.push({ id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: trigger.wait, costUsd: 0 });
      report.left++;
      continue;
    }
    const before = trigger.score;
    const setAside = (attempt: Attempt, why: string) => {
      attempt.outcome = "failed";
      attempt.reason = `it does not fit the ${usd(opts.capUsd)} cap: ${why}. Try it with a higher --cap, or with \`bun run harness improve retry ${row.id}\``;
      set.run("failed", null, null, attempt.costUsd, attempt.reason, now, row.id);
      setCap.run(opts.capUsd, row.id);
      remember(db, row, row.content_hash, "failed", now);
      report.needsHuman.push(attempt);
    };
    const available = opts.capUsd - report.spentUsd;
    const dear = tooDear(db, row, opts, available, before !== undefined);
    if (dear) {
      const attempt: Attempt = { id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: `it does not fit the ${usd(available)} that is left: ${dear.why}`, costUsd: 0 };
      if (dear.aside && report.paid) setAside(attempt, dear.why);
      else report.left++;
      report.attempts.push(attempt);
      continue;
    }
    const plan = planFix(db, row, opts.repoRoot, before);
    if (!report.paid) {
      report.attempts.push({ id: row.id, skill: row.skill, kind: row.kind, outcome: "skipped", reason: `would run ${plan.what}`, plan, costUsd: 0 });
      report.left++;
      continue;
    }

    const branch = `${branchStem(row)}${row.content_hash.slice(0, 8)}`;
    const attempt: Attempt = { id: row.id, skill: row.skill, kind: row.kind, outcome: "error", plan, costUsd: 0 };
    const budget: Budget = {
      left: () => Math.max(0, opts.capUsd - report.spentUsd),
      spend(usd, unknownUsd = 0) {
        attempt.costUsd += usd;
        report.spentUsd += usd;
        if (unknownUsd === 0) return;
        attempt.unknownUsd = (attempt.unknownUsd ?? 0) + unknownUsd;
        report.unknownUsd = (report.unknownUsd ?? 0) + unknownUsd;
      },
    };
    let wt: { path: string; branch: string; pid: number; start: string } | undefined;
    let pushed = false;
    try {
      // First what costs nothing: a fix that cannot become a pull request is not worth paying for.
      const here = git(opts.repoRoot, "rev-parse", "--verify", "-q", `refs/heads/${branch}`).ok;
      const there = remoteTip(opts.repoRoot, remote, branch) !== undefined;
      if (here || there) {
        const why = report.leftovers.find((l) => l.branch === branch)?.reason;
        const remove = [...(here ? [`git branch -D ${branch}`] : []), ...(there ? [`git push ${remote} --delete ${branch}`] : [])].join(" and ");
        report.attempts.push({ ...attempt, outcome: "skipped", reason: `the branch ${branch} is still there${why ? ` (${why})` : ""}. If nobody needs it, remove it with ${remove}` });
        report.left++;
        continue;
      }
      await pullRequests(r.gh, opts.repoRoot, branch);
      if (row.kind === "missed-trigger") collisionsBefore ??= await r.collisions(opts.repoRoot);

      const start = git(opts.repoRoot, "rev-parse", "HEAD").out;
      const path = mkdtempSync(join(tmpdir(), WORKTREE_PREFIX));
      rmSync(path, { recursive: true, force: true });
      const add = git(opts.repoRoot, "worktree", "add", "--lock", "--reason", lockReason(start), "-b", branch, path, start);
      if (!add.ok) throw new Error(`git worktree add: ${add.err}`);
      wt = { path, branch, pid: process.pid, start };
      const casesBefore = casesHash(skillsDirOf(path), row.skill);
      if (before) {
        // The worktree holds the last commit, and the score can be for changes that are not in it.
        if (triggerHash(skillsDirOf(path), row.skill) !== before.textHash) throw new Error("the trigger score is for text that is not committed: commit it first");
      }
      opts.say?.(`${row.skill} ${row.kind}: ${plan.what}. ${mostItCosts(opts.capUsd)}`);
      const fix = await r.claude(fixPrompt(row), path, budget.left() - (before ? testReserve(before) : 0));
      budget.spend(fix.costUsd, fix.unknownUsd);
      if (fix.output) attempt.log = saveLog(opts.repoRoot, branch, now, fix.output);
      if (fix.refused?.length) attempt.refused = fix.refused;
      if (!fix.ok) throw new (fix.capped ? OverCap : Error)(`the fix run failed${fix.error ? `: ${fix.error}` : ""}`);
      // Staged first: the Linter and the Eval Runner read tracked files only, so they would miss a new skill.
      const stage = git(path, "add", "-A");
      if (!stage.ok) throw new Error(`git add: ${stage.err}`);
      const changed = git(path, "diff", "--cached", "--name-only", "--no-renames", "-z", "HEAD").out.split("\0").filter(Boolean);
      // With a refused tool call, the model may have had a good fix that it could not write.
      if (changed.length === 0) throw new (attempt.refused ? Error : GateFailure)("the fix changed no file");
      const changedSkills = [...new Set(changed.map((f) => new RegExp(`^${PLUGIN}/skills/([^/]+)/`).exec(f)?.[1]).filter((s): s is string => Boolean(s)))];
      if (before && casesHash(skillsDirOf(path), row.skill) !== casesBefore) throw new GateFailure("gate failed: the fix changed the trigger cases that measure it");
      const gate = await runGate(row, path, changedSkills, r, budget, collisionsBefore, before);
      if (!gate.pass) throw new GateFailure(`gate failed: ${gate.reason}`);

      const body = renderBody({
        kind: row.kind, query: row.query, threshold: row.threshold, value: row.value, evidence: JSON.parse(row.evidence || "{}") as Record<string, unknown>,
        changes: git(path, "diff", "--cached", "--compact-summary", "HEAD").out.split("\n").slice(0, -1).map((l) => l.trim()).filter(Boolean),
        gate: { lint: gate.lint, baseline: gate.baseline, verdictBefore: gate.verdictBefore, verdictAfter: gate.verdictAfter, result: gate.reason },
        costUsd: attempt.costUsd, key: suppressionKey(row.skill, row.kind, row.content_hash),
      });
      const problems = bodyProblems(body);
      if (problems.length) throw new Error(`PR body: ${problems.join("; ")}`);
      const commit = git(path, "-c", "user.name=lucid-harness", "-c", `user.email=${LOOP_EMAIL}`, "commit", "-q", "-m", `fix(${row.skill}): ${row.kind} Finding from the Improvement Loop`);
      if (!commit.ok) throw new Error(`git commit: ${commit.err}`);
      // A push that reports an error may still have reached the remote.
      pushed = true;
      const push = git(path, "push", "-q", "-u", remote, branch);
      if (!push.ok) throw new Error(`git push: ${push.err}`);
      const bodyFile = join(path, ".git-improvement-body.md");
      writeFileSync(bodyFile, body);
      const pr = await r.gh(["pr", "create", "--draft", "--label", "improvement", "--head", branch, "--title", `fix(${row.skill}): ${row.kind} Finding`, "--body-file", bodyFile], path);
      if (!pr.ok) throw new Error(`gh pr create: ${pr.stderr ?? pr.stdout}`);
      attempt.outcome = "proposed";
      attempt.prUrl = pr.stdout.trim().split("\n").pop();
      set.run("proposed", attempt.prUrl ?? null, branch, attempt.costUsd, gate.reason, now, row.id);
    } catch (e) {
      attempt.reason = `${(e as Error).message}${attempt.refused ? `; Claude Code refused ${attempt.refused.join(", ")}` : ""}`;
      if (e instanceof GateFailure) {
        attempt.outcome = "failed";
        set.run("failed", null, null, attempt.costUsd, attempt.reason, now, row.id);
        remember(db, row, row.content_hash, "failed", now);
        report.needsHuman.push(attempt);
      } else if (e instanceof OverCap && available >= opts.capUsd) {
        setAside(attempt, `${usd(attempt.costUsd)} was spent, and ${attempt.reason}`);
      } else {
        // An earlier Finding took part of the cap, so this one still has a chance in a run that starts with it.
        if (e instanceof OverCap) {
          attempt.reason = `it did not fit the ${usd(available)} that was left: ${attempt.reason}`;
          setCap.run(available, row.id);
        }
        // Its pull request can be open even though `gh` reported an error; then the branch stays.
        const left = wt && pushed ? await settle(opts.repoRoot, remote, r.gh, wt) : undefined;
        if (left && !left.removed) {
          report.leftovers.push(left);
          wt = undefined;
        }
        if (left?.prUrl) Object.assign(attempt, { outcome: "proposed", prUrl: left.prUrl });
        else report.left++;
        set.run(left?.prUrl ? "proposed" : "queued", left?.prUrl ?? null, left?.prUrl ? branch : null, attempt.costUsd, attempt.reason, now, row.id);
      }
    } finally {
      if (wt) {
        removeWorktree(opts.repoRoot, wt.path);
        if (attempt.outcome !== "proposed") git(opts.repoRoot, "branch", "-D", branch);
      }
    }
    report.attempts.push(attempt);
  }
  return report;
}

const cost = (spentUsd: number, unknownUsd = 0) => `$${(spentUsd - unknownUsd).toFixed(4)}${unknownUsd ? ` and a run that gave no result (${unknownCost(unknownUsd)})` : ""}`;

export function formatImprove(r: ImproveReport): string {
  const lines = [`Synced PRs: ${r.synced.merged} merged, ${r.synced.rejected} rejected.`];
  for (const l of r.leftovers) lines.push(`Branch ${l.branch} of an earlier run: ${l.removed ? "removed" : "kept"} (${l.reason})`);
  for (const a of r.attempts) lines.push(`${a.skill} ${a.kind}: ${a.outcome}${a.prUrl ? ` ${a.prUrl}` : ""}${a.reason ? ` (${a.reason})` : ""}; ${cost(a.costUsd, a.unknownUsd)}`);
  for (const a of r.attempts) if (a.log) lines.push(`Output of the ${a.skill} ${a.kind} fix: ${a.log}`);
  const errors = r.attempts.filter((a) => a.outcome === "error");
  if (errors.length) lines.push(`Stopped by an error, still in the queue: ${errors.map((a) => `${a.skill} ${a.kind}`).join(", ")}`);
  if (r.needsHuman.length) lines.push(`Needs a human: ${r.needsHuman.map((a) => `${a.skill} ${a.kind}`).join(", ")}. List them with \`bun run harness improve failed\`.`);
  if (!r.paid) {
    const fixes = r.attempts.filter((a) => a.plan).length;
    return [...lines, `${fixes} fix(es) to pay for, of ${r.left} Finding(s) in the queue.${fixes ? ` ${mostItCosts(r.capUsd)}` : ""}`].join("\n");
  }
  lines.push(`${cost(r.spentUsd, r.unknownUsd)} spent${r.unknownUsd ? ", stopped because nobody knows the rest" : ""}${r.stoppedAtCap ? ", stopped at the cap" : ""}; ${r.left} Finding(s) left in the queue.`);
  return lines.join("\n");
}
