import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database } from "bun:sqlite";
import { closeStore, openStore, SCHEMA_VERSION } from "../src/store/db";
import { hamming, simhash } from "../src/store/fingerprint";
import { HOOK_MARK, installHook, removeHook, transcriptFromHookInput } from "../src/store/hook";
import { importEvalReport, importFiles, purge, sessionFiles } from "../src/store/import";
import { parseTranscript, sameSkill } from "../src/store/transcript";

const tmp = mkdtempSync(join(tmpdir(), "harness-store-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const SECRET_PROMPT = "please refactor the zebra-quartz billing module";
const SECRET_PATH = "C:/work/zebra-quartz";
const SECRET_BRANCH = "feature/zebra-quartz";
const SECRET_FILE_TEXT = "const zebraQuartz = 1;";

let clock = Date.parse("2026-12-01T10:00:00Z");
const base = (extra: object) => ({ sessionId: "s-1", cwd: SECRET_PATH, gitBranch: SECRET_BRANCH, entrypoint: "cli", uuid: crypto.randomUUID(), timestamp: new Date((clock += 1000)).toISOString(), ...extra });
const user = (content: unknown, extra: object = {}) => JSON.stringify(base({ type: "user", message: { role: "user", content }, ...extra }));
const assistant = (content: unknown[], extra: object = {}) =>
  JSON.stringify(base({ type: "assistant", message: { role: "assistant", content, usage: { input_tokens: 10, output_tokens: 5 } }, ...extra }));
const toolUse = (id: string, name: string, input: object = {}) => ({ type: "tool_use", id, name, input });
const toolResult = (id: string, isError = false) => ({ type: "tool_result", tool_use_id: id, is_error: isError, content: SECRET_FILE_TEXT });

/**
 * One session: a prompt; Claude calls Skill(p:a) whose span has an error; a typed /p:b confirmed by
 * attributionSkill; a typed built-in /clear; a retry of p:a that the user interrupts.
 */
function transcript(): string {
  return [
    user(SECRET_PROMPT),
    assistant([toolUse("t1", "Skill", { skill: "p:a" })]),
    user([toolResult("t1")]),
    user("skill body text", { isMeta: true }),
    assistant([toolUse("t2", "Read", { file_path: SECRET_PATH })], { attributionSkill: "p:a" }),
    user([toolResult("t2", true)]),
    assistant([toolUse("t3", "Edit", { file_path: SECRET_PATH })], { attributionSkill: "p:a" }),
    user([toolResult("t3")], { toolUseResult: { userModified: true } }),
    assistant([{ type: "text", text: "done" }], { attributionSkill: "p:a" }),
    user("<command-name>/p:b</command-name>\n<command-args></command-args>"),
    user("b body", { isMeta: true }),
    assistant([toolUse("t4", "Bash", { command: "rm -rf /" })], { attributionSkill: "p:b" }),
    user([toolResult("t4", true)], { toolDenialKind: "user" }),
    user("<command-name>/clear</command-name>"),
    assistant([{ type: "text", text: "cleared" }]),
    user("another prompt about zebra-quartz"),
    assistant([toolUse("t5", "Grep", { pattern: "zebra" })]),
    user([toolResult("t5")]),
    assistant([toolUse("t6", "Skill", { skill: "p:a" })]),
    user([{ type: "text", text: "[Request interrupted by user]" }]),
    JSON.stringify({ type: "cost-state", totalCostUSD: 0.5, totalToolDuration: 1200, totalLinesAdded: 3, totalLinesRemoved: 1 }),
    "not json",
  ].join("\n");
}

describe("parseTranscript", () => {
  const t = parseTranscript(transcript());

  test("finds one span per anchor, with typed commands confirmed by attributionSkill", () => {
    expect(t.invocations.map((i) => [i.skill, i.invokedBy, i.anchor, i.endKind, i.outcome])).toEqual([
      ["p:a", "claude", "skill_tool_use", "turn_end", "error"],
      ["p:b", "user", "typed_command", "turn_end", "denied"],
      ["p:a", "claude", "skill_tool_use", "turn_end", "interrupted"],
    ]);
    expect(t.invocations[0]!.confirmed).toBe(true);
    expect(t.invocations[0]!.corrections).toBe(1);
    expect(t.invocations[0]!.toolCalls).toBe(3);
  });

  test("keeps tool calls outside spans, and the feedback events", () => {
    expect(t.toolCalls.map((c) => [c.tool, c.invocation ?? null])).toEqual([
      ["Skill", 0], ["Read", 0], ["Edit", 0], ["Bash", 1], ["Grep", null], ["Skill", 2],
    ]);
    expect(t.feedback.map((f) => f.kind).sort()).toEqual(["correction", "denial", "interrupt", "retry"]);
    expect(t.totals).toMatchObject({ costUsd: 0.5, toolMs: 1200, inputTokens: 80, outputTokens: 40 });
  });

  test("keeps prompts only as Fingerprints", () => {
    expect(t.prompts).toHaveLength(2);
    expect(t.prompts[0]!.fingerprint).toMatch(/^[0-9a-f]{16}$/);
  });

  test("sameSkill ignores the plugin namespace", () => {
    expect(sameSkill("p:a", "a")).toBe(true);
    expect(sameSkill(undefined, "a")).toBe(false);
  });
});

describe("Fingerprints", () => {
  test("near texts are near, far texts are far", () => {
    const a = simhash("refactor the billing module to use the new invoice service today");
    const b = simhash("refactor the billing module to use the new invoice service tomorrow");
    const c = simhash("write a haiku about autumn leaves falling in the quiet park");
    expect(hamming(a, b)).toBeLessThan(hamming(a, c));
  });
});

describe("Store", () => {
  const counts = (db: Database) =>
    Object.fromEntries(
      ["sessions", "skill_invocations", "invocation_tool_calls", "feedback_events", "prompt_fingerprints", "eval_runs", "eval_results"].map((t) => [
        t,
        (db.query(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n,
      ]),
    );

  function setup() {
    const dir = mkdtempSync(join(tmp, "store-"));
    const projects = join(dir, "projects", "proj");
    mkdirSync(join(projects, "s-1", "subagents"), { recursive: true });
    const main = join(projects, "s-1.jsonl");
    writeFileSync(main, transcript());
    writeFileSync(
      join(projects, "s-1", "subagents", "agent-x.jsonl"),
      [assistant([toolUse("u1", "Skill", { skill: "p:c" })], { isSidechain: true }), user([toolResult("u1")], { isSidechain: true })].join("\n"),
    );
    const report = join(dir, "evals", "report.json");
    mkdirSync(join(dir, "evals"));
    writeFileSync(
      report,
      JSON.stringify({ startedAt: "2026-12-02T00:00:00Z", budget: "ci", capUsd: 5, spentUsd: 1, partial: false, skills: [{ skill: "a", verdict: "no regression", cases: [{ name: "a--trigger--x", kind: "trigger", model: "m", score: 1, runs: 3, passedRuns: 3, passed: true }] }] }),
    );
    return { db: openStore(join(dir, "store.sqlite")), dir, main };
  }

  test("migrates to the latest schema in WAL mode", () => {
    const { db } = setup();
    expect((db.query("PRAGMA user_version").get() as { user_version: number }).user_version).toBe(SCHEMA_VERSION);
    expect((db.query("PRAGMA journal_mode").get() as { journal_mode: string }).journal_mode).toBe("wal");
    closeStore(db);
  });

  test("re-importing the same transcripts adds no rows", () => {
    const { db, dir, main } = setup();
    const first = importFiles(db, [dir]);
    expect(first).toMatchObject({ files: 3, imported: 3, failed: 0, invocations: 4, evalRuns: 1 });
    const before = counts(db);
    expect(before).toMatchObject({ sessions: 1, skill_invocations: 4, eval_runs: 1, eval_results: 1 });
    const second = importFiles(db, [dir]);
    expect(second).toMatchObject({ imported: 0, unchanged: 3 });
    expect(counts(db)).toEqual(before);
    // A touched file with the same content is read, hashed and still skipped.
    utimesSync(main, new Date(), new Date(Date.now() + 5000));
    expect(importFiles(db, [main])).toMatchObject({ imported: 0, unchanged: 1 });
    closeStore(db);
  });

  test("a changed transcript replaces its own rows", () => {
    const { db, dir, main } = setup();
    importFiles(db, [dir]);
    const before = counts(db);
    appendFileSync(main, `\n${user("one more prompt")}`);
    expect(importFiles(db, [main])).toMatchObject({ imported: 1 });
    expect(counts(db)).toEqual({ ...before, prompt_fingerprints: before.prompt_fingerprints! + 1 });
    // A compaction rewrite: the file shrinks, and the rows follow it.
    writeFileSync(main, user("short"));
    importFiles(db, [main]);
    expect(counts(db)).toMatchObject({ skill_invocations: 1, prompt_fingerprints: 1 });
    closeStore(db);
  });

  test("stores no prompt, file, path or branch text", () => {
    const { db, dir } = setup();
    importFiles(db, [dir]);
    closeStore(db);
    const raw = readFileSync(join(dir, "store.sqlite")).toString("latin1");
    for (const secret of ["zebra", "Quartz", SECRET_PATH, SECRET_BRANCH, "rm -rf", "skill body text"]) expect(raw).not.toContain(secret);
    expect(raw).toContain("p:a");
  });

  test("purge deletes older rows and keeps them out of a re-import", () => {
    const { db, dir, main } = setup();
    importFiles(db, [dir]);
    const result = purge(db, new Date("2027-01-01T00:00:00Z"));
    expect(result.skill_invocations).toBe(4);
    expect(counts(db)).toMatchObject({ sessions: 0, skill_invocations: 0, eval_runs: 0 });
    appendFileSync(main, `\n${user("later")}`);
    importFiles(db, [main]);
    expect(counts(db)).toMatchObject({ skill_invocations: 0, prompt_fingerprints: 0 });
    closeStore(db);
  });

  test("each Invocation records the span open in its turn as its parent, and a re-import adds no rows", () => {
    const dir = mkdtempSync(join(tmp, "parents-"));
    const file = join(dir, "projects", "proj", "s-2.jsonl");
    mkdirSync(join(dir, "projects", "proj"), { recursive: true });
    writeFileSync(
      file,
      [
        user("which skill fits?"),
        assistant([toolUse("p1", "Skill", { skill: "lucid:ask" })]),
        user([toolResult("p1")]),
        assistant([toolUse("p2", "Skill", { skill: "lucid:ask-suggest-skills" })], { attributionSkill: "lucid:ask" }),
        user([toolResult("p2")]),
        user("grill my plan"),
        assistant([toolUse("p3", "Skill", { skill: "lucid:planning" })]),
        user([toolResult("p3")]),
        assistant([toolUse("p4", "Skill", { skill: "lucid:planning-grill-plan" })], { attributionSkill: "lucid:planning" }),
        user([toolResult("p4")]),
        assistant([toolUse("p5", "Skill", { skill: "lucid:workspace" })], { attributionSkill: "lucid:planning-grill-plan" }),
        user([toolResult("p5")]),
      ].join("\n"),
    );
    const db = openStore(join(dir, "store.sqlite"));
    const parents = () =>
      db
        .query(
          `SELECT c.skill_name AS skill, p.skill_name AS parent FROM skill_invocations c
           LEFT JOIN skill_invocations p ON p.invocation_id = c.parent_invocation_id ORDER BY c.seq`,
        )
        .all();
    importFiles(db, [file]);
    expect(parents()).toEqual([
      { skill: "lucid:ask", parent: null },
      { skill: "lucid:ask-suggest-skills", parent: "lucid:ask" },
      { skill: "lucid:planning", parent: null },
      { skill: "lucid:planning-grill-plan", parent: "lucid:planning" },
      { skill: "lucid:workspace", parent: "lucid:planning-grill-plan" },
    ]);
    const before = counts(db);
    // A changed file is re-read, so the rows and their parents are written again, not added.
    appendFileSync(file, `\n${assistant([{ type: "text", text: "done" }])}`);
    expect(importFiles(db, [file])).toMatchObject({ imported: 1 });
    expect(counts(db)).toEqual(before);
    expect(parents()).toHaveLength(5);
    expect(parents()[4]).toEqual({ skill: "lucid:workspace", parent: "lucid:planning-grill-plan" });
    closeStore(db);
  });

  test("the parent migration makes the next import re-read transcripts imported before it", () => {
    const { db, dir, main } = setup();
    importFiles(db, [dir]);
    // Back to schema 4: no subagent links, no parent column, and the checkpoints of the first import.
    for (const t of ["helper_usage", "session_model_costs"]) db.run(`DROP TABLE ${t}`);
    for (const c of ["model", "plugin_version", "cache_write_5m_tokens", "cache_write_1h_tokens", "cache_read_tokens", "wait_user_ms", "wait_background_ms"]) db.run(`ALTER TABLE skill_invocations DROP COLUMN ${c}`);
    db.run("ALTER TABLE transcript_ingest_state DROP COLUMN read_hash");
    db.run("DROP TABLE trigger_scores");
    db.run("ALTER TABLE proposals DROP COLUMN cap_usd");
    db.run("ALTER TABLE skill_registry DROP COLUMN requires");
    db.run("DROP TABLE subagent_links");
    db.run("DROP INDEX idx_invocations_agent");
    db.run("ALTER TABLE skill_invocations DROP COLUMN agent_id");
    db.run("DROP INDEX idx_invocations_parent");
    db.run("ALTER TABLE skill_invocations DROP COLUMN parent_invocation_id");
    db.run("PRAGMA user_version = 4");
    closeStore(db);
    const migrated = openStore(join(dir, "store.sqlite"));
    expect(importFiles(migrated, [main])).toMatchObject({ imported: 1, unchanged: 0 });
    closeStore(migrated);
  });

  test("purge unlinks a kept span from its purged parent", () => {
    const { db, dir } = setup();
    const file = join(dir, "projects", "proj", "s-3.jsonl");
    writeFileSync(
      file,
      [
        user("a prompt"),
        assistant([toolUse("q1", "Skill", { skill: "p:door" })]),
        user([toolResult("q1")]),
        assistant([toolUse("q2", "Skill", { skill: "p:door-work" })], { attributionSkill: "p:door" }),
      ].join("\n"),
    );
    importFiles(db, [file]);
    const child = db.query("SELECT started_at FROM skill_invocations WHERE skill_name = 'p:door-work'").get() as { started_at: number };
    purge(db, new Date(child.started_at));
    expect(db.query("SELECT skill_name, parent_invocation_id FROM skill_invocations WHERE source = (SELECT source FROM skill_invocations WHERE skill_name = 'p:door-work')").all()).toEqual([
      { skill_name: "p:door-work", parent_invocation_id: null },
    ]);
    closeStore(db);
  });

  test("a subagent's first span links to the span that started the Agent, whichever file is imported first", () => {
    const dir = mkdtempSync(join(tmp, "subagent-"));
    const main = join(dir, "s-4.jsonl");
    const sub = join(dir, "s-4", "subagents", "agent-ab12.jsonl");
    mkdirSync(join(dir, "s-4", "subagents"), { recursive: true });
    writeFileSync(
      main,
      [
        user("research this"),
        assistant([toolUse("m1", "Skill", { skill: "lucid:inquiry" })]),
        user([toolResult("m1")]),
        assistant([toolUse("m2", "Agent", { prompt: "go" })], { attributionSkill: "lucid:inquiry" }),
        user([toolResult("m2")], { toolUseResult: { status: "completed", agentId: "ab12" } }),
      ].join("\n"),
    );
    writeFileSync(
      sub,
      [
        user("go", { isSidechain: true, agentId: "ab12" }),
        assistant([toolUse("n1", "Skill", { skill: "lucid:inquiry-research-question" })], { isSidechain: true, agentId: "ab12" }),
        user([toolResult("n1")], { isSidechain: true, agentId: "ab12" }),
        assistant([toolUse("n2", "Skill", { skill: "lucid:workspace" })], { isSidechain: true, agentId: "ab12" }),
        user([toolResult("n2")], { isSidechain: true, agentId: "ab12" }),
      ].join("\n"),
    );
    const parents = (db: Database) =>
      db
        .query(
          `SELECT c.skill_name AS skill, p.skill_name AS parent FROM skill_invocations c
           LEFT JOIN skill_invocations p ON p.invocation_id = c.parent_invocation_id ORDER BY c.is_subagent, c.seq`,
        )
        .all();
    const expected = [
      { skill: "lucid:inquiry", parent: null },
      { skill: "lucid:inquiry-research-question", parent: "lucid:inquiry" },
      { skill: "lucid:workspace", parent: "lucid:inquiry-research-question" },
    ];
    for (const order of [[main, sub], [sub, main]]) {
      const db = openStore(join(mkdtempSync(join(dir, "store-")), "store.sqlite"));
      for (const f of order) importFiles(db, [f]);
      expect(parents(db), order[0] === main ? "main first" : "subagent first").toEqual(expected);
      closeStore(db);
    }
    // A changed main transcript replaces its rows; the subagent's span links to the new ones.
    const db = openStore(join(mkdtempSync(join(dir, "store-")), "store.sqlite"));
    importFiles(db, [main, sub]);
    appendFileSync(main, `\n${assistant([{ type: "text", text: "done" }])}`);
    expect(importFiles(db, [main])).toMatchObject({ imported: 1, failed: 0 });
    expect(parents(db)).toEqual(expected);
    purge(db, new Date(Date.parse("2027-01-01T00:00:00Z")));
    expect(parents(db)).toEqual([]);
    closeStore(db);
  });

  test("sessionFiles adds the subagent transcripts", () => {
    const { db, main } = setup();
    expect(sessionFiles(main)).toHaveLength(2);
    closeStore(db);
  });
});

describe("parallel opens", () => {
  /** Eight processes that open the Store at the same moment; returns the errors of those that fail. */
  async function openAtOnce(path: string): Promise<string[]> {
    const code = `
      const { closeStore, openStore } = await import(${JSON.stringify(join(import.meta.dir, "..", "src", "store", "db.ts"))});
      console.log("ready");
      for await (const _ of Bun.stdin.stream()) break;
      const db = openStore(${JSON.stringify(path)});
      db.query("SELECT count(*) FROM subagent_links").get();
      closeStore(db);`;
    const procs = Array.from({ length: 8 }, () => Bun.spawn(["bun", "-e", code], { stdin: "pipe", stdout: "pipe", stderr: "pipe" }));
    // Each one has loaded before any may open.
    await Promise.all(procs.map((p) => p.stdout.getReader().read()));
    for (const p of procs) {
      p.stdin.write("go\n");
      p.stdin.end();
    }
    const ends = await Promise.all(procs.map(async (p) => ({ err: await new Response(p.stderr).text(), code: await p.exited })));
    return ends.filter((e) => e.code !== 0).map((e) => e.err);
  }

  test("eight processes open a new Store at once, and one that only needs its migrations", async () => {
    // Several rounds, because one round can pass by luck.
    for (let round = 0; round < 5; round++) {
      const path = join(mkdtempSync(join(tmp, "parallel-")), "store.sqlite");
      expect(await openAtOnce(path)).toEqual([]);
      const db = openStore(path);
      expect(db.query("PRAGMA user_version").get()).toEqual({ user_version: SCHEMA_VERSION });
      closeStore(db);
      // Already in WAL mode, so only the migrations are left to race for.
      const empty = join(mkdtempSync(join(tmp, "parallel-")), "store.sqlite");
      const wal = new Database(empty, { create: true });
      wal.run("PRAGMA journal_mode = WAL");
      wal.close();
      expect(await openAtOnce(empty)).toEqual([]);
    }
  }, 60_000);
});

describe("Eval reports", () => {
  const skill = (over: object = {}) => ({ skill: "a", verdict: "confirmed", planned: 1, cases: [{ name: "a--trigger--x", kind: "trigger", model: "m", score: 0, runs: 3, passedRuns: 0, passed: false }], ...over });
  const verdicts = (report: object) => {
    const db = openStore(":memory:");
    const file = join(mkdtempSync(join(tmp, "report-")), "report.json");
    writeFileSync(file, JSON.stringify({ startedAt: "2026-12-02T00:00:00Z", ...report }));
    expect(importEvalReport(db, file)).toBe(1);
    expect(importEvalReport(db, file)).toBe("unchanged");
    const out = db.query("SELECT verdict FROM eval_results").all().map((r) => (r as { verdict: string | null }).verdict);
    closeStore(db);
    return out;
  };

  test("a Verdict is stored only from a run that measured the whole skill", () => {
    expect(verdicts({ skills: [skill()] })).toEqual(["confirmed"]);
    // Chosen cases, runs or models are not what the Baseline measured.
    expect(verdicts({ narrowed: true, skills: [skill()] })).toEqual([null]);
    expect(verdicts({ partial: true, skills: [skill({ planned: 2 })] })).toEqual([null]);
  });

  test("a folder of Eval results gives its report, and not the traces of its runs as sessions", () => {
    const { db, dir } = setupEvalFolder();
    expect(importFiles(db, [dir])).toMatchObject({ files: 1, evalRuns: 1, invocations: 0 });
    closeStore(db);
  });

  const setupEvalFolder = () => {
    const dir = mkdtempSync(join(tmp, "evals-"));
    writeFileSync(join(dir, "report.json"), JSON.stringify({ startedAt: "2026-12-02T00:00:00Z", skills: [skill()] }));
    mkdirSync(join(dir, "trigger-m", "a"), { recursive: true });
    writeFileSync(join(dir, "trigger-m", "a", "run-1.trace.jsonl"), transcript());
    return { db: openStore(":memory:"), dir };
  };
});

describe("install-hook", () => {
  test("appends one SessionEnd hook, keeps other settings, and does it once", () => {
    const settings = join(mkdtempSync(join(tmp, "cfg-")), "settings.json");
    writeFileSync(settings, JSON.stringify({ model: "x", hooks: { SessionEnd: [{ hooks: [{ type: "command", command: "other" }] }] } }));
    expect(installHook("C:\\repo\\harness\\src\\cli.ts", settings)).toEqual({ result: "installed", before: [] });
    expect(installHook("C:\\repo\\harness\\src\\cli.ts", settings).result).toBe("already installed");
    const s = JSON.parse(readFileSync(settings, "utf8"));
    expect(s.model).toBe("x");
    expect(s.hooks.SessionEnd).toHaveLength(2);
    expect(s.hooks.SessionEnd[1].hooks[0].command).toBe(`bun --cwd=/ "C:/repo/harness/src/cli.ts" ${HOOK_MARK}`);
    expect(s.hooks.SessionStart).toEqual([{ hooks: [START("C:/repo/harness/src/cli.ts")] }]);
  });

  const OWN = (path: string) => ({ type: "command", command: `bun --cwd=/ "${path}" ${HOOK_MARK}`, timeout: 60 });
  const START = (path: string) => ({ type: "command", command: `bun --cwd=/ "${path}" ${HOOK_MARK} --start`, timeout: 10 });
  /** As the Harness wrote it up to 0.13.0. */
  const OLD = (path: string) => ({ type: "command", command: `bun "${path}" ${HOOK_MARK}`, timeout: 60 });
  const file = (sessionEnd: unknown, more: object = {}) => {
    const settings = join(mkdtempSync(join(tmp, "cfg-")), "settings.json");
    writeFileSync(settings, JSON.stringify({ model: "x", hooks: { SessionEnd: sessionEnd, ...more } }));
    return settings;
  };
  const hooksOf = (settings: string) => JSON.parse(readFileSync(settings, "utf8")).hooks;

  test("points an older hook at this checkout, and changes nothing else in it", () => {
    const settings = file([{ matcher: "clear", hooks: [{ type: "command", command: "other" }, { ...OLD("/old/harness/src/cli.ts"), timeout: 90 }] }]);
    expect(installHook("/new/harness/src/cli.ts", settings)).toEqual({ result: "updated", before: ['bun "/old/harness/src/cli.ts" store import --hook'] });
    expect(hooksOf(settings).SessionEnd).toEqual([{ matcher: "clear", hooks: [{ type: "command", command: "other" }, { ...OWN("/new/harness/src/cli.ts"), timeout: 90 }] }]);
    expect(installHook("/new/harness/src/cli.ts", settings).result).toBe("already installed");
  });

  test("gives an older hook of this very checkout the flag that keeps the code of a project out", () => {
    const settings = file([{ hooks: [OLD("/here/harness/src/cli.ts")] }]);
    expect(installHook("/here/harness/src/cli.ts", settings).result).toBe("updated");
    expect(hooksOf(settings).SessionEnd).toEqual([{ hooks: [OWN("/here/harness/src/cli.ts")] }]);
  });

  test("adds the hook for the start of a session where only the one for its end is there", () => {
    const start = { type: "command", command: "start" };
    const settings = file([{ hooks: [OWN("/here/harness/src/cli.ts")] }], { SessionStart: [{ hooks: [start] }] });
    expect(installHook("/here/harness/src/cli.ts", settings).result).toBe("updated");
    expect(hooksOf(settings)).toEqual({ SessionEnd: [{ hooks: [OWN("/here/harness/src/cli.ts")] }], SessionStart: [{ hooks: [start] }, { hooks: [START("/here/harness/src/cli.ts")] }] });
    expect(installHook("/here/harness/src/cli.ts", settings).result).toBe("already installed");
    expect(removeHook(settings).result).toBe("removed");
    expect(hooksOf(settings)).toEqual({ SessionStart: [{ hooks: [start] }] });
  });

  test("leaves a command alone that a person wrote around the hook", () => {
    const custom = `sleep 1 && bun "/old/harness/src/cli.ts" ${HOOK_MARK}`;
    const settings = file([{ hooks: [{ type: "command", command: custom }] }]);
    const before = readFileSync(settings, "utf8");
    expect(installHook("/new/harness/src/cli.ts", settings)).toEqual({ result: "custom", before: [custom] });
    expect(removeHook(settings)).toEqual({ result: "custom", before: [custom] });
    expect(readFileSync(settings, "utf8")).toBe(before);
  });

  test("remove-hook takes out only the Harness's hook, and the lists that it empties", () => {
    const start = { type: "command", command: "start" };
    const shared = file([{ hooks: [{ type: "command", command: "other" }, OWN("/a/harness/src/cli.ts")] }, { hooks: [OLD("C:/b/harness/src/cli.ts")] }]);
    expect(removeHook(shared).result).toBe("removed");
    expect(hooksOf(shared)).toEqual({ SessionEnd: [{ hooks: [{ type: "command", command: "other" }] }] });
    const alone = file([{ hooks: [OWN("/a/harness/src/cli.ts")] }], { SessionStart: [{ hooks: [start] }] });
    expect(removeHook(alone).result).toBe("removed");
    expect(hooksOf(alone)).toEqual({ SessionStart: [{ hooks: [start] }] });
    expect(removeHook(alone)).toEqual({ result: "not installed", before: [] });
  });

  test("remove-hook makes no settings file", () => {
    const settings = join(mkdtempSync(join(tmp, "cfg-")), "settings.json");
    expect(removeHook(settings).result).toBe("not installed");
    expect(existsSync(settings)).toBe(false);
  });

  test("the commands say which path they changed", () => {
    const dir = mkdtempSync(join(tmp, "cfg-"));
    const cli = join(import.meta.dir, "..", "src", "cli.ts");
    writeFileSync(join(dir, "settings.json"), JSON.stringify({ hooks: { SessionEnd: [{ hooks: [OLD("/old/harness/src/cli.ts")] }] } }));
    const run = (name: string) => Bun.spawnSync(["bun", cli, "store", name], { env: { ...process.env, CLAUDE_CONFIG_DIR: dir } }).stdout.toString();
    expect(run("install-hook")).toContain('bun "/old/harness/src/cli.ts" store import --hook');
    expect(run("install-hook")).toContain("already installed");
    expect(run("remove-hook")).toContain("SessionEnd hook removed");
    expect(JSON.parse(readFileSync(join(dir, "settings.json"), "utf8"))).toEqual({});
  }, 20_000);

  test("reads the transcript path from the hook input", () => {
    expect(transcriptFromHookInput('{"transcript_path":"/x/s.jsonl","reason":"other"}')).toBe("/x/s.jsonl");
    expect(transcriptFromHookInput("nope")).toBeUndefined();
  });
});
