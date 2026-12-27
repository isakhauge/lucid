import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { storeRetroCommand } from "../src/commands/store";
import { closeStore, openStore } from "../src/store/db";
import { importFiles } from "../src/store/import";
import { boundaryViolations } from "../src/store/queries";
import { formatRetro, retro } from "../src/store/retro";
import { parseTranscript } from "../src/store/transcript";

const tmp = mkdtempSync(join(tmpdir(), "harness-retro-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const DAY = 86_400_000;
const MIN = 60_000;
const NOW = Date.parse("2026-12-20T12:00:00Z");
const T0 = NOW - 2 * DAY;
const OPUS = "claude-opus-5-6";
const PRICES = { [OPUS]: { input: 4, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2, output: 20 } };

const HUMAN = { origin: { kind: "human" } };
const record = (at: number, type: string, content: unknown, extra: object = {}, message: object = {}) =>
  JSON.stringify({ type, sessionId: "s-1", entrypoint: "cli", uuid: crypto.randomUUID(), timestamp: new Date(T0 + at).toISOString(), message: { role: type, content, ...message }, ...extra });
const person = (at: number, content: unknown, extra: object = {}) => record(at, "user", content, { ...HUMAN, ...extra });
const reply = (at: number, block: object, message: object = {}) =>
  record(at, "assistant", [block], {}, { id: crypto.randomUUID(), model: OPUS, usage: { input_tokens: 100, output_tokens: 10 }, stop_reason: "end_turn", ...message });
const text = { type: "text", text: "ok" };
const use = (at: number, skill: string) => reply(at, { type: "tool_use", id: crypto.randomUUID(), name: "Skill", input: { skill } });
const parse = (...lines: string[]) => parseTranscript(lines.join("\n"));
const ratings = (...lines: string[]) => parse(person(0, "go"), use(1, "lucid:git"), reply(2, text), ...lines).feedback.map((f) => [f.kind, f.invocation]);

describe("a rating", () => {
  test("is a message of only + or - after a skill use", () => {
    expect(ratings(person(3, "+"))).toEqual([["good", 0]]);
    expect(ratings(person(3, [{ type: "text", text: " -\n" }]))).toEqual([["bad", 0]]);
    for (const other of ["+1", "++", "- no", "+ thanks", "–", "good"]) expect(ratings(person(3, other))).toEqual([]);
  });

  test("counts only when a person sent it", () => {
    expect(ratings(person(3, "+", { origin: undefined }))).toEqual([]);
    expect(ratings(person(3, "+", { origin: { kind: "task-notification" } }))).toEqual([]);
    expect(ratings(person(3, "+", { isSidechain: true }))).toEqual([]);
    // An image beside the sign is a request about that image.
    expect(ratings(person(3, [{ type: "text", text: "+" }, { type: "image", source: {} }]))).toEqual([]);
  });

  test("is for the last skill use before it, of any plugin, and needs one", () => {
    expect(parse(person(0, "go"), use(1, "lucid:git"), use(2, "zebra:stripe"), person(3, "+")).feedback).toEqual([{ kind: "good", at: T0 + 3, invocation: 1 }]);
    expect(parse(person(0, "go"), reply(1, text), person(2, "+")).feedback).toEqual([]);
  });

  test("replaces the rating that the same use had", () => {
    expect(ratings(person(3, "+"), reply(4, text), person(5, "-"))).toEqual([["bad", 0]]);
  });

  test("is no request, and its reply is no part of the use", () => {
    const t = parse(person(0, "go"), use(1, "lucid:git"), reply(2, text), person(3, "+"), reply(4, text));
    expect(t.prompts).toHaveLength(1);
    expect(t.invocations[0]).toMatchObject({ inputTokens: 200, endedAt: T0 + 2, endKind: "turn_end" });
    expect(t.outside.inputTokens).toBe(100);
  });
});

/** A Store with one use per entry: its skill, how long it worked, and what followed it. */
function store(uses: { skill: string; min?: number; after?: "+" | "-"; model?: string; at?: number }[]): Database {
  const dir = mkdtempSync(join(tmp, "store-"));
  uses.forEach((u, i) => {
    const s = { sessionId: `s-${i}` };
    const at = (u.at ?? 0) + i * MIN;
    const move = (line: string) => JSON.stringify({ ...JSON.parse(line), ...s });
    writeFileSync(
      join(dir, `s-${i}.jsonl`),
      [person(at, "go"), use(at, u.skill), reply(at + (u.min ?? 1) * MIN, text, { model: u.model ?? OPUS }), ...(u.after ? [person(at + 90 * MIN, u.after)] : [])].map(move).join("\n"),
    );
  });
  const db = openStore(join(dir, "store.sqlite"));
  importFiles(db, [dir]);
  return db;
}
const many = (n: number, u: Parameters<typeof store>[0][number]) => Array.from({ length: n }, () => u);
const read = (db: Database, o: { days?: number; skill?: string } = {}) => retro(db, { days: 30, minUses: 10, prices: PRICES, now: NOW, ...o });
/** Two replies of 100 new input and 10 output tokens each. */
const USE_USD = (2 * (100 * 4 + 10 * 20)) / 1e6;

describe("store retro", () => {
  test("counts uses, cost, time and ratings, for Lucid's own skills only", () => {
    const db = store([...many(9, { skill: "lucid:git", min: 2 }), { skill: "lucid:git", min: 30, after: "+" }, { skill: "zebra:stripe", after: "-" }]);
    const r = read(db);
    expect(r).toMatchObject({ uses: 10, sessions: 10, good: 1, bad: 0, unpriced: 0, old: 0, models: { [OPUS]: 10 } });
    expect(r.estimatedUsd).toBeCloseTo(10 * USE_USD, 9);
    expect(r.workMs).toBe((9 * 2 + 30) * MIN);
    expect(r.skills).toHaveLength(1);
    expect(r.skills[0]).toMatchObject({ skill: "lucid:git", uses: 10, medianWorkMs: 2 * MIN, good: 1, bad: 0 });
    for (const shown of [formatRetro(r), JSON.stringify(r)]) expect(shown).not.toContain("zebra");
    expect(boundaryViolations(db, r)).toEqual([]);
    closeStore(db);
  });

  test("puts skills in order of cost only with ten uses or more; the others stand by name, with a word that they are too few", () => {
    const db = store([...many(10, { skill: "lucid:ask" }), ...many(11, { skill: "lucid:git" }), { skill: "lucid:tracking" }, ...many(3, { skill: "lucid:building", after: "-" })]);
    const r = read(db);
    expect(r.skills.map((s) => s.skill)).toEqual(["lucid:git", "lucid:ask"]);
    expect(r.tooFew.map((s) => s.skill)).toEqual(["lucid:building", "lucid:tracking"]);
    // One slow use says nothing about a skill with few, so no median is given.
    expect(r.tooFew[0]).not.toHaveProperty("medianWorkMs");
    const out = formatRetro(r);
    expect(out).toContain("HIGHEST COST, of the skills with 10 uses or more");
    expect(out).toContain("TOO FEW TO JUDGE");
    expect(out).toContain("2 of 4 skills have fewer than 10 uses");
    expect(out).toMatch(/building +3 .*0 \/ 3/);
    expect(out).toContain("No skill has 10 ratings");
    expect(out).not.toContain("%");
    closeStore(db);
  });

  test("calls each estimate an estimate, and counts the uses whose cost it does not know", () => {
    const db = store([{ skill: "lucid:git" }, { skill: "lucid:git", model: "claude-zebra-9" }]);
    const r = read(db);
    expect(r.unpriced).toBe(1);
    expect(r.estimatedUsd).toBeCloseTo(USE_USD, 9);
    expect(formatRetro(r)).toMatch(/Cost +about \$0\.00, an estimate/);
    expect(formatRetro(r)).toContain("1 use is not in it");
    closeStore(db);
  });

  test("adds the helper agents of a use to its cost", () => {
    const dir = mkdtempSync(join(tmp, "helper-"));
    mkdirSync(join(dir, "s-1", "subagents"), { recursive: true });
    writeFileSync(join(dir, "s-1.jsonl"), [
      person(0, "go"), use(1, "lucid:inquiry"),
      reply(2, { type: "tool_use", id: "a", name: "Agent", input: {} }),
      record(3, "user", [{ type: "tool_result", tool_use_id: "a", content: "ok" }], { toolUseResult: { agentId: "ab12" } }),
    ].join("\n"));
    writeFileSync(join(dir, "s-1", "subagents", "agent-ab12.jsonl"), JSON.stringify({ ...JSON.parse(reply(2, text)), isSidechain: true, agentId: "ab12" }));
    const db = openStore(join(dir, "store.sqlite"));
    importFiles(db, [dir]);
    const r = read(db);
    expect(r.helperUsd).toBeCloseTo(USE_USD / 2, 9);
    expect(r.estimatedUsd).toBeCloseTo(1.5 * USE_USD, 9);
    expect(r.tooFew[0]!.estimatedUsd).toBeCloseTo(1.5 * USE_USD, 9);
    closeStore(db);
  });

  test("keeps to the period and to one skill", () => {
    const db = store([{ skill: "lucid:git" }, { skill: "lucid:git", at: -20 * DAY }, { skill: "lucid:ask" }]);
    expect(read(db).uses).toBe(3);
    expect(read(db, { days: 7 }).uses).toBe(2);
    expect(read(db, { skill: "lucid:git" })).toMatchObject({ uses: 2, tooFew: [{ skill: "lucid:git" }] });
    closeStore(db);
  });

  test("leaves the numbers of rows from before the correction out, and says how to correct them", () => {
    const db = store([{ skill: "lucid:git" }, { skill: "lucid:git" }]);
    // What an older checkout's import leaves behind.
    db.run("UPDATE skill_invocations SET model = NULL, wait_user_ms = NULL, wait_background_ms = NULL WHERE session_id = 's-0'");
    db.run("UPDATE transcript_ingest_state SET read_hash = NULL WHERE source = (SELECT source FROM skill_invocations WHERE session_id = 's-0')");
    const r = read(db);
    expect(r).toMatchObject({ uses: 2, old: 1, unpriced: 1, workMs: MIN });
    expect(formatRetro(r)).toContain("bun run harness store repair");
    closeStore(db);
  });

  test("shows the judged missed starts by name, with the count that no model judged", () => {
    const db = store([{ skill: "lucid:git" }]);
    const add = db.query("INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, judge_verdict, prompt_at) VALUES ('s-0', ?, ?, ?, ?)");
    for (const [i, [skill, verdict]] of [["lucid:planning", "plausible_miss"], ["lucid:git", "plausible_miss"], ["lucid:planning", "plausible_miss"], ["lucid:git", "unjudged"], ["lucid:git", "excluded"], ["zebra:stripe", "plausible_miss"]].entries()) add.run(`f${i}`, skill!, verdict!, T0);
    const r = read(db);
    expect(r.missed).toEqual([{ skill: "lucid:git", misses: 1 }, { skill: "lucid:planning", misses: 2 }]);
    expect(r.unjudgedMisses).toBe(1);
    expect(formatRetro(r)).toContain("git 1, planning 2. Not judged yet: 1.");
    closeStore(db);
  });

  test("says that there is nothing to show, and stops at an argument that it does not know", async () => {
    const db = store([]);
    expect(formatRetro(read(db))).toContain("No use of a Lucid skill");
    closeStore(db);
    for (const args of [["--dayz", "3"], ["--days"], ["--days", "0"], ["--days", "x"], ["--skill"], ["--skill", "zebra:stripe"], ["git"]]) expect((await storeRetroCommand.run(args)).ok).toBe(false);
  });
});

test("a rating reaches the Store once, also when the session grows after it", () => {
  const dir = mkdtempSync(join(tmp, "grow-"));
  const file = join(dir, "s-1.jsonl");
  writeFileSync(file, [person(0, "go"), use(1, "lucid:git"), reply(2, text), person(3, "+")].join("\n"));
  const db = openStore(join(dir, "store.sqlite"));
  importFiles(db, [file]);
  appendFileSync(file, `\n${reply(4, text)}`);
  importFiles(db, [file]);
  expect(db.query("SELECT f.kind, i.skill_name AS skill FROM feedback_events f JOIN skill_invocations i USING (invocation_id)").all()).toEqual([{ kind: "good", skill: "lucid:git" }]);
  closeStore(db);
});
