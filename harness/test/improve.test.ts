import { afterAll, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bodyProblems, renderBody } from "../src/improve/body";
import { byPriority, detectFindings, type Finding, queueFindings, undecided } from "../src/improve/findings";
import { skillHash } from "../src/improve/local";
import { formatImprove, improve, type Runners } from "../src/improve/loop";
import { defaultRunners } from "../src/improve/runners";
import { loadConfig } from "../src/core/config";
import { judgedEntry } from "../src/eval/baseline";
import { openStore } from "../src/store/db";
import type { QueryConfig } from "../src/store/queries";

const tmp = mkdtempSync(join(tmpdir(), "harness-improve-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const SKILLS = "plugins/lucid/skills";
const cfg = loadConfig().improvement as unknown as QueryConfig;

const sh = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  return r.stdout.toString().trim();
};

/** A repo with one skill, pushed to a bare remote. */
function repo(): { root: string; remote: string; skillsDir: string } {
  const root = mkdtempSync(join(tmp, "repo-"));
  const remote = mkdtempSync(join(tmp, "remote-"));
  sh(remote, "init", "-q", "--bare");
  sh(root, "init", "-q", "-b", "main");
  mkdirSync(join(root, SKILLS, "drafting-notes"), { recursive: true });
  writeFileSync(join(root, SKILLS, "drafting-notes", "SKILL.md"), "---\nname: drafting-notes\n---\n1. Draft. Done when drafted.\n");
  sh(root, "add", "-A");
  sh(root, "commit", "-qm", "init");
  sh(root, "remote", "add", "origin", remote);
  sh(root, "push", "-q", "origin", "main");
  return { root, remote, skillsDir: join(root, SKILLS) };
}

const finding = (over: Partial<Finding> = {}): Finding => ({
  skill: "drafting-notes", kind: "weak", query: "weak-skills", threshold: "a rate at 2x the Plugin median", value: 3, gap: 1,
  evidence: { invocations: 12, flags: ["error"], windowDays: 30 }, ...over,
});

/** Fake runners: the fix edits SKILL.md; lint is clean; eval gives `verdict`; gh answers `prState`. */
function fakes(state: { verdict?: string; passed?: boolean; prState?: string; bodies?: string[]; ghCalls?: string[][] } = {}): Runners {
  return {
    async claude(_prompt, worktree) {
      appendFileSync(join(worktree, SKILLS, "drafting-notes", "SKILL.md"), "2. Check the draft. Done when checked.\n");
      return { ok: true, costUsd: 0.1 };
    },
    async gh(args) {
      state.ghCalls?.push(args);
      if (args[0] === "pr" && args[1] === "create") {
        state.bodies?.push(readFileSync(args[args.indexOf("--body-file") + 1]!, "utf8"));
        return { ok: true, stdout: "https://github.com/o/r/pull/7\n" };
      }
      if (args[0] === "pr" && args[1] === "view") return { ok: true, stdout: JSON.stringify({ state: state.prState ?? "OPEN" }) };
      return { ok: false, stdout: "" };
    },
    async lint() {
      return { errors: 0, warnings: 0 };
    },
    async eval() {
      return { verdict: state.verdict ?? "no regression", passed: state.passed ?? true, mean: 0.9, spentUsd: 0.2 };
    },
    async collisions() {
      return 0;
    },
  };
}

const opts = (root: string, runners: Runners) => ({ repoRoot: root, capUsd: 1, maxOpen: 3, maxOpenPerSkill: 1, runners });
const status = (db: Database) => db.query("SELECT status FROM proposals ORDER BY id").all().map((r) => (r as { status: string }).status);

/** Each test runs many git commands, which can pass 5 seconds on a Windows runner. */
const SLOW = 15_000;

describe("Improvement Loop", () => {
  test("a fixture Finding produces one gated draft PR, and a rejected one waits for new content", async () => {
    const { root, remote, skillsDir } = repo();
    const db = openStore(":memory:");
    const hash = () => skillHash(skillsDir, "drafting-notes");
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 1 });

    const state = { bodies: [] as string[], ghCalls: [] as string[][] };
    const r = await improve(db, opts(root, fakes(state)));
    expect(r.attempts).toMatchObject([{ outcome: "proposed", prUrl: "https://github.com/o/r/pull/7" }]);
    expect(r.spentUsd).toBeCloseTo(0.3, 5);
    const create = state.ghCalls.find((c) => c[1] === "create")!;
    expect(create).toEqual(expect.arrayContaining(["--draft", "--label", "improvement"]));
    expect(bodyProblems(state.bodies[0]!)).toEqual([]);
    expect(state.bodies[0]).toContain("- Verdict after: no regression");
    // The branch reached the remote; the worktree is gone.
    expect(sh(remote, "branch", "--list", "improve/*")).toContain("improve/drafting-notes-weak-");
    expect(sh(root, "worktree", "list").split("\n")).toHaveLength(1);
    expect(status(db)).toEqual(["proposed"]);

    // An open proposal blocks a second one for the same skill.
    queueFindings(db, [finding({ kind: "over-budget", query: "lint" })], hash, 0.5);
    const blocked = await improve(db, opts(root, fakes()));
    expect(blocked.attempts).toMatchObject([{ kind: "over-budget", outcome: "skipped" }]);

    // The PR is closed without a merge: rejected, and kept in memory with this content hash.
    const rejected = await improve(db, { ...opts(root, fakes({ prState: "CLOSED" })), dryRun: true });
    expect(rejected.synced).toEqual({ merged: 0, rejected: 1 });
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 0, suppressed: 1 });
    // 50% worse brings it back, and so does new content.
    expect(queueFindings(db, [finding({ value: 4.5 })], hash, 0.5)).toMatchObject({ suppressed: 0 });
    db.run("DELETE FROM proposals WHERE kind = 'weak' AND status = 'queued'");
    appendFileSync(join(skillsDir, "drafting-notes", "SKILL.md"), "3. New step. Done when done.\n");
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 1, suppressed: 0 });
    db.close();
  }, SLOW);

  test("a failed gate opens no PR, goes to memory and to the needs-human list", async () => {
    const { root, remote, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding({ kind: "regression", query: "eval verdict" })], () => skillHash(skillsDir, "drafting-notes"), 0.5);
    const ghCalls: string[][] = [];
    const r = await improve(db, opts(root, fakes({ verdict: "confirmed", ghCalls })));
    expect(r.needsHuman).toMatchObject([{ kind: "regression", outcome: "failed" }]);
    expect(r.needsHuman[0]!.reason).toContain("gate failed");
    expect(ghCalls.filter((c) => c[1] === "create")).toHaveLength(0);
    expect(sh(remote, "branch", "--list", "improve/*")).toBe("");
    expect(sh(root, "branch", "--list", "improve/*")).toBe("");
    expect(status(db)).toEqual(["failed"]);
    expect(queueFindings(db, [finding({ kind: "regression", query: "eval verdict" })], () => skillHash(skillsDir, "drafting-notes"), 0.5).suppressed).toBe(1);
    db.close();
  }, SLOW);

  test("the cap stops the queue, and the rest waits", async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding(), finding({ skill: "other-skill", kind: "over-budget", query: "lint" })], (s) => skillHash(skillsDir, s), 0.5);
    const r = await improve(db, { ...opts(root, fakes()), capUsd: 0.25 });
    expect(r.attempts.filter((a) => a.outcome !== "skipped")).toHaveLength(1);
    expect(r.stoppedAtCap).toBe(true);
    expect(r.left).toBe(1);
    db.close();
  }, SLOW);
});

describe("the gate", () => {
  const skillMd = (name: string, status = "active") => `---\nname: ${name}\nmetadata:\n  status: ${status}\n---\n1. Draft. Done when drafted.\n`;
  /** Runs one Finding with a fix that writes `files`, and records what the gate looked at. */
  async function run(over: Partial<Finding>, o: { files?: Record<string, string>; skills?: string[]; verdicts?: Record<string, string>; passed?: boolean; judged?: object; triggerMean?: number } = {}) {
    const { root, skillsDir } = repo();
    for (const s of o.skills ?? []) {
      mkdirSync(join(skillsDir, s), { recursive: true });
      writeFileSync(join(skillsDir, s, "SKILL.md"), skillMd(s));
    }
    if (o.judged) {
      mkdirSync(join(skillsDir, "drafting-notes", "evals"), { recursive: true });
      writeFileSync(join(skillsDir, "drafting-notes", "evals", "baseline.json"), JSON.stringify({ judged: o.judged }));
    }
    sh(root, "add", "-A");
    if (o.skills || o.judged) sh(root, "commit", "-qm", "more files");
    const db = openStore(":memory:");
    queueFindings(db, [finding(over)], (s) => skillHash(skillsDir, s), 0.5);
    const seen = { fixes: 0, linted: [] as string[], untracked: "", evaluated: [] as string[] };
    const bodies: string[] = [];
    const base = fakes({ bodies, passed: o.passed });
    const report = await improve(db, opts(root, {
      ...base,
      async claude(prompt, worktree, cap) {
        seen.fixes++;
        if (!o.files) return base.claude(prompt, worktree, cap);
        for (const [path, text] of Object.entries(o.files)) {
          mkdirSync(join(worktree, SKILLS, path, ".."), { recursive: true });
          writeFileSync(join(worktree, SKILLS, path), text);
        }
        return { ok: true, costUsd: 0.1 };
      },
      async lint(worktree, skills) {
        seen.linted = [...skills].sort();
        seen.untracked = sh(worktree, "ls-files", "--others", "--exclude-standard");
        return { errors: 0, warnings: 0 };
      },
      async eval(_worktree, skill, _cap, kind) {
        seen.evaluated.push(skill);
        if (kind === "trigger" && o.triggerMean !== undefined) return { verdict: "no regression", passed: true, mean: o.triggerMean, spentUsd: 0.1 };
        return { verdict: o.verdicts?.[skill] ?? "no regression", passed: o.passed ?? true, mean: 0.9, spentUsd: 0.1 };
      },
    }));
    const result = { report, attempt: report.attempts[0]!, seen, bodies, status: status(db) };
    db.close();
    return result;
  }

  for (const verdict of ["not run", "partial"])
    test(`a fix whose Verdict is "${verdict}" opens no PR`, async () => {
      const r = await run({}, { verdicts: { "drafting-notes": verdict } });
      expect(r.attempt).toMatchObject({ outcome: "failed" });
      expect(r.attempt.reason).toContain(`drafting-notes: ${verdict}`);
      expect(r.bodies).toEqual([]);
    }, SLOW);

  test("with no Baseline, a fix that passes every case opens a PR that claims no comparison", async () => {
    const r = await run({}, { verdicts: { "drafting-notes": "no baseline" } });
    expect(r.attempt).toMatchObject({ outcome: "proposed" });
    expect(bodyProblems(r.bodies[0]!)).toEqual([]);
    expect(r.bodies[0]).toContain("- Verdict before: no baseline\n- Verdict after: no baseline\n");
    expect(r.bodies[0]).toContain("no judged Baseline for drafting-notes, so a drop was not measured");
    expect(r.bodies[0]).not.toContain("regress");
  }, SLOW);

  test("with no Baseline, a fix with a failed case opens no PR", async () => {
    const r = await run({}, { verdicts: { "drafting-notes": "no baseline" }, passed: false });
    expect(r.attempt).toMatchObject({ outcome: "failed" });
    expect(r.bodies).toEqual([]);
  }, SLOW);

  test("a missed trigger waits in the queue, unpaid, until its skill has a Baseline", async () => {
    const r = await run({ kind: "missed-trigger" });
    expect(r.attempt).toMatchObject({ outcome: "skipped", costUsd: 0 });
    expect(r.attempt.reason).toContain("no judged Baseline");
    expect(r.seen.fixes).toBe(0);
    expect(r.status).toEqual(["queued"]);
  }, SLOW);

  // The trigger mean and the quality mean of this Baseline differ, and its own mean lies between them.
  const mixed = (trigger: number, quality: number) => judgedEntry([trigger, trigger, quality, quality], ["m"], undefined, { trigger: [trigger, trigger], quality: [quality, quality] });

  test("a missed trigger compares the trigger rate with the Baseline's trigger mean, not with its mean over all cases", async () => {
    // 0.6 is above the trigger mean of 0.4 and below the mean of 0.7: the description triggers better.
    const better = await run({ kind: "missed-trigger" }, { judged: mixed(0.4, 1), triggerMean: 0.6 });
    expect(better.attempt).toMatchObject({ outcome: "proposed" });
    expect(better.bodies[0]).toContain("drafting-notes 0.4 (trigger cases only)");
    // 0.8 is below the trigger mean of 1 and above the mean of 0.7: it triggers worse.
    const worse = await run({ kind: "missed-trigger" }, { judged: mixed(1, 0.4), triggerMean: 0.8 });
    expect(worse.attempt).toMatchObject({ outcome: "failed" });
    expect(worse.attempt.reason).toContain("trigger mean 0.8 against 1");
    expect(worse.bodies).toEqual([]);
  }, SLOW);

  test("a missed trigger waits, unpaid, when its Baseline has no trigger-only mean", async () => {
    const r = await run({ kind: "missed-trigger" }, { judged: judgedEntry([0.4, 1], ["m"]), triggerMean: 1 });
    expect(r.attempt).toMatchObject({ outcome: "skipped", costUsd: 0 });
    expect(r.attempt.reason).toContain("no trigger-only mean, so the trigger rate was not compared");
    expect(r.seen.fixes).toBe(0);
    expect(r.status).toEqual(["queued"]);
  }, SLOW);

  test("every skill the fix changed is linted and evaluated, the first one too", async () => {
    const changed = { "a-first/SKILL.md": `${skillMd("a-first")}2. More.\n`, "b-second/SKILL.md": `${skillMd("b-second")}2. More.\n` };
    const r = await run({ skill: "a-first+b-second", kind: "merge" }, { skills: ["a-first", "b-second"], files: changed, verdicts: { "a-first": "confirmed" } });
    expect(r.seen.linted).toEqual(["a-first", "b-second"]);
    expect(r.seen.evaluated.sort()).toEqual(["a-first", "b-second"]);
    expect(r.attempt).toMatchObject({ outcome: "failed" });
    expect(r.bodies).toEqual([]);
  }, SLOW);

  test("a fix for one skill that also changes another is gated on both", async () => {
    const files = { "a-first/SKILL.md": `${skillMd("a-first")}2. More.\n`, "drafting-notes/SKILL.md": skillMd("drafting-notes") };
    const r = await run({}, { skills: ["a-first"], files, verdicts: { "a-first": "confirmed" } });
    expect(r.seen.linted).toEqual(["a-first", "drafting-notes"]);
    expect(r.attempt).toMatchObject({ outcome: "failed" });
  }, SLOW);

  test("a merge is gated on its new skill, and its deprecated parents are only linted", async () => {
    const files = { "a-first/SKILL.md": skillMd("a-first", "deprecated"), "b-second/SKILL.md": skillMd("b-second", "deprecated"), "c-merged/SKILL.md": skillMd("c-merged") };
    const r = await run({ skill: "a-first+b-second", kind: "merge" }, { skills: ["a-first", "b-second"], files, verdicts: { "c-merged": "no baseline" } });
    expect(r.seen.linted).toEqual(["a-first", "b-second", "c-merged"]);
    // The Linter and the Eval Runner read tracked files only.
    expect(r.seen.untracked).toBe("");
    expect(r.seen.evaluated).toEqual(["c-merged"]);
    expect(r.attempt).toMatchObject({ outcome: "proposed" });
    expect(r.bodies[0]).toMatch(/c-merged\/SKILL\.md \(new\)/);
  }, SLOW);

  test("a merge that changes no skill opens no PR", async () => {
    const r = await run({ skill: "a-first+b-second", kind: "merge" }, { skills: ["a-first", "b-second"], files: { "../notes.md": "x\n" } });
    expect(r.attempt).toMatchObject({ outcome: "failed", reason: "gate failed: no Eval ran" });
  }, SLOW);
});

describe("the Eval runner of the loop", () => {
  const evalWith = async (report: unknown) => {
    const dir = mkdtempSync(join(tmp, "worktree-"));
    mkdirSync(join(dir, "harness", "src"), { recursive: true });
    writeFileSync(join(dir, "harness", "src", "cli.ts"), `console.log(${JSON.stringify(JSON.stringify(report))});\n`);
    return defaultRunners().eval(dir, "a", 1);
  };
  const skill = (over: object = {}) => ({ skill: "a", verdict: "no regression", mean: 0.9, cases: [{ passed: true }], ...over });

  test("a Verdict counts only when cases ran, to the end", async () => {
    expect(await evalWith({ spentUsd: 0.2, partial: false, invocations: [], skills: [skill()] })).toEqual({ verdict: "no regression", passed: true, mean: 0.9, spentUsd: 0.2 });
    expect(await evalWith({ spentUsd: 0.2, partial: false, invocations: [], skills: [skill({ cases: [{ passed: true }, { passed: false }] })] })).toMatchObject({ passed: false });
    expect(await evalWith({ spentUsd: 0, partial: true, invocations: [], skills: [skill({ verdict: "no baseline", cases: [] })] })).toMatchObject({ verdict: "not run", passed: false });
    expect(await evalWith({ spentUsd: 1, partial: true, invocations: [], skills: [skill()] })).toMatchObject({ verdict: "partial", spentUsd: 1 });
    expect(await evalWith({ spentUsd: 1, partial: false, invocations: [{ status: "failed" }], skills: [skill()] })).toMatchObject({ verdict: "partial" });
    expect(await evalWith("no report")).toMatchObject({ verdict: "not run", passed: false });
  }, SLOW);
});

describe("a fix run", () => {
  /**
   * Stands in for `claude -p`: it edits the skill, but refuses the edit when the file lies in the folder that it
   * loaded the plugin from, and then reports the refusal in `permission_denials`, as Claude Code 2.1.358 does.
   */
  const standIn = (dir: string) => {
    const file = join(dir, "claude.ts");
    writeFileSync(
      file,
      `import { appendFileSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
const plugin = realpathSync(process.argv[process.argv.indexOf("--plugin-dir") + 1]!);
const file = join(realpathSync(process.cwd()), ${JSON.stringify(SKILLS)}, "drafting-notes", "SKILL.md");
const refused = !relative(plugin, file).startsWith("..") && !/^[A-Za-z]:/.test(relative(plugin, file));
if (!refused) appendFileSync(file, "2. Check the draft. Done when checked.\\n");
console.log(JSON.stringify({ is_error: false, total_cost_usd: 0.1, result: refused ? "I could not edit the file." : "Done.",
  permission_denials: refused ? [{ tool_name: "Edit", tool_use_id: "t", tool_input: { file_path: file, new_string: "x" } }] : [] }));
`,
    );
    return ["bun", file];
  };
  const logs = (root: string) => readdirSync(join(root, "dist", "improve")).map((f) => readFileSync(join(root, "dist", "improve", f), "utf8"));

  test("edits its worktree, because the plugin is loaded from another folder", async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding()], (s) => skillHash(skillsDir, s), 0.5);
    const bodies: string[] = [];
    const claude = defaultRunners(standIn(root)).claude;
    const r = await improve(db, opts(root, { ...fakes({ bodies }), claude }));
    expect(r.attempts).toMatchObject([{ outcome: "proposed", costUsd: expect.closeTo(0.3, 5) }]);
    expect(r.attempts[0]!.refused).toBeUndefined();
    expect(logs(root)[0]).toContain("Done.");
    expect(bodies[0]).not.toContain("Done.");
    db.close();
  }, SLOW);

  test("whose edit is refused names the edit, and keeps the model's answer", async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding()], (s) => skillHash(skillsDir, s), 0.5);
    const stand = standIn(root);
    // The plugin of the worktree itself, as the loop loaded it before.
    const claude: Runners["claude"] = (prompt, wt, cap) => defaultRunners(stand, join(wt, "plugins", "lucid")).claude(prompt, wt, cap);
    const r = await improve(db, opts(root, { ...fakes(), claude }));
    const reason = `the fix changed no file; Claude Code refused Edit ${SKILLS}/drafting-notes/SKILL.md`;
    expect(r.attempts).toMatchObject([{ outcome: "failed", reason, refused: [`Edit ${SKILLS}/drafting-notes/SKILL.md`] }]);
    expect(formatImprove(r)).toContain(r.attempts[0]!.log!);
    expect(logs(root)[0]).toContain("I could not edit the file.");
    // The Store keeps the refusal, and not the model's answer.
    expect(db.query("SELECT status, note FROM proposals").all()).toEqual([{ status: "failed", note: reason }]);
    db.close();
  }, SLOW);
});

describe("Findings", () => {
  test("a queued Finding that detection no longer reports is closed with its reason, and comes back as a new row", () => {
    const db = openStore(":memory:");
    const rows = () => db.query("SELECT skill, status, note FROM proposals ORDER BY id").all() as { skill: string; status: string; note: string | null }[];
    const queue = (list: Finding[], exists?: (s: string) => boolean) => queueFindings(db, list, () => "hash", 0.5, 1, exists);
    queue([finding(), finding({ skill: "open-one" }), finding({ skill: "old-one" })]);
    db.run("UPDATE proposals SET status = 'proposed' WHERE skill = 'open-one'");
    const r = queue([finding({ skill: "old-one" })], (s) => s !== "old-one");
    const limit = "it no longer meets its limit (a rate at 2x the Plugin median); the last value was 3";
    expect(r).toMatchObject({ queued: 0, updated: 0, closed: [{ skill: "drafting-notes", kind: "weak", reason: limit }, { skill: "old-one", kind: "weak", reason: "there is no skill old-one any more" }] });
    expect(rows()).toEqual([{ skill: "drafting-notes", status: "closed", note: limit }, { skill: "open-one", status: "proposed", note: null }, { skill: "old-one", status: "closed", note: "there is no skill old-one any more" }]);
    expect(queue([finding()])).toMatchObject({ queued: 1, closed: [] });
    expect(rows().map((x) => x.status)).toEqual(["closed", "proposed", "closed", "queued"]);
    db.close();
  });

  test("without a judge, unjudged misses open no missed-trigger Finding, and close none that they could still confirm", () => {
    const db = openStore(":memory:");
    const DAY = 86_400_000;
    const NOW = Date.parse("2026-12-10T00:00:00Z");
    let n = 0;
    const miss = (skill: string, verdict: string, at: number) =>
      db.query("INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, judge_verdict, prompt_at) VALUES ('s', ?, ?, ?, ?)").run(`f${n++}`, `lucid:${skill}`, verdict, at);
    const pass = (now: number) => queueFindings(db, detectFindings(db, { config: cfg, now }), () => "hash", 0.5, now, undefined, undecided(db, cfg, now));
    const queued = () => db.query("SELECT skill FROM proposals WHERE status = 'queued' ORDER BY skill").all().map((r) => (r as { skill: string }).skill);
    for (const skill of ["busy", "quiet"]) for (let i = 0; i < 3; i++) miss(skill, "plausible_miss", NOW);
    expect(pass(NOW)).toMatchObject({ queued: 2 });

    // Forty days on, the verdicts are out of the window. Only `busy` and `new-one` have candidates that wait for the judge.
    const later = NOW + 40 * DAY;
    for (const skill of ["busy", "new-one"]) for (let i = 0; i < 3; i++) miss(skill, "unjudged", later);
    miss("quiet", "unjudged", later);
    expect(pass(later)).toMatchObject({ queued: 0, closed: [{ skill: "quiet", kind: "missed-trigger" }] });
    expect(queued()).toEqual(["busy"]);
    // The judge confirms none of them, so the Finding closes.
    db.run("UPDATE missed_trigger_candidates SET judge_verdict = 'not_a_miss' WHERE judge_verdict = 'unjudged'");
    expect(pass(later)).toMatchObject({ closed: [{ skill: "busy" }] });
    expect(queued()).toEqual([]);
    db.close();
  });

  test("priority is harm first, then the largest gap", () => {
    const list = [finding({ kind: "unused", gap: 9 }), finding({ kind: "weak", gap: 1 }), finding({ kind: "weak", gap: 2 }), finding({ kind: "regression", gap: 0 })];
    expect(list.sort(byPriority).map((f) => `${f.kind}:${f.gap}`)).toEqual(["regression:0", "weak:2", "weak:1", "unused:9"]);
  });

  test("detect reads the queries, CI regressions and the age rule, for own skills only", () => {
    const db = openStore(":memory:");
    const NOW = Date.parse("2026-12-10T00:00:00Z");
    const inv = db.query(
      "INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms) VALUES (?, 's', 0, ?, 'claude', 'skill_tool_use', ?, ?, 'turn_end', ?, 10)",
    );
    for (let i = 0; i < 12; i++) {
      for (const s of ["lucid:weak-one", "lucid:ok-a", "lucid:ok-b", "lucid:ok-c", "lucid:ok-d", "other:bad"]) {
        // Separate sessions, so no pair is a merge candidate; other:bad is weak too, but not an own skill.
        inv.run(`${s}-${i}`, s, NOW - i * 3_600_000, NOW, (s.endsWith("weak-one") || s === "other:bad") && i < 8 ? "error" : "success");
      }
    }
    const run = db.query("INSERT INTO eval_runs (run_key, started_at, budget, cap_usd, spent_usd, partial) VALUES ('k', ?, 'ci', 5, 1, 0) RETURNING id").get(NOW) as { id: number };
    db.query("INSERT INTO eval_results (eval_run_id, skill, kind, model, case_name, score, runs, passed_runs, passed, verdict) VALUES (?, 'ok-a', 'trigger', 'm', 'c', 0.4, 3, 1, 0, 'confirmed')").run(run.id);
    db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES ('lucid:old-one', 'x', 'lucid', 0), ('lucid:new-one', 'x', 'lucid', 0)").run();
    const born = (s: string) => (s === "old-one" ? NOW - 90 * 86_400_000 : s === "new-one" ? NOW - 10 * 86_400_000 : undefined);
    const f = detectFindings(db, { config: cfg, now: NOW, skillBornAt: born, overBudget: [{ skill: "ok-b", rules: ["SIZE-001"] }] });
    expect(f.map((x) => `${x.kind}:${x.skill}`).sort()).toEqual(["over-budget:ok-b", "regression:ok-a", "unused:old-one", "weak:weak-one"]);
    db.close();
  });
});

describe("PR body", () => {
  const good = renderBody({
    kind: "weak", query: "weak-skills", threshold: "2x", value: 3, evidence: { invocations: 12 }, changes: ["SKILL.md | 2 +-"],
    gate: { lint: "0 error(s), 0 warning(s)", baseline: "none", verdictBefore: "no regression", verdictAfter: "no regression", result: "ok" },
    costUsd: 0.3, key: "drafting-notes weak 0123456789ab",
  });

  test("the template passes its own check", () => {
    expect(bodyProblems(good)).toEqual([]);
  });

  test("the check finds missing parts and Store data", () => {
    expect(bodyProblems(good.replace("## Cost\n- $0.3000", "## Cost\n"))).toEqual(expect.arrayContaining(['section "## Cost" is empty']));
    expect(bodyProblems(good.replace(/Suppression key:.*/, ""))).toHaveLength(1);
    expect(bodyProblems(good.replace("- invocations: 12", "- session: 0b5e4d1c-1111-4222-8333-944455556666"))[0]).toContain("id from the Store");
    expect(bodyProblems(good.replace("- invocations: 12", "- co-invoked with mattpocock-skills:grill-me"))[0]).toContain("another plugin's skill");
  });
});
