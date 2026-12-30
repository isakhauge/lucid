import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../src/core/config";
import { SKILLS_DIR } from "../src/core/paths";
import { detectFindings } from "../src/improve/findings";
import { auditMissedTriggers, claudeJudge, type Judge } from "../src/store/audit";
import { closeStore, openStore } from "../src/store/db";
import { importFiles } from "../src/store/import";
import { mineWorkflows } from "../src/store/mining";
import { formatNightly, newestModel, nightlyDue, passProblem, runNightly } from "../src/store/nightly";
import { syncRegistry } from "../src/store/registry";
import { boundaryViolations, NAMED_QUERIES, type QueryConfig, runQuery, toPublic } from "../src/store/queries";

const tmp = mkdtempSync(join(tmpdir(), "harness-nightly-test-"));
const savedConfigDir = process.env.CLAUDE_CONFIG_DIR;
beforeAll(() => {
  // No real ~/.claude: the registry reads only the fixture plugin.
  process.env.CLAUDE_CONFIG_DIR = join(tmp, "claude-home");
});
afterAll(() => {
  if (savedConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
  else process.env.CLAUDE_CONFIG_DIR = savedConfigDir;
  rmSync(tmp, { recursive: true, force: true });
});

const NOW = Date.parse("2026-12-10T12:00:00Z");
const DAY = 86_400_000;
const OWN = "lucid";
const config = { ...loadConfig(), storeJudgeModel: "fake", budgetUsd: { ...loadConfig().budgetUsd, storeJudge: 1 } };
const qcfg = config.improvement as unknown as QueryConfig;

/** A plugin with three skills; `reviewing-invoices` is the one the prompts nearly match. */
function plugin(): string {
  const root = join(tmp, "plugin");
  for (const [name, desc] of [
    ["reviewing-invoices", "Reviews billing invoices for tax errors and missing totals."],
    ["drafting-letters", "Drafts formal letters from a short brief."],
    ["never-used", "Plans a garden layout."],
  ]) {
    mkdirSync(join(root, "skills", name!), { recursive: true });
    writeFileSync(join(root, "skills", name!, "SKILL.md"), `---\nname: ${name}\ndescription: ${desc}\n---\nBody.\n`);
  }
  return root;
}

/** One tool call in each Invocation, failed where the outcome is an error: the importer reads the outcome from the calls. */
const oneCallEach = (db: Database) =>
  db.run(`INSERT INTO invocation_tool_calls (session_id, source, invocation_id, seq, tool_name, is_error, at)
          SELECT session_id, source, invocation_id, 0, 'Bash', outcome = 'error', started_at FROM skill_invocations`);

/** A prompt record as Claude Code writes it for a person, and the record that lists the session's skills. */
const PERSON = { origin: { kind: "human" }, promptSource: "typed" };
const listing = (names: string[], isInitial = true) => JSON.stringify({ type: "attachment", attachment: { type: "skill_listing", names, isInitial } });

/** Five prompts that share words with reviewing-invoices, in turns that start no skill. */
function transcripts(): string[] {
  const file = join(tmp, "s-audit.jsonl");
  const lines: string[] = [listing([`${OWN}:reviewing-invoices`, `${OWN}:drafting-letters`])];
  ["check these billing invoices for tax errors", "billing invoices totals look wrong, tax errors?", "find tax errors in billing invoices from march",
    "are the billing invoices missing totals", "review billing invoices: tax errors and totals"].forEach((text, i) => {
    const ts = new Date(NOW - (i + 1) * 3_600_000).toISOString();
    lines.push(JSON.stringify({ type: "user", sessionId: "s-audit", uuid: `u${i}`, timestamp: ts, ...PERSON, message: { role: "user", content: text } }));
    lines.push(JSON.stringify({ type: "assistant", sessionId: "s-audit", uuid: `a${i}`, timestamp: ts, message: { role: "assistant", content: [{ type: "text", text: "ok" }] } }));
  });
  writeFileSync(file, lines.join("\n"));
  return [file];
}

/**
 * Invocations: a weak skill (6 errors in 10), four healthy skills, a skill of another plugin, and two
 * skills that always run in the same session. Tool calls outside spans hold one workflow in 6 sessions.
 */
function seed(db: Database): void {
  const inv = db.query(
    `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms)
     VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'turn_end', ?, 1000)`,
  );
  const skills = ["weak", "ok-1", "ok-2", "ok-3", "ok-4"].map((s) => `${OWN}:${s}`);
  for (let i = 0; i < 10; i++) {
    const at = NOW - (i + 1) * DAY;
    skills.forEach((s, k) => inv.run(`s${i}`, k, s, at, at + 1000, s.endsWith(":weak") && i < 6 ? "error" : "success"));
    inv.run(`s${i}`, 9, "other-plugin:weak-too", at, at + 1000, i < 8 ? "error" : "success");
  }
  oneCallEach(db);
  const call = db.query("INSERT INTO invocation_tool_calls (session_id, source, seq, tool_name, at) VALUES (?, ?, ?, ?, ?)");
  const session = db.query("INSERT INTO sessions (session_id, source, cwd_hash, started_at) VALUES (?, ?, ?, ?)");
  for (let s = 0; s < 6; s++) {
    const at = NOW - s * DAY;
    session.run(`w${s}`, `w${s}`, `project-${s % 2}`, at);
    ["Grep", "Read", "Read", "Edit", "Bash"].forEach((tool, i) => call.run(`w${s}`, `w${s}`, i, tool, at + i));
  }
}

describe("nightly pass", () => {
  test("each named query returns results, and the judge stops at its cap", async () => {
    const db = openStore(join(tmp, "store.sqlite"));
    seed(db);
    let calls = 0;
    const judge: Judge = async () => {
      calls++;
      return { verdict: "plausible_miss", costUsd: 0.4 };
    };
    expect(nightlyDue(db, NOW)).toBe(true);
    const r = await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), judge, countTokens: async (t) => Math.ceil(t.length / 3.5), now: NOW });

    // The cap is $1 and each call costs $0.40: three calls run, the other two candidates wait.
    expect(r.audit).toMatchObject({ prompts: 5, candidates: 5, judged: 3, unjudged: 2, stoppedAtCap: true });
    expect(calls).toBe(3);
    expect(r.audit.spentUsd).toBeCloseTo(1.2, 5);
    expect(r.registry).toBe(3);
    expect(r.workflows).toBeGreaterThan(0);
    expect(r.recalibration).toMatchObject({ status: "measured" });
    expect(nightlyDue(db, NOW)).toBe(false);

    for (const q of NAMED_QUERIES) expect(runQuery(db, q, qcfg, NOW).length, q).toBeGreaterThan(0);
    expect(runQuery(db, "weak-skills", qcfg, NOW).map((w) => (w as { skill: string }).skill)).toEqual([`${OWN}:weak`, "other-plugin:weak-too"]);
    expect(runQuery(db, "unused-skills", qcfg, NOW)).toEqual([{ skill: `${OWN}:never-used`, lastUsedAt: null }, { skill: `${OWN}:drafting-letters`, lastUsedAt: null }, { skill: `${OWN}:reviewing-invoices`, lastUsedAt: null }].sort((a, b) => a.skill.localeCompare(b.skill)));
    expect(runQuery(db, "missed-trigger-hotspots", qcfg, NOW)).toEqual([{ skill: `${OWN}:reviewing-invoices`, misses: 3, unjudged: 2 }]);
    expect(runQuery(db, "uncovered-workflows", qcfg, NOW)[0]).toMatchObject({ pattern: "Grep,Read,Edit,Bash", sessions: 6 });

    // A second pass judges what the cap left, and adds no duplicate candidates.
    const again = await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), judge, countTokens: async () => 1, now: NOW + 2 * DAY });
    expect(again.audit).toMatchObject({ candidates: 0, judged: 2, unjudged: 0 });
    closeStore(db);
  });

  test("a pass that stops with an error, or is ended, stays due and says where it stopped", async () => {
    const db = openStore(":memory:");
    const pass = (now: number, more: object = {}) => runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), now, ...more });
    const zebra = Object.assign(new Error("/home/zebra/secret.jsonl is gone"), { code: "ENOENT" });
    expect(passProblem(db, NOW)).toBeUndefined();
    await expect(pass(NOW, { detect: () => { throw zebra; } })).rejects.toThrow("is gone");
    expect(nightlyDue(db, NOW)).toBe(true);
    expect(passProblem(db, NOW)).toContain("stopped with ENOENT at its step findings");
    // The Store keeps no path, so it keeps no message either.
    expect(passProblem(db, NOW)).not.toContain("zebra");

    // A step that never comes back is a pass that something ended from outside.
    let reached = () => {};
    const there = new Promise<void>((r) => (reached = r));
    void pass(NOW, { judge: () => (reached(), new Promise(() => {})) });
    await there;
    // While it can still be at work, no second one starts and nothing is wrong.
    expect(nightlyDue(db, NOW + 30_000)).toBe(false);
    expect(passProblem(db, NOW + 30_000)).toBeUndefined();
    expect(nightlyDue(db, NOW + 61_000)).toBe(true);
    expect(passProblem(db, NOW + 61_000)).toContain("did not finish: something ended it at its step missed starts");

    await pass(NOW + 120_000);
    expect(passProblem(db, NOW + DAY)).toBeUndefined();
    expect(nightlyDue(db, NOW + 121_000)).toBe(false);
    db.close();
  });

  test("a judge call that gives no cost counts as what was left, and no other call starts", async () => {
    const db = openStore(":memory:");
    seed(db);
    const limits: number[] = [];
    const judge: Judge = async (_prompt, _skill, _description, maxUsd) => {
      limits.push(maxUsd);
      if (limits.length === 2) throw new Error("killed");
      return { verdict: "plausible_miss", costUsd: 0.4 };
    };
    const r = await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), judge, now: NOW });
    expect(limits).toEqual([1, 0.6]);
    expect(r.audit).toMatchObject({ judged: 1, unjudged: 4, spentUsd: 1, unknownUsd: 0.6, stoppedAtCap: false });
    expect(formatNightly(r)).toContain("cost unknown, up to $0.60");
    closeStore(db);
  });

  test("with no judge, every candidate stays unjudged and is reported", async () => {
    const db = openStore(":memory:");
    const r = await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), now: NOW });
    expect(r.audit).toMatchObject({ candidates: 5, judged: 0, unjudged: 5, stoppedAtCap: false });
    expect(r.recalibration.status).toBe("skipped");

    // A later pass with the judge reads what waited, also after more passes without it, and a verdict is not asked for twice.
    await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), now: NOW + DAY });
    let calls = 0;
    const judge: Judge = async () => ({ verdict: calls++ ? "plausible_miss" : "not_a_miss", costUsd: 0.01 });
    const later = await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), judge, now: NOW + 20 * DAY });
    expect(later.audit).toMatchObject({ candidates: 0, judged: 5, unjudged: 0 });
    expect(runQuery(db, "missed-trigger-hotspots", qcfg, NOW + 20 * DAY)).toEqual([{ skill: `${OWN}:reviewing-invoices`, misses: 4, unjudged: 0 }]);
    expect((await runNightly(db, { config, pluginRoot: plugin(), files: transcripts(), judge, now: NOW + 21 * DAY })).audit.judged).toBe(0);
    expect(calls).toBe(5);
    db.close();
  });
});

describe("newestModel", () => {
  const listed = [
    { id: "claude-sonnet-5-5", created_at: "2026-09-01T00:00:00Z" },
    { id: "claude-opus-5-6", created_at: "2026-12-05T00:00:00Z" },
    { id: "claude-sonnet-5-6", created_at: "2026-12-01T00:00:00Z" },
  ];

  test("an alias means the newest model of its family, whatever the list order", () => {
    expect(newestModel("sonnet", listed)).toBe("claude-sonnet-5-6");
    expect(newestModel("claude-sonnet-5-5", listed)).toBe("claude-sonnet-5-5");
    expect(() => newestModel("haiku", listed)).toThrow("no haiku model listed");
  });
});

describe("the default judge", () => {
  test("names the concrete model behind the alias", async () => {
    const fake = join(tmp, "judge.ts");
    writeFileSync(fake, 'console.log(JSON.stringify({ result: "MISS", total_cost_usd: 0.01, modelUsage: { "claude-haiku-5-5": {} } }));');
    expect(await claudeJudge("haiku", ["bun", fake])("p", "s", "d", 1)).toEqual({ model: "claude-haiku-5-5", verdict: "plausible_miss", costUsd: 0.01 });
  });

  test("passes what is left of the cap on, and takes an answer without a cost for no answer", async () => {
    const fake = join(tmp, "judge-args.ts");
    writeFileSync(fake, 'console.log(JSON.stringify({ result: process.argv[process.argv.indexOf("--max-budget-usd") + 1], total_cost_usd: 0.01 }));');
    expect((await claudeJudge("haiku", ["bun", fake])("p", "s", "d", 0.25)).verdict).toBe("not_a_miss");
    writeFileSync(fake, 'if (process.argv[process.argv.indexOf("--max-budget-usd") + 1] !== "0.2500") process.exit(1); console.log(JSON.stringify({ result: "MISS" }));');
    expect(claudeJudge("haiku", ["bun", fake])("p", "s", "d", 0.25)).rejects.toThrow("no cost");
  });
});

describe("weak-skills", () => {
  test("tiny Front Door spans flag no Internal Skill, and no Front Door is listed", () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    const doors = ["ask", "planning", "building"].map((s) => `${OWN}:${s}`);
    const internals = ["planning-grill-plan", "building-implement-change"].map((s) => `${OWN}:${s}`);
    for (const s of doors) reg.run(s, "Routes a request. Use when a request needs a skill.", OWN);
    for (const s of internals) reg.run(s, "Does the work. Internal to lucid:planning.", OWN);
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, input_tokens)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'next_anchor', ?, ?, ?)`,
    );
    for (let i = 0; i < 10; i++) {
      const at = NOW - (i + 1) * DAY;
      // A Front Door span closes as soon as it Delegates: 10 ms and 10 tokens. One door errors 8 times in 10.
      doors.forEach((s, k) => inv.run(`s${i}`, k, s, at, at + 10, s.endsWith(":ask") && i < 8 ? "error" : "success", 10, 10));
      internals.forEach((s, k) => inv.run(`s${i}`, 3 + k, s, at, at + 60_000, "success", 60_000, 5_000));
    }
    expect(runQuery(db, "weak-skills", qcfg, NOW)).toEqual([]);
    db.close();
  });

  test("a Front Door is flagged on its Routing Miss rate; a decline and a Delegation are no miss", () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    for (const s of ["planning", "building", "inquiry", "git"]) reg.run(`${OWN}:${s}`, "Routes a request. Use when a request needs a skill.", OWN);
    reg.run(`${OWN}:planning-grill-plan`, "Does the work. Internal to lucid:planning.", OWN);
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, parent_invocation_id)
       VALUES (?, 'src', ?, ?, ?, ?, ?, ?, 'next_anchor', 'success', 10, ?) RETURNING invocation_id`,
    );
    const span = (session: string, seq: number, skill: string, at: number, parent: number | null = null, typed = false) =>
      (inv.get(session, seq, `${OWN}:${skill}`, typed ? "user" : "claude", typed ? "typed_command" : "skill_tool_use", at, at, parent) as { invocation_id: number }).invocation_id;
    const prompt = db.query("INSERT INTO prompt_fingerprints (session_id, source, seq, fingerprint, at) VALUES (?, 'src', ?, 'f', ?)");
    for (let i = 0; i < 10; i++) {
      const at = NOW - (i + 1) * DAY;
      // planning: re-routed to building one prompt later (a miss) in 6 sessions; in 4 it Delegated first.
      const door = span(`m${i}`, 0, "planning", at);
      if (i >= 6) span(`m${i}`, 1, "planning-grill-plan", at + 1, door);
      prompt.run(`m${i}`, 0, at + 2);
      span(`m${i}`, 2, "building", at + 3, null, i % 2 === 0);
      // inquiry declines: git anchors only in the third user turn, after 3 prompts or as a command typed after 2.
      span(`d${i}`, 0, "inquiry", at);
      const typed = i < 8;
      for (let p = 1; p <= (typed ? 2 : 3); p++) prompt.run(`d${i}`, p, at + p);
      span(`d${i}`, 1, "git", at + 4, null, typed);
    }
    const weak = runQuery(db, "weak-skills", qcfg, NOW) as { skill: string; rates: Record<string, number>; flags: string[] }[];
    expect(weak.map(({ skill, rates, flags }) => ({ skill, rates, flags }))).toEqual([{ skill: `${OWN}:planning`, rates: { routingMiss: 0.6 }, flags: ["routingMiss"] }]);
    db.close();
  });
});

describe("the error rate of weak-skills", () => {
  /** Ten Invocations of each skill, each with `calls` tool calls; the first calls of the first Invocations are of the listed kinds. */
  function weakOf(skills: Record<string, { calls: number; bad?: { tool: string; denied?: boolean }[] }>) {
    const db = openStore(":memory:");
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'turn_end', ?, 1000) RETURNING invocation_id`,
    );
    const call = db.query("INSERT INTO invocation_tool_calls (session_id, source, invocation_id, seq, tool_name, is_error, denied, at) VALUES (?, 'src', ?, ?, ?, ?, ?, ?)");
    Object.entries(skills).forEach(([name, s], k) => {
      const bad = [...(s.bad ?? [])];
      for (let i = 0; i < 10; i++) {
        const at = NOW - (i + 1) * DAY;
        // The bad calls are spread out, one in each Invocation, before a second one lands in any.
        const mine = bad.filter((_, n) => n % 10 === i);
        const { invocation_id } = inv.get(`${name}-${i}`, k, `${OWN}:${name}`, at, at + 1000, mine.length > 0 ? "error" : "success") as { invocation_id: number };
        for (let c = 0; c < s.calls; c++) call.run(`${name}-${i}`, invocation_id, c, mine[c]?.tool ?? "Read", mine[c] ? 1 : 0, mine[c]?.denied ? 1 : 0, at);
      }
    });
    const found = detectFindings(db, { config: qcfg, now: NOW }).filter((f) => f.kind === "weak");
    db.close();
    return found;
  }
  const failed = (n: number, tool = "Bash") => Array.from({ length: n }, () => ({ tool }));
  const peers = { a: { calls: 10, bad: failed(2) }, b: { calls: 10, bad: failed(2) }, c: { calls: 10, bad: failed(2) } };

  test("a long skill with one failed call in many is not weak, and a short one with the same number of them is", () => {
    // Both have a failed call in 8 of 10 Invocations: 8 of 500 calls (1.6%) and 8 of 50 (16%). The median is 2%.
    const weak = weakOf({ ...peers, long: { calls: 50, bad: failed(8) }, short: { calls: 5, bad: failed(8) } });
    expect(weak.map((f) => [f.skill, f.evidence.flags, (f.evidence.rates as { error: number }).error])).toEqual([["short", ["error"], 0.16]]);
  });

  test("two failed calls in ten Invocations flag no skill, however few calls it makes; three do", () => {
    const clean = { a: { calls: 10 }, b: { calls: 10 }, c: { calls: 10 } };
    expect(weakOf({ ...clean, tiny: { calls: 1, bad: failed(2) } })).toEqual([]);
    expect(weakOf({ ...clean, tiny: { calls: 1, bad: failed(3) } }).map((f) => f.skill)).toEqual(["tiny"]);
  });

  test("the evidence says how many calls failed and in which tools, and names no tool of another plugin or server", () => {
    const bad = [...failed(5), ...failed(2, "Edit"), { tool: "mcp__zebra-crm__find_customer" }, { tool: "mcp__other__read" }, { tool: "zebra_tool" }, { tool: "Read", denied: true }];
    const [weak] = weakOf({ ...peers, short: { calls: 5, bad } });
    expect(weak!.evidence).toMatchObject({ toolCalls: 50, failedCalls: { Bash: 5, Edit: 2, "MCP tool": 2, "other tool": 1 } });
    expect(Object.keys(weak!.evidence.failedCalls as object)).toEqual(["Bash", "Edit", "MCP tool", "other tool"]);
  });

  test("a call that was denied is no failed call", () => {
    const weak = weakOf({ ...peers, asks: { calls: 5, bad: Array.from({ length: 8 }, () => ({ tool: "Bash", denied: true })) } });
    expect(weak).toEqual([]);
  });
});

describe("the medians of weak-skills", () => {
  /** Ten Invocations of each skill, with this duration, these tokens and this many errors. Returns each flagged skill with its flags. */
  function flagged(skills: Record<string, { ms: number; tokens?: number; errors?: number }>): Record<string, string[]> {
    const db = openStore(":memory:");
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, input_tokens)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'turn_end', ?, ?, ?)`,
    );
    Object.entries(skills).forEach(([name, s], k) => {
      for (let i = 0; i < 10; i++) {
        const at = NOW - (i + 1) * DAY;
        inv.run(`s${i}`, k, name, at, at + s.ms, i < (s.errors ?? 0) ? "error" : "success", s.ms, s.tokens ?? 1000);
      }
    });
    oneCallEach(db);
    const weak = runQuery(db, "weak-skills", qcfg, NOW) as { skill: string; flags: string[] }[];
    db.close();
    return Object.fromEntries(weak.map((w) => [w.skill, w.flags]));
  }
  const own = { [`${OWN}:a`]: { ms: 40_000 }, [`${OWN}:b`]: { ms: 50_000 }, [`${OWN}:c`]: { ms: 80_000 } };

  test("short skills of another plugin do not make a skill of the Plugin an outlier", () => {
    const tiny = Object.fromEntries(["x", "y", "z", "w"].map((s) => [`other-plugin:${s}`, { ms: 60, tokens: 10 }]));
    expect(flagged({ ...own, ...tiny })).toEqual({});
  });

  test("long or failing skills of another plugin do not hide a weak skill of the Plugin", () => {
    const bad = Object.fromEntries(["x", "y", "z", "w"].map((s) => [`other-plugin:${s}`, { ms: 900_000, errors: 9 }]));
    const weak = flagged({ ...own, [`${OWN}:slow`]: { ms: 200_000, errors: 6 }, ...bad });
    expect(weak[`${OWN}:slow`]).toEqual(["error", "duration"]);
    // Another plugin's skill stays in the local list, against the Plugin median.
    expect(weak["other-plugin:x"]).toEqual(["error", "duration"]);
  });

  test("with fewer than three own skills, a rate meets the floor alone, and duration and tokens flag nothing", () => {
    const two = { [`${OWN}:a`]: { ms: 1000 }, [`${OWN}:failing`]: { ms: 90_000, tokens: 90_000, errors: 6 } };
    expect(flagged({ ...two, "other-plugin:x": { ms: 900_000 } })).toEqual({ [`${OWN}:failing`]: ["error"] });
    expect(flagged({ [`${OWN}:failing`]: { ms: 1000, errors: 6 } })).toEqual({ [`${OWN}:failing`]: ["error"] });
    expect(flagged({ "other-plugin:x": { ms: 900_000 }, "other-plugin:y": { ms: 1000 } })).toEqual({});
  });
});

describe("a Front Door that starts another Front Door in the same turn", () => {
  const door = "Routes a request. Use when a request needs a skill.";
  const QUIET = ["git", "language", "handoff", "dream", "expedition"];
  const SKILLS: Record<string, { description: string; requires?: string }> = {
    planning: { description: door, requires: "lucid:planning-grill-plan" },
    "planning-grill-plan": { description: "Does the work. Internal to lucid:planning.", requires: "lucid:tracking lucid:building" },
    building: { description: door, requires: "lucid:inquiry" },
    inquiry: { description: door },
    tracking: { description: door },
    thinking: { description: door },
    ask: { description: door },
    ...Object.fromEntries(QUIET.map((s) => [s, { description: door }])),
  };

  /** Imports 10 sessions, each one turn that starts these skills in order, and returns the Routing Miss rate of each flagged Front Door. Quiet sessions of five other Front Doors keep the median at 0. */
  function flagged(chain: string[]): Record<string, number | undefined> {
    const dir = mkdtempSync(join(tmp, "hand-on-"));
    for (const [name, s] of Object.entries(SKILLS)) {
      mkdirSync(join(dir, "skills", name), { recursive: true });
      writeFileSync(join(dir, "skills", name, "SKILL.md"), `---\nname: ${name}\ndescription: "${s.description}"\n${s.requires ? `metadata:\n  requires: ${s.requires}\n` : ""}---\nBody.\n`);
    }
    const files = [chain, ...QUIET.map((s) => [s])].flatMap((skills, n) => Array.from({ length: 10 }, (_, i) => {
      let at = NOW - (i + 1) * DAY;
      const record = (type: string, content: unknown, extra: object = {}) =>
        JSON.stringify({ type, sessionId: `s${n}-${i}`, uuid: crypto.randomUUID(), timestamp: new Date((at += 1000)).toISOString(), message: { role: type, content }, ...extra });
      const [first, ...rest] = skills;
      const file = join(dir, `s${n}-${i}.jsonl`);
      writeFileSync(
        file,
        [
          record("user", `<command-name>/${OWN}:${first}</command-name>`),
          record("assistant", [{ type: "text", text: "on it" }], { attributionSkill: `${OWN}:${first}` }),
          ...rest.flatMap((s, k) => [
            record("assistant", [{ type: "tool_use", id: `t${k}`, name: "Skill", input: { skill: `${OWN}:${s}` } }]),
            record("user", [{ type: "tool_result", tool_use_id: `t${k}`, content: "ok" }]),
          ]),
        ].join("\n"),
      );
      return file;
    }));
    const db = openStore(":memory:");
    syncRegistry(db, [{ source: OWN, namespace: OWN, skillsDir: join(dir, "skills") }]);
    importFiles(db, files);
    const weak = runQuery(db, "weak-skills", qcfg, NOW) as { skill: string; rates: { routingMiss?: number } }[];
    db.close();
    return Object.fromEntries(weak.map((w) => [w.skill, w.rates.routingMiss]));
  }

  test("handing on to a Front Door it does not declare is a Routing Miss", () => {
    expect(flagged(["planning", "building"])).toEqual({ [`${OWN}:planning`]: 1 });
  });

  test("`ask` is not judged on it: another Front Door is what it leads to", () => {
    expect(flagged(["ask", "building"])).toEqual({});
  });

  test("a Delegation that it declares is none", () => {
    expect(flagged(["building", "inquiry"])).toEqual({});
  });

  test("the declared Delegations of a skill that called it are none, also when it hands the request back", () => {
    // planning-grill-plan starts tracking, which goes back to it, and then starts building.
    expect(flagged(["planning", "planning-grill-plan", "tracking", "building"])).toEqual({});
  });

  test("a hand-on after its own Internal Skill worked is none", () => {
    expect(flagged(["planning", "planning-grill-plan", "thinking"])).toEqual({});
  });
});

describe("merge-candidates", () => {
  test("a Front Door and its own Internal Skill are skipped without a link; another door's is not", () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    reg.run(`${OWN}:git`, "Records changes. Use when a change needs a commit.", OWN);
    reg.run(`${OWN}:git-commit-changes`, `Commits changes. Internal to ${OWN}:git.`, OWN);
    reg.run(`${OWN}:tracking-file-tickets`, `Files Tickets. Internal to ${OWN}:tracking.`, OWN);
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'next_anchor', 'success', 1000)`,
    );
    for (let i = 0; i < 10; i++) ["git", "git-commit-changes", "tracking-file-tickets"].forEach((s, k) => inv.run(`s${i}`, k, `${OWN}:${s}`, NOW + k, NOW + k));
    const pairs = (runQuery(db, "merge-candidates", qcfg, NOW) as { a: string; b: string }[]).map((p) => `${p.a} ${p.b}`).sort();
    expect(pairs).toEqual([`${OWN}:git ${OWN}:tracking-file-tickets`, `${OWN}:git-commit-changes ${OWN}:tracking-file-tickets`]);
    db.close();
  });

  test("a Delegation pair is skipped; two skills that only share sessions are still reported", () => {
    const db = openStore(":memory:");
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, parent_invocation_id)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'next_anchor', 'success', 1000, ?) RETURNING invocation_id`,
    );
    for (let i = 0; i < 10; i++) {
      const at = NOW - (i + 1) * DAY;
      const door = inv.get(`s${i}`, 0, `${OWN}:planning`, at, at, null) as { invocation_id: number };
      inv.run(`s${i}`, 1, `${OWN}:planning-grill-plan`, at + 1, at + 1, door.invocation_id);
      inv.run(`s${i}`, 2, `${OWN}:drafting-notes`, at + 2, at + 2, null);
      inv.run(`s${i}`, 3, `${OWN}:writing-notes`, at + 3, at + 3, null);
    }
    const pairs = (runQuery(db, "merge-candidates", qcfg, NOW) as { a: string; b: string }[]).map((p) => `${p.a} ${p.b}`);
    expect(pairs).toContain(`${OWN}:drafting-notes ${OWN}:writing-notes`);
    expect(pairs).not.toContain(`${OWN}:planning ${OWN}:planning-grill-plan`);
    db.close();
  });

  test("the skill that suggests Front Doors is never one of a pair; two ordinary skills in the same sessions still are", () => {
    const db = openStore(":memory:");
    // The repo's own skills: what `ask` declares decides, and not its name.
    syncRegistry(db, [{ source: OWN, namespace: OWN, skillsDir: SKILLS_DIR }]);
    // A Front Door that only an older installed version has, so no current skill declares it.
    db.run(`INSERT INTO skill_registry (skill_name, description, requires, source, registered_at) VALUES ('${OWN}:zebra', 'Counts stripes. Use when a zebra needs counting.', '', '${OWN}', 0)`);
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms)
       VALUES (?, 'src', ?, ?, 'user', 'typed_command', ?, ?, 'turn_end', 'success', 1000)`,
    );
    for (let i = 0; i < 10; i++) ["ask", "ask-suggest-skills", "git-commit-changes", "thinking-critique-idea"].forEach((s, k) => inv.run(`s${i}`, k, `${OWN}:${s}`, NOW + k, NOW + k));
    const merges = detectFindings(db, { config: qcfg, now: NOW }).filter((f) => f.kind === "merge");
    expect(merges.map((f) => f.skill)).toEqual(["git-commit-changes+thinking-critique-idea"]);
    db.close();
  });

  test("two Front Doors are no pair, and neither are two skills of which one declares the other", () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, requires, source, registered_at) VALUES (?, ?, ?, ?, 0)");
    reg.run(`${OWN}:building`, "Builds code. Use when code must change.", `${OWN}:building-cover-code`, OWN);
    reg.run(`${OWN}:workspace`, "Resumes work. Use when work goes on.", "", OWN);
    // Declares workspace, which is another Front Door than its own, and git-commit-changes only as a part of a longer name.
    reg.run(`${OWN}:inquiry-research-question`, `Researches a question. Internal to ${OWN}:inquiry.`, `${OWN}:git-commit-changes-later ${OWN}:workspace`, OWN);
    reg.run(`${OWN}:git-commit-changes`, `Commits changes. Internal to ${OWN}:git.`, "", OWN);
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'next_anchor', 'success', 1000)`,
    );
    for (let i = 0; i < 10; i++)
      ["building", "workspace", "inquiry-research-question", "git-commit-changes"].forEach((s, k) => inv.run(`s${i}`, k, `${OWN}:${s}`, NOW + k, NOW + k));
    const merges = detectFindings(db, { config: qcfg, now: NOW }).filter((f) => f.kind === "merge").map((f) => f.skill).sort();
    expect(merges).toEqual(["building+git-commit-changes", "building+inquiry-research-question", "git-commit-changes+inquiry-research-question", "git-commit-changes+workspace"]);
    db.close();
  });

  test("a pair joined through a chain of Delegations is skipped", () => {
    const db = openStore(":memory:");
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, parent_invocation_id)
       VALUES (?, 'src', ?, ?, 'claude', 'skill_tool_use', ?, ?, 'next_anchor', 'success', 1000, ?) RETURNING invocation_id`,
    );
    for (let i = 0; i < 10; i++) {
      const at = NOW - (i + 1) * DAY;
      // survey-architecture Delegates to workspace, which Delegates to workspace-save-result: the two ends are never linked directly.
      let parent: number | null = null;
      ["building-survey-architecture", "workspace", "workspace-save-result"].forEach((s, k) => {
        parent = (inv.get(`s${i}`, k, `${OWN}:${s}`, at + k, at + k, parent) as { invocation_id: number }).invocation_id;
      });
    }
    expect(runQuery(db, "merge-candidates", qcfg, NOW)).toEqual([]);
    db.close();
  });
});

describe("missed-trigger audit", () => {
  test("an Internal Skill is never a candidate; its Front Door may be", async () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    reg.run(`${OWN}:planning-grill-plan`, "Grills a person on a plan. Internal to lucid:planning.", OWN);
    reg.run(`${OWN}:planning`, "Turns goals into decisions. Use when a plan needs questioning, or a decision needs a record.", OWN);
    const file = join(tmp, "s-internal.jsonl");
    const ts = new Date(NOW - 3_600_000).toISOString();
    writeFileSync(
      file,
      [
        listing([`${OWN}:planning`, `${OWN}:planning-grill-plan`]),
        JSON.stringify({ type: "user", sessionId: "s-internal", uuid: "u", timestamp: ts, ...PERSON, message: { role: "user", content: "grills a person on a plan that needs questioning" } }),
        JSON.stringify({ type: "assistant", sessionId: "s-internal", uuid: "a", timestamp: ts, message: { role: "assistant", content: [{ type: "text", text: "ok" }] } }),
      ].join("\n"),
    );
    await auditMissedTriggers(db, { files: [file], windowDays: 7, capUsd: 0, judgeModel: "fake", now: NOW });
    expect(db.query("SELECT candidate_skill FROM missed_trigger_candidates").all()).toEqual([{ candidate_skill: `${OWN}:planning` }]);
    db.close();
  });

  test("a Front Door is found when more than five Internal Skills rank above it", async () => {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    for (let i = 0; i < 6; i++) reg.run(`${OWN}:planning-step-${i}`, "Grills a person on a plan that needs questioning. Internal to lucid:planning.", OWN);
    reg.run(`${OWN}:planning`, "Turns goals into decisions. Use when a plan needs questioning, or a decision needs a record.", OWN);
    const file = join(tmp, "s-deep.jsonl");
    const ts = new Date(NOW - 3_600_000).toISOString();
    writeFileSync(
      file,
      [
        listing([`${OWN}:planning`, `${OWN}:planning-grill-plan`]),
        JSON.stringify({ type: "user", sessionId: "s-deep", uuid: "u", timestamp: ts, ...PERSON, message: { role: "user", content: "grills a person on a plan that needs questioning" } }),
        JSON.stringify({ type: "assistant", sessionId: "s-deep", uuid: "a", timestamp: ts, message: { role: "assistant", content: [{ type: "text", text: "ok" }] } }),
      ].join("\n"),
    );
    await auditMissedTriggers(db, { files: [file], windowDays: 7, capUsd: 0, judgeModel: "fake", now: NOW });
    expect(db.query("SELECT candidate_skill FROM missed_trigger_candidates").all()).toEqual([{ candidate_skill: `${OWN}:planning` }]);
    db.close();
  });
});

describe("which prompts count as a missed trigger", () => {
  const SKILL = `${OWN}:planning`;
  const TEXT = "my plan needs questioning before the decision";
  let n = 0;
  /** Audits one session with this prompt, and returns the skills that it may have missed. */
  async function missed(record: object, o: { before?: string[]; after?: string[]; text?: string; dir?: string } = {}): Promise<string[]> {
    const db = openStore(":memory:");
    const reg = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, 0)");
    reg.run(SKILL, "Turns goals into decisions. Use when a plan needs questioning, or a decision needs a record.", OWN);
    reg.run(`${OWN}:thinking`, "Tests an idea. Use when a plan needs a critique.", OWN);
    const dir = join(tmp, `kinds-${n++}`, o.dir ?? "");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "s.jsonl");
    const base = { sessionId: "s", timestamp: new Date(NOW - 3_600_000).toISOString() };
    const answer = JSON.stringify({ ...base, type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "ok" }] } });
    writeFileSync(file, [...(o.before ?? [listing([SKILL])]), JSON.stringify({ ...base, type: "user", message: { role: "user", content: o.text ?? TEXT }, ...record }), ...(o.after ?? []), answer].join("\n"));
    await auditMissedTriggers(db, { files: [file], windowDays: 7, capUsd: 0, judgeModel: "fake", now: NOW });
    const rows = db.query("SELECT candidate_skill AS s FROM missed_trigger_candidates").all() as { s: string }[];
    db.close();
    return rows.map((r) => r.s);
  }

  test("a prompt that a person typed, or a suggested one that they sent, counts", async () => {
    expect(await missed(PERSON)).toEqual([SKILL]);
    expect(await missed({ ...PERSON, promptSource: "suggestion_accepted" })).toEqual([SKILL]);
  });

  const machine: Record<string, [object, { dir?: string }?]> = {
    "an Eval grader or another headless run": [{ entrypoint: "sdk-cli", promptSource: "sdk" }],
    "a message from another agent": [{ entrypoint: "some-app", origin: null, promptSource: "sdk" }],
    "a background notice": [{ origin: { kind: "task-notification" }, promptSource: "system" }],
    "an automatic summary": [{ ...PERSON, isCompactSummary: true }],
    "a subagent brief": [{ ...PERSON, isSidechain: true, agentId: "a1" }],
    "a record that does not say who sent it": [{}],
  };
  for (const [name, [record, o]] of Object.entries(machine))
    test(`${name} does not count`, async () => {
      expect(await missed(record, o)).toEqual([]);
    });

  test("only the person's own words count, not the text they pasted", async () => {
    const paste = `<pasted_content id="1">\n${TEXT}\n</pasted_content id="1">`;
    expect(await missed(PERSON, { text: paste })).toEqual([]);
    expect(await missed(PERSON, { text: `the answer of the other one: ${paste}` })).toEqual([]);
    expect(await missed(PERSON, { text: `${TEXT} ${paste}` })).toEqual([SKILL]);
  });

  test("the session must have had the skill when Claude answered", async () => {
    expect(await missed(PERSON, { before: [] })).toEqual([]);
    expect(await missed(PERSON, { before: [listing(["other:skill"])] })).toEqual([]);
    // A list can follow the first prompt, a later list adds to it, and a new initial list replaces it.
    expect(await missed(PERSON, { before: [], after: [listing([SKILL])] })).toEqual([SKILL]);
    expect(await missed(PERSON, { before: [listing([SKILL]), listing(["other:skill"], false)] })).toEqual([SKILL]);
    expect(await missed(PERSON, { before: [listing([SKILL]), listing(["other:skill"])] })).toEqual([]);
  });
});

describe("public boundary", () => {
  test("only the Plugin's own aggregates pass, and uncovered workflows never do", async () => {
    const db = openStore(":memory:");
    seed(db);
    await runNightly(db, { config, pluginRoot: plugin(), files: [], now: NOW });
    const weak = toPublic("weak-skills", runQuery(db, "weak-skills", qcfg, NOW));
    expect(weak).toHaveLength(1);
    expect(Object.keys(weak[0] as object).sort()).toEqual(["flags", "invocations", "rates", "skill"]);
    expect(boundaryViolations(db, weak)).toEqual([]);
    expect(() => toPublic("uncovered-workflows", [])).toThrow();
    // The final check catches a value from the Store that a caller let through by mistake.
    expect(boundaryViolations(db, { skill: "other-plugin:weak-too", session: "s1" })).toEqual(expect.arrayContaining(["other-plugin:weak-too", "s1"]));
    db.close();
  });
});

describe("workflow mining", () => {
  test("keeps only patterns with enough sessions, days and projects", () => {
    const db = openStore(":memory:");
    seed(db);
    expect(mineWorkflows(db, { minSessions: 7, minDays: 1, minProjects: 1 })).toEqual([]);
    expect(mineWorkflows(db, { minSessions: 6, minDays: 6, minProjects: 3 })).toEqual([]);
    const kept = mineWorkflows(db, { minSessions: 6, minDays: 6, minProjects: 2 });
    // Read,Read collapses to one Read; the shorter sub-patterns with the same support are dropped.
    expect(kept.map((k) => k.pattern)).toEqual(["Grep,Read,Edit,Bash"]);
    db.close();
  });
});
