import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { loadConfig, validateConfig } from "../src/core/config";
import { checkPrices, costUsd, formatPrices } from "../src/store/cost";
import { closeStore, openStore } from "../src/store/db";
import { importFiles, purge, refreshHeld } from "../src/store/import";
import { type QueryConfig, runQuery } from "../src/store/queries";
import { formatRepair, repairStore } from "../src/store/repair";
import { parseTranscript } from "../src/store/transcript";
import { homeEnv } from "./fixtures/home";

const tmp = mkdtempSync(join(tmpdir(), "harness-usage-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const T0 = Date.parse("2026-12-01T10:00:00Z");
const MIN = 60_000;
const OPUS = "claude-opus-5-6";
const PRICES = { [OPUS]: { input: 4, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2, output: 20 } };
const CACHE = "/home/zebra/.claude/plugins/cache/lucid/lucid/0.9.1/skills";

const record = (at: number, type: string, content: unknown, extra: object = {}, message: object = {}) =>
  JSON.stringify({ type, sessionId: "s-1", entrypoint: "cli", uuid: crypto.randomUUID(), timestamp: new Date(T0 + at).toISOString(), message: { role: type, content, ...message }, ...extra });
const user = (at: number, content: unknown, extra: object = {}) => record(at, "user", content, extra);
/** 100 new input tokens, 200 and 300 written to the 5-minute and 1-hour cache, 1,000 read from it, and 50 output tokens. */
const USAGE = { input_tokens: 100, cache_creation_input_tokens: 500, cache_creation: { ephemeral_5m_input_tokens: 200, ephemeral_1h_input_tokens: 300 }, cache_read_input_tokens: 1000, output_tokens: 50 };
const ONCE = { inputTokens: 1600, cacheWrite5mTokens: 200, cacheWrite1hTokens: 300, cacheReadTokens: 1000, outputTokens: 50 };
const ONCE_USD = (100 * 4 + 200 * 5 + 300 * 8 + 1000 * 0.2 + 50 * 20) / 1e6;
/** One record of a reply. Claude Code writes a record per block, and each one repeats the usage of the whole reply. */
const reply = (at: number, id: string, block: object, extra: object = {}, message: object = {}) => record(at, "assistant", [block], extra, { id, model: OPUS, usage: USAGE, stop_reason: "tool_use", ...message });
const text = { type: "text", text: "ok" };
const call = (id: string, name: string, input: object = {}) => ({ type: "tool_use", id, name, input });
const result = (id: string) => [{ type: "tool_result", tool_use_id: id, content: "ok" }];
const body = (at: number, dir: string) => user(at, [{ type: "text", text: `Base directory for this skill: ${dir}\n\nThe zebra body.` }], { isMeta: true });
const parse = (...lines: string[]) => parseTranscript(lines.join("\n"));

describe("the tokens of a reply", () => {
  test("count once, however many records the reply has, and belong to the skill that it starts", () => {
    const t = parse(
      user(0, "go"),
      reply(1, "m0", text),
      reply(2, "m1", { type: "thinking", thinking: "" }),
      reply(3, "m1", text),
      reply(4, "m1", call("t1", "Skill", { skill: "lucid:git" })),
      user(5, result("t1")),
      reply(6, "m2", text),
      reply(7, "m2", call("t2", "Bash", { command: "ls" })),
      user(8, result("t2")),
    );
    expect(t.totals).toMatchObject({ inputTokens: 4800, cacheReadTokens: 3000, outputTokens: 150 });
    expect(t.invocations[0]).toMatchObject({ model: OPUS, inputTokens: 3200, cacheWrite5mTokens: 400, cacheWrite1hTokens: 600, cacheReadTokens: 2000, outputTokens: 100 });
    expect(t.outside).toMatchObject({ model: OPUS, ...ONCE });
  });

  test("the last record of a reply holds its final count, and records without an id count one by one", () => {
    const early = { usage: { ...USAGE, output_tokens: 1 } };
    expect(parse(reply(1, "m1", text, {}, early), reply(2, "m1", text)).totals.outputTokens).toBe(50);
    expect(parse(reply(1, "m1", text, {}, { id: undefined }), reply(2, "m1", text, {}, { id: undefined })).totals.outputTokens).toBe(100);
  });

  test("a use that ran on two models names none, because one price would be wrong for it", () => {
    const start = [user(0, "go"), reply(1, "m1", call("t1", "Skill", { skill: "lucid:git" })), user(2, result("t1"))];
    expect(parse(...start, reply(3, "m2", text, {}, { model: "claude-sonnet-5-6" })).invocations[0]!.model).toBeUndefined();
    // A message that Claude Code wrote itself is no model.
    expect(parse(...start, reply(3, "m2", text, {}, { model: "<synthetic>", usage: {} })).invocations[0]!.model).toBe(OPUS);
  });
});

describe("the plugin version of a use", () => {
  const started = (dir: string) => parse(user(0, "go"), reply(1, "m1", call("t1", "Skill", { skill: "lucid:git" })), user(2, result("t1")), body(3, dir)).invocations[0]!.pluginVersion;

  test("comes from the folder that the skill was loaded from", () => {
    expect(started(`${CACHE}/git`)).toBe("0.9.1");
    expect(started("C:\\Users\\zebra crossing\\plugins\\cache\\lucid\\lucid\\0.10.0\\skills\\git")).toBe("0.10.0");
    expect(started("/home/zebra/lucid/plugins/lucid/skills/git")).toBe("unversioned");
  });

  test("a typed skill has one too, and two skills in one reply each get their own", () => {
    const typed = parse(user(0, "<command-name>/lucid:git</command-name>"), body(1, `${CACHE}/git`), reply(2, "m1", text, { attributionSkill: "lucid:git" }));
    expect(typed.invocations[0]!.pluginVersion).toBe("0.9.1");
    const two = parse(
      user(0, "go"),
      reply(1, "m1", call("t1", "Skill", { skill: "lucid:git" })),
      reply(2, "m1", call("t2", "Skill", { skill: "lucid:tracking" })),
      user(3, result("t1")),
      body(4, `${CACHE}/git`),
      user(5, result("t2")),
      body(6, "/home/zebra/lucid/skills/tracking"),
    );
    expect(two.invocations.map((i) => i.pluginVersion)).toEqual(["0.9.1", "unversioned"]);
  });
});

describe("the waiting time of a use", () => {
  const waits = (...lines: string[]) => {
    const i = parse(user(0, "go"), reply(MIN, "m1", call("t1", "Skill", { skill: "lucid:git" })), user(MIN, result("t1")), ...lines).invocations[0]!;
    return { total: (i.endedAt - i.startedAt) / MIN, user: i.waitUserMs / MIN, background: i.waitBackgroundMs / MIN };
  };

  test("a question and a permission prompt wait for the user", () => {
    expect(waits(reply(2 * MIN, "m2", call("q", "AskUserQuestion")), user(12 * MIN, result("q")))).toEqual({ total: 11, user: 10, background: 0 });
    expect(waits(reply(2 * MIN, "m2", call("w", "Write")), user(5 * MIN, result("w"), { permissionDecision: { decision: "accept", source: "user_temporary" } }))).toEqual({ total: 4, user: 3, background: 0 });
    expect(waits(reply(2 * MIN, "m2", call("w", "Write")), user(5 * MIN, result("w"), { permissionDecision: { decision: "accept", source: "config" } }))).toEqual({ total: 4, user: 0, background: 0 });
  });

  test("a command that watches the checks, and a helper agent, are waited for in the background", () => {
    expect(waits(reply(2 * MIN, "m2", call("b", "Bash", { command: "gh pr checks 7 --watch" })), user(9 * MIN, result("b"))).background).toBe(7);
    expect(waits(reply(2 * MIN, "m2", call("b", "Bash", { command: "bun test --watch=false" })), user(9 * MIN, result("b"))).background).toBe(0);
    // Two helpers at once are waited for once.
    expect(waits(reply(2 * MIN, "m2", call("a", "Agent")), reply(2 * MIN, "m2", call("b", "Agent")), user(6 * MIN, result("a")), user(8 * MIN, result("b")))).toEqual({ total: 7, user: 0, background: 6 });
  });

  test("after its turn, the session waits until a background job reports; the user's own pause is no part of the use", () => {
    const done = reply(2 * MIN, "m2", text, {}, { stop_reason: "end_turn" });
    const report = user(32 * MIN, "<task-notification>done</task-notification>", { origin: { kind: "task-notification" } });
    expect(waits(done, report, reply(33 * MIN, "m3", text))).toEqual({ total: 32, user: 0, background: 30 });
    // Claude was still at work when the job reported.
    expect(waits(reply(2 * MIN, "m2", call("b", "Bash", { command: "ls" })), report, user(33 * MIN, result("b"))).background).toBe(0);
    expect(waits(done, user(90 * MIN, "next request"))).toEqual({ total: 1, user: 0, background: 0 });
  });
});

/** A session whose skill starts a helper agent, and that helper's own transcript with a skill use in it. */
function session(costState?: object) {
  const dir = mkdtempSync(join(tmp, "session-"));
  const main = join(dir, "s-1.jsonl");
  const helper = join(dir, "s-1", "subagents", "agent-ab12.jsonl");
  mkdirSync(join(dir, "s-1", "subagents"), { recursive: true });
  writeFileSync(main, [
    user(0, "go"),
    reply(1, "m1", call("t1", "Skill", { skill: "lucid:inquiry" })),
    user(2, result("t1")),
    body(3, `${CACHE}/inquiry`),
    reply(4, "m2", call("t2", "Agent")),
    user(5, result("t2"), { toolUseResult: { status: "completed", agentId: "ab12" } }),
    ...(costState ? [JSON.stringify(costState)] : []),
  ].join("\n"));
  const side = { isSidechain: true, agentId: "ab12" };
  writeFileSync(helper, [user(4, "go", side), reply(4, "h1", text, side), reply(4, "h2", call("u1", "Skill", { skill: "lucid:language" }), side), user(5, result("u1"), side)].join("\n"));
  return { dir, main, helper, path: join(dir, "store.sqlite") };
}
const COST_STATE = {
  type: "cost-state", totalCostUSD: 1,
  modelUsage: { [OPUS]: { inputTokens: 100, cacheCreationInputTokens: 500, cacheCreationEphemeral1hInputTokens: 300, cacheReadInputTokens: 1000, outputTokens: 50, webSearchRequests: 0, costUSD: ONCE_USD } },
};
const rows = (db: Database, sql: string) => db.query(sql).all() as Record<string, unknown>[];

describe("the Store", () => {
  test("holds the model, version, token kinds and waits of a use, and what its helper used beside its own skills", () => {
    const { dir, path } = session(COST_STATE);
    const db = openStore(path);
    importFiles(db, [dir]);
    expect(rows(db, "SELECT skill_name AS skill, model, plugin_version AS v, input_tokens AS i, cache_write_5m_tokens AS w5, cache_write_1h_tokens AS w1, cache_read_tokens AS r, output_tokens AS o, wait_background_ms AS wait FROM skill_invocations ORDER BY is_subagent")).toEqual([
      { skill: "lucid:inquiry", model: OPUS, v: "0.9.1", i: 3200, w5: 400, w1: 600, r: 2000, o: 100, wait: 1 },
      { skill: "lucid:language", model: OPUS, v: null, i: 1600, w5: 200, w1: 300, r: 1000, o: 50, wait: 0 },
    ]);
    expect(rows(db, "SELECT agent_id, model, input_tokens AS i, output_tokens AS o FROM helper_usage")).toEqual([{ agent_id: "ab12", model: OPUS, i: 1600, o: 50 }]);
    expect(rows(db, "SELECT model, input_tokens AS i, cache_write_5m_tokens AS w5, cost_usd FROM session_model_costs")).toEqual([{ model: OPUS, i: 1600, w5: 200, cost_usd: ONCE_USD }]);
    closeStore(db);
    expect(readFileSync(path).toString("latin1")).not.toContain("zebra");
  });

  test("purge takes the new rows too", () => {
    const { dir, path } = session(COST_STATE);
    const db = openStore(path);
    importFiles(db, [dir]);
    purge(db, new Date("2027-01-01T00:00:00Z"));
    for (const t of ["helper_usage", "session_model_costs"]) expect(rows(db, `SELECT * FROM ${t}`), t).toEqual([]);
    closeStore(db);
  });

  test("a cost that Claude Code wrote after the hook had read the file is read later", () => {
    const { main, path } = session();
    const db = openStore(path);
    importFiles(db, [main]);
    const cost = () => rows(db, "SELECT total_cost_usd AS usd FROM sessions")[0]!.usd;
    expect(cost()).toBeNull();
    appendFileSync(main, `\n${JSON.stringify(COST_STATE)}`);
    expect(refreshHeld(db, [main])).toBe(1);
    expect(cost()).toBe(1);
    expect(refreshHeld(db, [main])).toBe(0);
    closeStore(db);
  });

  test("a later pass reads what an older checkout imported again, but leaves the rows from before the migration to a repair", () => {
    const { main, path } = session();
    const db = openStore(path);
    importFiles(db, [main]);
    // The importer of 0.13.0 knows no `read_hash`: it writes its own rows, and changes `content_hash` alone.
    db.run("UPDATE transcript_ingest_state SET content_hash = 'older', read_hash = NULL");
    db.run("UPDATE skill_invocations SET model = NULL");
    db.run("UPDATE transcript_ingest_state SET content_hash = ?", [new Bun.CryptoHasher("sha256").update(readFileSync(main, "utf8")).digest("hex")]);
    expect(refreshHeld(db, [main])).toBe(1);
    expect(rows(db, "SELECT model FROM skill_invocations")).toEqual([{ model: OPUS }]);
    db.run("DELETE FROM transcript_ingest_state");
    expect(refreshHeld(db, [main])).toBe(0);
    closeStore(db);
  });
});

describe("headless sessions", () => {
  test("an import of everything leaves them out; a path that a person names does not", () => {
    const home = mkdtempSync(join(tmp, "home-"));
    const root = join(home, "transcripts", "proj");
    mkdirSync(root, { recursive: true });
    const line = (id: string, entrypoint: string) => reply(1, "m1", call("t1", "Skill", { skill: "lucid:git" }), { sessionId: id, entrypoint });
    writeFileSync(join(root, "person.jsonl"), line("person", "cli"));
    writeFileSync(join(root, "test.jsonl"), line("test", "sdk-cli"));
    const env = { ...homeEnv(home), LUCID_HARNESS_TRANSCRIPTS: join(home, "transcripts") };
    const run = (...args: string[]) => Bun.spawnSync(["bun", join(import.meta.dir, "..", "src", "cli.ts"), "store", "import", ...args], { env }).stdout.toString();
    expect(run()).toContain("2 file(s): 1 imported, 0 unchanged, 1 headless left out");
    expect(run(join(root, "test.jsonl"))).toContain("1 imported");
    // The Store holds it now, so it is kept up to date.
    expect(run()).toContain("2 unchanged");
  }, 20_000);
});

describe("prices", () => {
  test("give the cost of a use, and none for a model without a price", () => {
    expect(costUsd(PRICES, OPUS, ONCE)).toBeCloseTo(ONCE_USD, 10);
    expect(costUsd(PRICES, "claude-new-9", ONCE)).toBeUndefined();
    expect(costUsd(PRICES, null, ONCE)).toBeUndefined();
    // A use that ended before any reply of its own.
    expect(costUsd(PRICES, null, { ...ONCE, inputTokens: 0, outputTokens: 0 })).toBe(0);
  });

  test("are checked against what Claude Code says that a session cost", () => {
    const { main, path } = session({ ...COST_STATE, modelUsage: { ...COST_STATE.modelUsage, "claude-new-9": { inputTokens: 1, outputTokens: 1, costUSD: 1 } } });
    const db = openStore(path);
    importFiles(db, [main]);
    const right = checkPrices(db, PRICES);
    expect(right).toEqual([{ model: "claude-new-9", records: 1 }, { model: OPUS, records: 1, agree: 1, claudeUsd: ONCE_USD, configUsd: expect.closeTo(ONCE_USD, 10) }]);
    expect(formatPrices(right)).toBe("Prices: 1 of 1 cost record(s) agree with Claude Code. No price in harness/config.json for claude-new-9.");
    const wrong = formatPrices(checkPrices(db, { [OPUS]: { ...PRICES[OPUS]!, output: 90 } }));
    expect(wrong).toContain(`Correct the price of ${OPUS} in harness/config.json`);
    closeStore(db);
  });

  test("the config names each price, and refuses a missing or wrong one", () => {
    const config = loadConfig();
    for (const m of [OPUS, "claude-sonnet-5-6"]) expect(config.pricesUsdPerMillion[m]).toBeDefined();
    expect(validateConfig({ ...config, pricesUsdPerMillion: { x: { input: 1 } } })).toContain("pricesUsdPerMillion.x: input, cacheWrite5m, cacheWrite1h, cacheRead and output, as numbers of 0 or more, required");
    expect(validateConfig({ ...config, pricesUsdPerMillion: undefined })).toContain("pricesUsdPerMillion: object required");
  });
});

describe("store repair", () => {
  test("shows the tokens and the cost before and after, and what it could not read again", () => {
    const { dir, main, helper, path } = session(COST_STATE);
    const db = openStore(path);
    importFiles(db, [dir]);
    // As the Store was before this data: counted per record, with no model, and one session whose transcript is gone.
    db.run("UPDATE skill_invocations SET model = NULL, input_tokens = input_tokens * 2, output_tokens = output_tokens * 3");
    db.run("UPDATE sessions SET total_cost_usd = NULL");
    db.run("INSERT INTO sessions (session_id, source, started_at) VALUES ('lost', 'lost', 1)");
    db.run("DELETE FROM transcript_ingest_state");
    closeStore(db);
    const r = repairStore(path, false, { pluginRoot: dir, detect: () => ({ closed: [] }), files: [main, helper], prices: PRICES });
    expect(r).toMatchObject({ transcripts: { reread: 2, gone: 1, failed: 0 }, sessionsLost: 1 });
    expect(r.usage.before).toMatchObject({ uses: 2, inputTokens: 9600, outputTokens: 450, priced: 0, sessionsWithCost: 0 });
    expect(r.usage.after).toMatchObject({ uses: 2, inputTokens: 4800, outputTokens: 150, priced: 2, sessionsWithCost: 1, sessionUsd: 1 });
    expect(r.usage.after.usd).toBeCloseTo(3 * ONCE_USD, 10);
    expect(formatRepair(r)).toContain("Tokens of 2 use(s): 10,050 before, 4,950 after.");
  });
});

describe("weak-skills", () => {
  test("a skill that waits is not a slow one", () => {
    const db = openStore(":memory:");
    const inv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, started_at, ended_at, end_kind, outcome, duration_ms, wait_user_ms, wait_background_ms)
       VALUES (?, 'src', 0, ?, 'claude', 'skill_tool_use', ?, ?, 'turn_end', 'success', ?, ?, ?)`,
    );
    const ten = (skill: string, work: number, asked: number, checks: number) => {
      for (let i = 0; i < 10; i++) inv.run(`s${i}`, skill, T0 - i, T0, work + asked + checks, asked, checks);
    };
    ten("lucid:a", MIN, 0, 0);
    ten("lucid:b", MIN, 0, 0);
    ten("lucid:waits", MIN, 30 * MIN, 5 * MIN);
    ten("lucid:slow", 9 * MIN, 0, 0);
    const weak = runQuery(db, "weak-skills", loadConfig().improvement as unknown as QueryConfig, T0 + 1) as { skill: string; flags: string[] }[];
    expect(weak.map((w) => [w.skill, w.flags])).toEqual([["lucid:slow", ["duration"]]]);
    db.close();
  });
});
