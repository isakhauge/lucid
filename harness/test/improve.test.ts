import { afterAll, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bodyProblems, renderBody } from "../src/improve/body";
import { byPriority, detectFindings, failedFindings, type Finding, queueFindings, remember, retryFailed, retryWithCap, undecided } from "../src/improve/findings";
import { skillHash } from "../src/improve/local";
import { formatImprove, improve, type Runners } from "../src/improve/loop";
import { defaultRunners } from "../src/improve/runners";
import { saveScore, triggerHash } from "../src/improve/trigger-score";
import { loadConfig } from "../src/core/config";
import { judgedEntry } from "../src/eval/baseline";
import { openStore, setMeta } from "../src/store/db";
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
function fakes(state: { verdict?: string; passed?: boolean; prState?: string; prs?: { url: string; state: string }[]; bodies?: string[]; ghCalls?: string[][] } = {}): Runners {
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
      if (args[0] === "pr" && args[1] === "list") return { ok: true, stdout: JSON.stringify(state.prs ?? []) };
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
    async triggerScore() {
      throw new Error("no test asked for");
    },
  };
}

const opts = (root: string, runners: Runners) => ({ repoRoot: root, capUsd: 1, maxOpen: 3, maxOpenPerSkill: 1, runners, paid: true });
const status = (db: Database) => db.query("SELECT status FROM proposals ORDER BY id").all().map((r) => (r as { status: string }).status);

/** Each test runs many git commands, which can pass 5 seconds on a Windows runner. */
const SLOW = 30_000;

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
    const rejected = await improve(db, { ...opts(root, fakes({ prState: "CLOSED" })), paid: false });
    expect(rejected.synced).toEqual({ merged: 0, rejected: 1 });
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 0, suppressed: 1 });
    // 50% worse brings it back, and so does new content.
    expect(queueFindings(db, [finding({ value: 4.5 })], hash, 0.5)).toMatchObject({ suppressed: 0 });
    db.run("DELETE FROM proposals WHERE kind = 'weak' AND status = 'queued'");
    appendFileSync(join(skillsDir, "drafting-notes", "SKILL.md"), "3. New step. Done when done.\n");
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 1, suppressed: 0 });
    db.close();
  }, SLOW);

  test("another process cannot write between what the queue reads and what it writes", () => {
    const path = join(mkdtempSync(join(tmp, "queue-")), "store.sqlite");
    const [db, other] = [openStore(path), openStore(path)];
    other.run("PRAGMA busy_timeout = 0");
    let refused: unknown;
    // The queue asks for the hash after its first read. A write that got in here would end it with SQLITE_BUSY_SNAPSHOT.
    const hash = () => {
      try {
        setMeta(other, "import", "x");
      } catch (err) {
        refused = (err as { code?: string }).code;
      }
      return "hash";
    };
    expect(queueFindings(db, [finding()], hash, 0.5)).toMatchObject({ queued: 1 });
    expect(refused).toBe("SQLITE_BUSY");
    other.close();
    db.close();
  });

  test("nobody agreed to pay: it says what the fix would run, and nothing starts", async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding()], () => skillHash(skillsDir, "drafting-notes"), 0.5);
    const never = async () => {
      throw new Error("started without a yes");
    };
    const { paid: _, ...unpaid } = opts(root, { ...fakes(), claude: never, eval: never, triggerScore: never });
    const r = await improve(db, unpaid);
    expect(r).toMatchObject({ paid: false, spentUsd: 0, left: 1, attempts: [{ outcome: "skipped", plan: { what: expect.stringContaining("the fix") } }] });
    expect(formatImprove(r)).toContain("1 fix(es) to pay for, of 1 Finding(s) in the queue. The cap is $1.00");
    expect(status(db)).toEqual(["queued"]);
    expect(sh(root, "branch", "--list", "improve/*")).toBe("");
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

describe("an error that says nothing about the fix", () => {
  const setup = () => {
    const r = repo();
    const db = openStore(":memory:");
    const hash = (s: string) => skillHash(r.skillsDir, s);
    queueFindings(db, [finding()], hash, 0.5);
    return { ...r, db, branch: `improve/drafting-notes-weak-${hash("drafting-notes").slice(0, 8)}`, detect: () => queueFindings(db, [finding()], hash, 0.5) };
  };
  const branches = (dir: string) => sh(dir, "branch", "--list", "improve/*");
  const boom = async () => { throw new Error("boom"); };

  const errors: [string, (f: Runners) => Partial<Runners>, string][] = [
    ["no login for the fix run", () => ({ claude: async () => ({ ok: false, costUsd: 0, error: "Not logged in" }) }), "the fix run failed: Not logged in"],
    ["a Linter that crashes", () => ({ lint: boom }), "boom"],
    ["an Eval that crashes", () => ({ eval: boom }), "boom"],
    ["GitHub out of reach before the fix", () => ({ gh: async () => ({ ok: false, stdout: "", stderr: "no network" }) }), "gh pr list: no network"],
    ["GitHub refusing the pull request", (f) => ({ gh: async (args, cwd) => (args[1] === "create" ? { ok: false, stdout: "", stderr: "HTTP 502" } : f.gh(args, cwd)) }), "gh pr create: HTTP 502"],
  ];
  for (const [name, over, reason] of errors)
    test(`${name} leaves the Finding in the queue, and the next run tries it again`, async () => {
      const { root, remote, db, detect } = setup();
      const r = await improve(db, opts(root, { ...fakes(), ...over(fakes()) }));
      expect(r.attempts).toMatchObject([{ outcome: "error", reason: expect.stringContaining(reason) }]);
      expect(r).toMatchObject({ needsHuman: [], left: 1 });
      expect(formatImprove(r)).toContain("Stopped by an error, still in the queue: drafting-notes weak");
      expect(db.query("SELECT COUNT(*) AS n FROM finding_memory").get()).toEqual({ n: 0 });
      expect([branches(root), branches(remote)]).toEqual(["", ""]);
      expect(sh(root, "worktree", "list").split("\n")).toHaveLength(1);
      expect(detect()).toMatchObject({ suppressed: 0, updated: 1 });
      expect((await improve(db, opts(root, fakes()))).attempts).toMatchObject([{ outcome: "proposed" }]);
      db.close();
    }, SLOW);

  test("a remote out of reach stops the Finding before the fix is paid", async () => {
    const { root, db } = setup();
    sh(root, "remote", "set-url", "origin", join(tmp, "no-such-remote"));
    const r = await improve(db, opts(root, { ...fakes(), claude: boom }));
    expect(r.attempts).toMatchObject([{ outcome: "error", costUsd: 0, reason: expect.stringContaining("git ls-remote") }]);
    expect(status(db)).toEqual(["queued"]);
    db.close();
  }, SLOW);

  const crashes: [string, (f: Runners) => Partial<Runners>, number][] = [
    ["a fix run without a result", () => ({ claude: async (_p, _w, max) => ({ ok: false, costUsd: max, unknownUsd: max, error: "no JSON from claude" }) }), 1],
    ["an Eval that says that a run gave no result", () => ({ eval: async (_w, _s, cap) => ({ verdict: "partial", passed: false, spentUsd: cap - 0.1, unknownUsd: cap - 0.2 }) }), 0.7],
    ["an Eval command that dies", () => ({ eval: boom }), 0.9],
  ];
  for (const [name, over, unknown] of crashes)
    test(`${name} counts as what it could spend, and no other Finding starts`, async () => {
      const { root, db, skillsDir } = setup();
      mkdirSync(join(skillsDir, "writing-letters"), { recursive: true });
      writeFileSync(join(skillsDir, "writing-letters", "SKILL.md"), "---\nname: writing-letters\n---\n1. Write. Done when written.\n");
      sh(root, "add", "-A");
      sh(root, "commit", "-qm", "two");
      queueFindings(db, [finding(), finding({ skill: "writing-letters" })], (s) => skillHash(skillsDir, s), 0.5);
      const r = await improve(db, opts(root, { ...fakes(), ...over(fakes()) }));
      expect(r.unknownUsd).toBeCloseTo(unknown, 5);
      expect(r.spentUsd).toBeLessThanOrEqual(1);
      expect(r.attempts).toMatchObject([{ outcome: "error" }]);
      expect(r).toMatchObject({ left: 2, needsHuman: [], stoppedAtCap: false });
      expect(formatImprove(r)).toContain(`cost unknown, up to $${unknown.toFixed(2)}`);
      expect(status(db)).toEqual(["queued", "queued"]);
      db.close();
    }, SLOW);

  test("the cost of a run that ended in an error still counts", async () => {
    const { root, db } = setup();
    const r = await improve(db, opts(root, { ...fakes(), eval: async () => ({ verdict: "partial", passed: false, spentUsd: 0.2 }) }));
    expect(r.spentUsd).toBeCloseTo(0.3, 5);
    expect((db.query("SELECT cost_usd FROM proposals").get() as { cost_usd: number }).cost_usd).toBeCloseTo(0.3, 5);
    db.close();
  }, SLOW);

  /** What a run leaves that was stopped: its locked worktree and its branch, `pushed` or not. */
  const leave = (root: string, branch: string, o: { pushed?: boolean; pid?: number; lock?: boolean; email?: string } = {}) => {
    const wt = join(mkdtempSync(join(tmp, "left-")), "harness-improve-old");
    const start = sh(root, "rev-parse", "HEAD");
    const lock = o.lock === false ? [] : ["--lock", "--reason", `harness improve ${o.pid ?? process.pid} ${start}`];
    sh(root, "worktree", "add", "-q", ...lock, "-b", branch, wt, "HEAD");
    if (o.pushed || o.email) {
      appendFileSync(join(wt, SKILLS, "drafting-notes", "SKILL.md"), "9. Old.\n");
      sh(wt, "-c", "user.name=x", "-c", `user.email=${o.email ?? "lucid-harness@users.noreply.github.com"}`, "commit", "-qam", "old");
    }
    if (o.pushed) sh(wt, "push", "-q", "origin", branch);
    return wt;
  };

  test("a run that was killed leaves nothing that blocks the next run", async () => {
    const { root, skillsDir } = repo();
    const path = join(mkdtempSync(join(tmp, "store-")), "store.sqlite");
    const db = openStore(path);
    queueFindings(db, [finding()], (s) => skillHash(skillsDir, s), 0.5);
    const src = (f: string) => JSON.stringify(join(import.meta.dir, "..", "src", f));
    const script = join(mkdtempSync(join(tmp, "kill-")), "run.ts");
    writeFileSync(script, `import { improve } from ${src("improve/loop.ts")};
import { openStore } from ${src("store/db.ts")};
const gh = async () => ({ ok: true, stdout: "[]" });
await improve(openStore(${JSON.stringify(path)}), { repoRoot: ${JSON.stringify(root)}, capUsd: 1, maxOpen: 3, maxOpenPerSkill: 1, paid: true,
  runners: { gh, claude: async () => { process.kill(process.pid, "SIGKILL"); await Bun.sleep(5000); } } as never });
`);
    Bun.spawnSync(["bun", script]);
    expect(branches(root)).toContain("improve/drafting-notes-weak-");
    expect(status(db)).toEqual(["queued"]);
    const r = await improve(db, opts(root, fakes()));
    expect(r.leftovers).toMatchObject([{ removed: true }]);
    expect(r.attempts).toMatchObject([{ outcome: "proposed" }]);
    expect(sh(root, "worktree", "list").split("\n")).toHaveLength(1);
    db.close();
  }, SLOW);

  test("a run that was stopped after its push is cleaned up on the remote too, also when its folder is gone", async () => {
    const { root, db, branch } = setup();
    rmSync(leave(root, branch, { pushed: true }), { recursive: true });
    const r = await improve(db, opts(root, fakes()));
    expect(r.leftovers).toMatchObject([{ branch, removed: true }]);
    expect(r.attempts).toMatchObject([{ outcome: "proposed" }]);
    db.close();
  }, SLOW);

  test("a leftover with an open pull request stays, and its Finding becomes that proposal", async () => {
    const { root, remote, db, branch } = setup();
    leave(root, branch, { pushed: true });
    const url = "https://github.com/o/r/pull/3";
    const r = await improve(db, opts(root, { ...fakes({ prs: [{ url, state: "OPEN" }] }), claude: boom }));
    expect(r.leftovers).toMatchObject([{ branch, removed: false, reason: expect.stringContaining(url) }]);
    expect(r.attempts).toEqual([]);
    expect(branches(remote)).toContain(branch);
    expect(sh(root, "worktree", "list")).toContain(branch);
    expect(db.query("SELECT status, pr_url, branch FROM proposals").all()).toEqual([{ status: "proposed", pr_url: url, branch }]);
    db.close();
  }, SLOW);

  const kept: [string, Parameters<typeof leave>[2], Partial<Runners>, string | undefined][] = [
    ["when GitHub does not answer", { pushed: true }, { gh: async () => ({ ok: false, stdout: "", stderr: "no network" }) }, "no network"],
    ["when someone else committed to it", { email: "a-person@example.com" }, {}, "commit"],
    ["when the run that made it is still going", { pid: process.ppid }, {}, "still"],
    // Not made by this loop, or by a version that left no mark: nothing proves whose it is.
    ["when it has no mark of the loop", { lock: false }, {}, undefined],
  ];
  for (const [name, how, over, reason] of kept)
    test(`a leftover stays ${name}, and its Finding waits unpaid`, async () => {
      const { root, db, branch } = setup();
      const wt = leave(root, branch, how);
      const tip = sh(root, "rev-parse", branch);
      const r = await improve(db, opts(root, { ...fakes(), ...over, claude: boom }));
      if (reason) expect(r.leftovers).toMatchObject([{ branch, removed: false, reason: expect.stringContaining(reason) }]);
      else expect(r.leftovers).toEqual([]);
      expect(r.attempts).toMatchObject([{ outcome: "skipped", costUsd: 0, reason: expect.stringContaining(branch) }]);
      expect(sh(root, "rev-parse", branch)).toBe(tip);
      expect(readFileSync(join(wt, SKILLS, "drafting-notes", "SKILL.md"), "utf8")).toContain("Draft");
      expect(status(db)).toEqual(["queued"]);
      db.close();
    }, SLOW);
});

describe("a Finding that does not fit the cap", () => {
  const CUT = { eval: async () => ({ verdict: "partial", passed: false, spentUsd: 0.9, capped: true }) };
  /** Two skills, so that one Finding can use up what the next one needs. `priced` puts the known cost of a run in the Store. */
  const setup = (o: { cases?: number; perRun?: number } = {}) => {
    const { root, skillsDir } = repo();
    for (let i = 0; i < (o.cases ?? 0); i++) {
      const dir = join(skillsDir, "drafting-notes", "evals", "quality", `case-${i}`);
      mkdirSync(join(dir, "graders"), { recursive: true });
      writeFileSync(join(dir, "prompt.md"), "draft\n");
    }
    if (o.cases) {
      sh(root, "add", "-A");
      sh(root, "commit", "-qm", "cases");
    }
    const db = openStore(":memory:");
    if (o.perRun) {
      const e = db.query("INSERT INTO eval_runs (run_key, started_at, budget, cap_usd, spent_usd, partial) VALUES ('k', 1, 'local', 9, ?, 0) RETURNING id").get(o.perRun * 10) as { id: number };
      db.query("INSERT INTO eval_results (eval_run_id, skill, kind, model, case_name, score, runs, passed_runs, passed) VALUES (?, 'other', 'quality', 'claude-sonnet-5-5', 'c', 1, 10, 10, 1)").run(e.id);
    }
    const detect = (value = 3) => queueFindings(db, [finding({ value })], (s) => skillHash(skillsDir, s), 0.5);
    detect();
    let fixes = 0;
    const run = (over: Partial<Runners> = {}, capUsd = 1, more: object = {}) => {
      retryWithCap(db, capUsd);
      detect();
      const f = fakes();
      return improve(db, { ...opts(root, { ...f, claude: (...a) => (fixes++, f.claude(...a)), ...over }), capUsd, ...more });
    };
    return { db, skillsDir, run, detect, fixes: () => fixes };
  };

  test("is set aside with the cap and the cost, and the same cap does not pay for it again", async () => {
    const { db, run, fixes } = setup();
    const r = await run(CUT);
    expect(r.attempts).toMatchObject([{ outcome: "failed", costUsd: expect.closeTo(1, 5), reason: expect.stringContaining("does not fit the $1.00 cap") }]);
    expect(r.attempts[0]!.reason).toContain("$1.00 was spent");
    expect(r.needsHuman).toHaveLength(1);
    expect(failedFindings(db)).toMatchObject([{ id: 1, capUsd: 1 }]);
    expect((await run()).attempts).toEqual([]);
    expect(fixes()).toBe(1);
    expect(status(db)).toEqual(["failed"]);
    db.close();
  }, SLOW);

  test("a fix run that stopped at the cap counts too", async () => {
    const { db, run } = setup();
    const r = await run({ claude: async () => ({ ok: false, costUsd: 1, error: "budget", capped: true }) });
    expect(r.attempts).toMatchObject([{ outcome: "failed", reason: expect.stringContaining("does not fit the $1.00 cap") }]);
    db.close();
  }, SLOW);

  test("comes back with a higher cap, which then has to fit", async () => {
    const { db, run, fixes } = setup();
    await run(CUT);
    expect((await run({}, 2)).attempts).toMatchObject([{ outcome: "proposed" }]);
    expect(fixes()).toBe(2);
    db.close();
  }, SLOW);

  test("a plan with a higher cap does not make the old cap pay again", async () => {
    const { db, run, fixes } = setup();
    await run(CUT);
    await run({}, 2, { paid: false });
    expect((await run()).attempts).toMatchObject([{ outcome: "failed", costUsd: 0 }]);
    expect(fixes()).toBe(1);
    db.close();
  }, SLOW);

  test("a retry by hand tries it with the same cap once", async () => {
    const { db, run, fixes } = setup();
    await run(CUT);
    expect(retryFailed(db, 1).ok).toBe(true);
    await run(CUT);
    await run();
    expect(fixes()).toBe(2);
    expect(status(db)).toEqual(["failed"]);
    db.close();
  }, SLOW);

  test("new text of the skill does not make the same cap pay again", async () => {
    const { db, run, fixes, skillsDir } = setup();
    await run(CUT);
    appendFileSync(join(skillsDir, "drafting-notes", "SKILL.md"), "3. New step. Done when done.\n");
    expect((await run()).attempts).toMatchObject([{ id: 2, outcome: "failed", costUsd: 0, reason: expect.stringContaining("$1.00") }]);
    expect(fixes()).toBe(1);
    db.close();
  }, SLOW);

  test("is found before the fix is paid for, when the runs and their cost are known", async () => {
    // 5 cases x 3 runs x $0.15 = $2.25.
    const { db, run, fixes } = setup({ cases: 5, perRun: 0.15 });
    const r = await run();
    expect(r.attempts).toMatchObject([{ outcome: "failed", costUsd: 0, reason: expect.stringContaining("15 agent run(s), about $2.25") }]);
    expect(fixes()).toBe(0);
    expect((await run({}, 3)).attempts).toMatchObject([{ outcome: "proposed" }]);
    db.close();
  }, SLOW);

  test("a retry by hand goes past that estimate", async () => {
    const { db, run, fixes } = setup({ cases: 5, perRun: 0.15 });
    await run();
    retryFailed(db, 1);
    expect((await run()).attempts).toMatchObject([{ outcome: "proposed" }]);
    expect(fixes()).toBe(1);
    db.close();
  }, SLOW);

  test("a plan says so and changes nothing", async () => {
    const { db, run } = setup({ cases: 5, perRun: 0.15 });
    expect((await run({}, 1, { paid: false })).attempts).toMatchObject([{ outcome: "skipped", reason: expect.stringContaining("about $2.25") }]);
    expect(status(db)).toEqual(["queued"]);
    db.close();
  }, SLOW);

  test("one that only finds too little left waits for a run with the whole cap", async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    queueFindings(db, [finding({ skill: "other-skill", kind: "regression", query: "eval verdict" }), finding()], (s) => skillHash(skillsDir, s), 0.5);
    let fixes = 0;
    const f = fakes();
    const claude: Runners["claude"] = (...a) => (fixes++, f.claude(...a));
    // The first Finding costs $0.4 and fails its gate; the second one is cut off in the $0.6 that is left.
    const evals: Runners["eval"] = async (_w, skill) =>
      fixes > 1 ? { verdict: "partial", passed: false, spentUsd: 0.5, capped: true } : { verdict: skill === "other-skill" ? "confirmed" : "no regression", passed: true, spentUsd: 0.15 };
    const first = await improve(db, opts(root, { ...f, claude, eval: evals }));
    expect(first.attempts).toMatchObject([{ outcome: "failed" }, { outcome: "error", reason: expect.stringContaining("the $0.60 that was left") }]);
    expect(status(db)).toEqual(["failed", "queued"]);
    expect((await improve(db, opts(root, f))).attempts).toMatchObject([{ id: 2, outcome: "proposed" }]);
    db.close();
  }, SLOW);
});

describe("failed Findings", () => {
  const setup = async () => {
    const { root, skillsDir } = repo();
    const db = openStore(":memory:");
    const detect = () => queueFindings(db, [finding()], (s) => skillHash(skillsDir, s), 0.5);
    detect();
    await improve(db, opts(root, fakes({ verdict: "confirmed" })));
    return { db, detect, skillsDir };
  };

  test("are listed with their reason, and one can go back in the queue", async () => {
    const { db, detect } = await setup();
    expect(failedFindings(db)).toMatchObject([{ id: 1, skill: "drafting-notes", kind: "weak", note: expect.stringContaining("gate failed"), later: undefined }]);
    expect(detect()).toMatchObject({ suppressed: 1, queued: 0 });
    expect(retryFailed(db, 1)).toEqual({ ok: true, skill: "drafting-notes", kind: "weak" });
    expect(status(db)).toEqual(["queued"]);
    expect(detect()).toMatchObject({ suppressed: 0, updated: 1 });
    expect(failedFindings(db)).toEqual([]);
    db.close();
  }, SLOW);

  test("only a failed one goes back, and only when it has not come back itself", async () => {
    const { db, detect, skillsDir } = await setup();
    appendFileSync(join(skillsDir, "drafting-notes", "SKILL.md"), "3. New step. Done when done.\n");
    expect(detect()).toMatchObject({ queued: 1 });
    expect(failedFindings(db)).toMatchObject([{ id: 1, later: { id: 2, status: "queued" } }]);
    expect(retryFailed(db, 1)).toMatchObject({ ok: false, reason: expect.stringContaining("#2") });
    expect(retryFailed(db, 2)).toMatchObject({ ok: false, reason: expect.stringContaining("queued") });
    expect(retryFailed(db, 99)).toMatchObject({ ok: false });
    expect(status(db)).toEqual(["failed", "queued"]);
    db.close();
  }, SLOW);

  test("a pull request that a person closed stays suppressed after a retry", async () => {
    const { db } = await setup();
    remember(db, finding(), "another", "rejected");
    expect(retryFailed(db, 1).ok).toBe(true);
    expect(db.query("SELECT outcome FROM finding_memory").all()).toEqual([{ outcome: "rejected" }]);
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
      // The Evals measured nothing, so the fix did not fail its gate: the Finding waits.
      expect(r.attempt).toMatchObject({ outcome: "error" });
      expect(r.attempt.reason).toContain(`drafting-notes: ${verdict}`);
      expect(r.bodies).toEqual([]);
      expect(r.status).toEqual(["queued"]);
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

describe("a missed trigger with a trigger score", () => {
  /** A Front Door with one trigger case and a stored score, and a loop that a person allowed to test the fix. */
  async function run(o: { before?: number; after?: number; measure?: boolean; capUsd?: number; models?: string[]; fix?: (skillDir: string) => void; test?: Partial<Runners>; dirty?: boolean; costUsd?: number } = {}) {
    const { root, skillsDir } = repo();
    const dir = join(skillsDir, "drafting-notes");
    mkdirSync(join(dir, "evals", "trigger", "plain"), { recursive: true });
    writeFileSync(join(dir, "evals", "trigger", "plain", "prompt.md"), "draft my notes\n");
    sh(root, "add", "-A");
    sh(root, "commit", "-qm", "a trigger case");
    if (o.dirty) appendFileSync(join(dir, "SKILL.md"), "Not committed.\n");
    const db = openStore(":memory:");
    queueFindings(db, [finding({ kind: "missed-trigger" })], (s) => skillHash(skillsDir, s), 0.5);
    if (o.before !== undefined) saveScore(db, { skill: "drafting-notes", textHash: triggerHash(skillsDir, "drafting-notes"), mean: o.before, cases: 8, runs: 24, models: ["m-1"], costUsd: o.costUsd ?? 0.4, measuredAt: 1 });
    const seen = { fixes: 0, fixCap: 0, tests: 0, evals: 0, said: [] as string[], bodies: [] as string[] };
    const base = fakes({ bodies: seen.bodies });
    const report = await improve(db, {
      ...opts(root, {
        ...base,
        async claude(prompt, worktree, cap) {
          seen.fixes++;
          seen.fixCap = cap;
          if (!o.fix) return base.claude(prompt, worktree, cap);
          o.fix(join(worktree, SKILLS, "drafting-notes"));
          return { ok: true, costUsd: 0.1 };
        },
        async eval(...args) {
          seen.evals++;
          return base.eval(...args);
        },
        async triggerScore() {
          seen.tests++;
          return { spentUsd: 0.4, score: { mean: o.after ?? 1, cases: 8, runs: 24, models: o.models ?? ["m-1"] } };
        },
        ...o.test,
      }),
      capUsd: o.capUsd ?? 1, measure: o.measure ?? true, say: (line) => seen.said.push(line),
    });
    const out = { report, attempt: report.attempts[0]!, seen, status: status(db)[0] };
    db.close();
    return out;
  }

  test("a fix that scores higher opens a pull request that shows both scores", async () => {
    const r = await run({ before: 0.5, after: 0.75 });
    expect(r.attempt).toMatchObject({ outcome: "proposed", costUsd: expect.closeTo(0.5, 5) });
    expect(r.seen).toMatchObject({ fixes: 1, tests: 1, evals: 0 });
    expect(bodyProblems(r.seen.bodies[0]!)).toEqual([]);
    expect(r.seen.bodies[0]).toContain("drafting-notes 0.5 (trigger score, 24 runs)");
    expect(r.seen.bodies[0]).toContain("trigger score 0.75");
    // The number of runs and the cap come before the money is spent, and the fix leaves enough for the test.
    expect(r.seen.said[0]).toContain("24 agent run(s), about $0.40. The cap is $1.00");
    expect(r.seen.fixCap).toBeCloseTo(0.5, 5);
  }, SLOW);

  test("a fix that scores no higher fails its gate", async () => {
    const r = await run({ before: 0.5, after: 0.5 });
    expect(r.attempt).toMatchObject({ outcome: "failed", reason: expect.stringContaining("trigger mean 0.5 against 0.5") });
  }, SLOW);

  const unpaid: [string, Parameters<typeof run>[0], string][] = [
    ["nobody asked for the paid test", { before: 0.5, measure: false }, "improve --measure"],
    ["the skill has no score for its text", {}, "improve measure drafting-notes"],
    ["no fix can score higher", { before: 1 }, "Add an Eval case"],
    ["the cap leaves too little for the test", { before: 0.5, costUsd: 0.9 }, "--cap"],
  ];
  for (const [name, o, reason] of unpaid)
    test(`it waits, unpaid, when ${name}`, async () => {
      const r = await run(o);
      expect(r.attempt).toMatchObject({ outcome: "skipped", costUsd: 0, reason: expect.stringContaining(reason) });
      expect(r.seen).toMatchObject({ fixes: 0, tests: 0 });
      expect(r.status).toBe("queued");
    }, SLOW);

  test("it stops before the fix when the score is for text that is not committed", async () => {
    const r = await run({ before: 0.5, dirty: true });
    expect(r.attempt).toMatchObject({ outcome: "error", costUsd: 0, reason: expect.stringContaining("not committed") });
    expect(r.seen.fixes).toBe(0);
  }, SLOW);

  test("a test that did not finish, or ran on another model, compares nothing", async () => {
    const cut = await run({ before: 0.5, test: { triggerScore: async () => ({ spentUsd: 0.3, reason: "the run is not complete" }) } });
    expect(cut.attempt).toMatchObject({ outcome: "error", costUsd: expect.closeTo(0.4, 5), reason: expect.stringContaining("the run is not complete") });
    const other = await run({ before: 0.5, after: 1, models: ["m-2"] });
    expect(other.attempt).toMatchObject({ outcome: "error", reason: expect.stringContaining("m-2") });
    expect([cut.status, other.status]).toEqual(["queued", "queued"]);
  }, SLOW);

  test("a test that the cap stopped sets the Finding aside, so the same cap does not pay again", async () => {
    const r = await run({ before: 0.5, test: { triggerScore: async () => ({ spentUsd: 0.9, reason: "the run is not complete: the cap stopped it", capped: true }) } });
    expect(r.attempt).toMatchObject({ outcome: "failed", reason: expect.stringContaining("does not fit the $1.00 cap") });
    expect(r.status).toBe("failed");
  }, SLOW);

  test("a fix that changes the cases that measure it fails", async () => {
    const r = await run({ before: 0.5, fix: (dir) => writeFileSync(join(dir, "evals", "trigger", "plain", "prompt.md"), "easy\n") });
    expect(r.attempt).toMatchObject({ outcome: "failed", reason: expect.stringContaining("changed the trigger cases") });
    expect(r.seen.tests).toBe(0);
  }, SLOW);
});

describe("the Eval runner of the loop", () => {
  const evalWith = async (report: unknown) => {
    const dir = mkdtempSync(join(tmp, "worktree-"));
    mkdirSync(join(dir, "harness", "src"), { recursive: true });
    writeFileSync(join(dir, "harness", "src", "cli.ts"), `console.log(${JSON.stringify(JSON.stringify(report))});\n`);
    return defaultRunners().eval(dir, "a", 1);
  };
  /** A worktree whose Harness fails: it prints on stderr and exits with 1, as the CLI does. */
  const failing = (text: string) => {
    const dir = mkdtempSync(join(tmp, "worktree-"));
    mkdirSync(join(dir, "harness", "src"), { recursive: true });
    writeFileSync(join(dir, "harness", "src", "cli.ts"), `console.error(${JSON.stringify(text)});\nprocess.exit(1);\n`);
    return dir;
  };
  const skill = (over: object = {}) => ({ skill: "a", verdict: "no regression", mean: 0.9, cases: [{ passed: true }], ...over });

  test("a Verdict counts only when cases ran, to the end", async () => {
    expect(await evalWith({ spentUsd: 0.2, partial: false, invocations: [], skills: [skill()] })).toEqual({ verdict: "no regression", passed: true, mean: 0.9, spentUsd: 0.2, capped: false });
    expect(await evalWith({ spentUsd: 0.2, partial: false, invocations: [], skills: [skill({ cases: [{ passed: true }, { passed: false }] })] })).toMatchObject({ passed: false });
    expect(await evalWith({ spentUsd: 0, partial: true, invocations: [], skills: [skill({ verdict: "no baseline", cases: [] })] })).toMatchObject({ verdict: "not run", passed: false });
    expect(await evalWith({ spentUsd: 1, partial: true, invocations: [], skills: [skill()] })).toMatchObject({ verdict: "partial", spentUsd: 1, capped: false });
    expect(await evalWith({ spentUsd: 1, partial: true, capped: true, invocations: [], skills: [skill()] })).toMatchObject({ verdict: "partial", capped: true });
    expect(await evalWith({ spentUsd: 1, partial: false, invocations: [{ status: "failed" }], skills: [skill()] })).toMatchObject({ verdict: "partial" });
    const errored = (error: string) => ({ spentUsd: 1, partial: false, invocations: [], skills: [skill({ cases: [{ passed: false, errors: 1, error }] })] });
    expect(await evalWith(errored("exit 1: Not logged in"))).toMatchObject({ verdict: "partial" });
    // A run that used all its turns did run: its graders scored it.
    expect(await evalWith(errored("exit 1: Reached maximum number of turns (10)"))).toMatchObject({ verdict: "no regression" });
    expect(evalWith("no report")).rejects.toThrow("harness eval gave no report");
  }, SLOW);

  test("a cap above the local budget reaches the Eval, which only lowers the cap of its budget", async () => {
    const dir = mkdtempSync(join(tmp, "worktree-"));
    mkdirSync(join(dir, "harness", "src"), { recursive: true });
    // The mean carries the arguments back.
    writeFileSync(join(dir, "harness", "src", "cli.ts"), `console.log(JSON.stringify({ spentUsd: 0, partial: false, invocations: [], skills: [{ skill: "a", verdict: "no regression", mean: process.argv.slice(2).join(" "), cases: [{ passed: true }] }] }));\n`);
    const args = async (cap: number) => String((await defaultRunners().eval(dir, "a", cap)).mean);
    expect(await args(0.7)).toBe("eval a --paid --json --budget local --cap 0.7000");
    expect(await args(3)).toBe("eval a --paid --json --budget ci --cap 3.0000");
    expect(await args(99)).toBe("eval a --paid --json --budget release --cap 99.0000");
  }, SLOW);

  test("a fix run that Claude Code stopped at its budget is told apart from other errors", async () => {
    const dir = mkdtempSync(join(tmp, "budget-"));
    const say = (o: object) => {
      writeFileSync(join(dir, "c.ts"), `console.log(${JSON.stringify(JSON.stringify(o))});\nprocess.exit(1);\n`);
      return defaultRunners(["bun", join(dir, "c.ts")]).claude("x", dir, 1);
    };
    expect(await say({ is_error: true, subtype: "error_max_budget_usd", total_cost_usd: 1.02 })).toMatchObject({ ok: false, capped: true, costUsd: 1.02 });
    expect(await say({ is_error: true, subtype: "success", result: "Not logged in", total_cost_usd: 0 })).toMatchObject({ ok: false, capped: false, costUsd: 0 });
    // Nobody knows what a run cost that was killed before it said so.
    expect(await say({ is_error: true })).toMatchObject({ ok: false, costUsd: 1, unknownUsd: 1 });
    writeFileSync(join(dir, "c.ts"), "process.exit(137);\n");
    expect(await defaultRunners(["bun", join(dir, "c.ts")]).claude("x", dir, 1)).toMatchObject({ ok: false, costUsd: 1, unknownUsd: 1 });
  }, SLOW);

  test("reads the report of a command that failed, and does not take a crash for a result", async () => {
    const r = defaultRunners();
    expect(await r.lint(failing(JSON.stringify({ errors: 2, warnings: 1 })), ["a"])).toEqual({ errors: 2, warnings: 1 });
    expect(await r.eval(failing(JSON.stringify({ spentUsd: 0.4, partial: false, invocations: [{ status: "failed" }], skills: [skill()] })), "a", 1)).toMatchObject({ verdict: "partial", spentUsd: 0.4 });
    expect(r.lint(failing("boom"), ["a"])).rejects.toThrow("harness lint gave no report: boom");
    expect(r.collisions(failing("boom"))).rejects.toThrow("harness collisions gave no report: boom");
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
    expect(r.attempts).toMatchObject([{ outcome: "error", reason, refused: [`Edit ${SKILLS}/drafting-notes/SKILL.md`] }]);
    expect(formatImprove(r)).toContain(r.attempts[0]!.log!);
    expect(logs(root)[0]).toContain("I could not edit the file.");
    // The Store keeps the refusal, and not the model's answer.
    expect(db.query("SELECT status, note FROM proposals").all()).toEqual([{ status: "queued", note: reason }]);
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

  test("a regression is the Verdict of the latest run, also when an older report is imported after it", () => {
    const db = openStore(":memory:");
    const run = (day: number, verdict: string | null) => {
      const e = db.query("INSERT INTO eval_runs (run_key, started_at, budget, cap_usd, spent_usd, partial) VALUES (?, ?, 'local', 1, 1, 0) RETURNING id").get(`${day}`, Date.UTC(2026, 11, day)) as { id: number };
      db.query("INSERT INTO eval_results (eval_run_id, skill, kind, model, case_name, score, runs, passed_runs, passed, verdict) VALUES (?, 'ok-a', 'trigger', 'm', 'c', 0.4, 3, 1, 0, ?)").run(e.id, verdict);
    };
    const found = () => detectFindings(db, { config: cfg, now: Date.UTC(2026, 11, 26) }).map((f) => [f.kind, f.evidence.day]);
    run(9, "no regression");
    run(3, "confirmed");
    expect(found()).toEqual([]);
    run(12, "confirmed");
    // A run of only some cases has no Verdict, so it does not settle the regression.
    run(14, null);
    expect(found()).toEqual([["regression", "2026-12-12"]]);
    db.close();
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
    // The importer reads the outcome from the tool calls, so each error has a failed one.
    db.run("INSERT INTO invocation_tool_calls (session_id, source, invocation_id, seq, tool_name, is_error, at) SELECT session_id, source, invocation_id, 0, 'Bash', outcome = 'error', started_at FROM skill_invocations");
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
