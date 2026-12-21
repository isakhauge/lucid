import { afterAll, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bodyProblems, renderBody } from "../src/improve/body";
import { byPriority, detectFindings, type Finding, queueFindings } from "../src/improve/findings";
import { skillHash } from "../src/improve/local";
import { improve, type Runners } from "../src/improve/loop";
import { loadConfig } from "../src/core/config";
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
function fakes(state: { verdict?: string; prState?: string; bodies?: string[]; ghCalls?: string[][] } = {}): Runners {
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
      return { verdict: state.verdict ?? "no regression", mean: 0.9, spentUsd: 0.2 };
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

describe("Findings", () => {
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
