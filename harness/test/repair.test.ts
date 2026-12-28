import { Database } from "bun:sqlite";
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { detectFindings, queueFindings } from "../src/improve/findings";
import { loadConfig } from "../src/core/config";
import { closeStore, openStore } from "../src/store/db";
import { simhash } from "../src/store/fingerprint";
import { importFiles } from "../src/store/import";
import type { QueryConfig } from "../src/store/queries";
import { formatRepair, repairStore } from "../src/store/repair";
import { homeEnv } from "./fixtures/home";

const tmp = mkdtempSync(join(tmpdir(), "harness-repair-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const NOW = Date.now();
const HOUR = 3_600_000;
const cfg = loadConfig().improvement as unknown as QueryConfig;
const cli = join(import.meta.dir, "..", "src", "cli.ts");

const record = (session: string, at: number, type: string, content: unknown, extra: object = {}) =>
  JSON.stringify({ type, sessionId: session, uuid: crypto.randomUUID(), timestamp: new Date(at).toISOString(), message: { role: type, content }, ...extra });
const skillCall = (session: string, at: number, id: string, skill: string) => [
  record(session, at, "assistant", [{ type: "tool_use", id, name: "Skill", input: { skill } }]),
  record(session, at + 1, "user", [{ type: "tool_result", tool_use_id: id, content: "ok" }]),
];
const requests = (what: string) => [1, 2, 3].map((i) => `${what}, request ${"x".repeat(i)}`);
const WANTED = requests("stage the changes and record a commit");
const MACHINE = requests("question the weak plan and settle a decision");

/**
 * A Store from before the parent links and from an audit that read every prompt. It holds ten sessions in which one
 * skill starts another, three real misses of `git`, three misses of `planning` on prompts that no person wrote, and a
 * queue with a Finding for each. One more transcript was never imported.
 */
function oldStore() {
  const root = mkdtempSync(join(tmp, "old-"));
  const pluginRoot = join(root, "plugin");
  const skill = (name: string, description: string) => {
    mkdirSync(join(pluginRoot, "skills", name), { recursive: true });
    writeFileSync(join(pluginRoot, "skills", name, "SKILL.md"), `---\nname: ${name}\ndescription: ${description}\n---\nBody.\n`);
  };
  skill("git", "Records changes. Use when the user wants to stage changes or record a commit.");
  skill("planning", "Settles decisions. Use when a weak plan needs a question or a decision.");
  skill("building", "Builds code. Use when code is missing.");
  skill("inquiry", "Finds answers. Use when an answer is missing.");

  const transcripts = join(root, "transcripts");
  mkdirSync(transcripts);
  const held = Array.from({ length: 10 }, (_, i) => {
    const s = `s${i}`;
    const at = NOW - (i + 1) * HOUR;
    const file = join(transcripts, `${s}.jsonl`);
    writeFileSync(file, [record(s, at, "user", "go"), ...skillCall(s, at + 10, "t1", "lucid:building"), ...skillCall(s, at + 20, "t2", "lucid:inquiry")].join("\n"));
    return file;
  });
  const prompts = join(transcripts, "prompts.jsonl");
  const at = NOW - 20 * HOUR;
  writeFileSync(prompts, [
    JSON.stringify({ type: "attachment", attachment: { type: "skill_listing", names: ["lucid:git", "lucid:planning"], isInitial: true } }),
    ...[...WANTED.map((t) => [t, { origin: { kind: "human" } }] as const), ...MACHINE.map((t) => [t, { entrypoint: "sdk-cli" }] as const)].flatMap(([text, who], i) => [
      record("p", at + i * 100, "user", text, who),
      record("p", at + i * 100 + 1, "assistant", [{ type: "text", text: "ok" }]),
    ]),
  ].join("\n"));
  const never = join(transcripts, "never.jsonl");
  writeFileSync(never, skillCall("never", at, "t", "lucid:git").join("\n"));

  const path = join(root, "store.sqlite");
  const db = openStore(path);
  importFiles(db, [...held, prompts]);
  db.run("UPDATE skill_invocations SET parent_invocation_id = NULL");
  db.run("DELETE FROM transcript_ingest_state");
  const miss = db.query("INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, judge_verdict, prompt_at) VALUES ('p', ?, ?, 'plausible_miss', ?)");
  for (const t of WANTED) miss.run(simhash(t), "lucid:git", at);
  for (const t of MACHINE) miss.run(simhash(t), "lucid:planning", at);
  const detect = (d: typeof db) => queueFindings(d, detectFindings(d, { config: cfg }), () => "hash", 0.5);
  detect(db);
  closeStore(db);
  return { root, path, opts: { pluginRoot, detect, files: [...held, prompts, never], prices: loadConfig().pricesUsdPerMillion } };
}

const queue = (path: string) => {
  const db = openStore(path);
  const rows = db.query("SELECT kind || ' ' || skill AS f, status FROM proposals ORDER BY f").all() as { f: string; status: string }[];
  const verdicts = db.query("SELECT candidate_skill AS s, judge_verdict AS v, COUNT(*) AS n FROM missed_trigger_candidates GROUP BY 1, 2 ORDER BY 1").all();
  const sessions = (db.query("SELECT COUNT(DISTINCT session_id) AS n FROM skill_invocations").get() as { n: number }).n;
  closeStore(db);
  return { rows, verdicts, sessions };
};

describe("store repair", () => {
  const closed = ["merge building+inquiry", "missed-trigger planning"];

  test("a preview shows the changes and leaves the Store as it is", () => {
    const { root, path, opts } = oldStore();
    const before = readFileSync(path);
    const state = queue(path);
    expect(state.rows.map((r) => r.f)).toEqual(["merge building+inquiry", "missed-trigger git", "missed-trigger planning"]);
    const r = repairStore(path, false, opts);
    expect(r).toMatchObject({ applied: false, transcripts: { reread: 11, gone: 0, failed: 0 }, links: { before: 0, after: 10 }, excluded: [{ skill: "lucid:planning", misses: 3 }], added: [] });
    expect(r.closed.map((c) => `${c.kind} ${c.skill}`).sort()).toEqual(closed);
    expect(r.queued).toEqual([{ skill: "git", kind: "missed-trigger" }]);
    expect(formatRepair(r)).toContain("store repair --apply");
    expect(readFileSync(path).equals(before)).toBe(true);
    expect(queue(path)).toEqual(state);
    expect(readdirSync(root).filter((f) => f === "backups" || f.startsWith("store-before-repair"))).toEqual([]);
  });

  test("a preview waits while another session holds the Store, then says so in plain words and changes nothing", () => {
    const { path, opts } = oldStore();
    // As SQLite does while the last process closes the Store: nobody else may even read.
    const holder = new Database(path);
    holder.run("PRAGMA locking_mode = EXCLUSIVE");
    holder.run("BEGIN EXCLUSIVE");
    const before = readFileSync(path);
    const began = performance.now();
    expect(() => repairStore(path, false, opts)).toThrow("Another session is writing to the Store, so it could not be read. Nothing was changed. Run this again in a moment.");
    // It ends only after the whole wait, however slow the computer is.
    expect(performance.now() - began).toBeGreaterThan(4500);
    expect(readFileSync(path).equals(before)).toBe(true);
    holder.run("ROLLBACK");
    holder.close();
    expect(repairStore(path, false, opts)).toMatchObject({ applied: false });
  }, 30_000);

  test("--apply changes the Store as the preview said, keeps a copy in backups/, and leaves nothing for a second run", () => {
    const { root, path, opts } = oldStore();
    // A copy from an older Harness, which lies beside the Store.
    const old = "store-before-repair-2026-01-01T00-00-00-000Z.sqlite";
    writeFileSync(join(root, old), "old copy");
    const state = queue(path);
    const preview = repairStore(path, false, opts);
    const { applied, backup, ...rest } = repairStore(path, true, opts);
    expect({ applied: false, ...rest }).toEqual(preview);
    expect(applied).toBe(true);
    const after = queue(path);
    expect(after.rows).toEqual([{ f: "merge building+inquiry", status: "closed" }, { f: "missed-trigger git", status: "queued" }, { f: "missed-trigger planning", status: "closed" }]);
    // The misses stay as rows, and the session that the Store never held stays out.
    expect(after.verdicts).toEqual([{ s: "lucid:git", v: "plausible_miss", n: 3 }, { s: "lucid:planning", v: "excluded", n: 3 }]);
    expect(after.sessions).toBe(10);
    expect(queue(backup!)).toEqual(state);
    expect(dirname(backup!)).toBe(join(root, "backups"));
    expect(basename(backup!)).toMatch(/^store-before-repair-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.sqlite$/);
    expect(readdirSync(root).filter((f) => f.startsWith("store-before-"))).toEqual([old]);
    expect(readFileSync(join(root, old), "utf8")).toBe("old copy");
    expect(repairStore(path, true, opts)).toMatchObject({ transcripts: { reread: 0 }, excluded: [], closed: [], added: [] });
  }, 30_000); // Three repairs on disk. They take 0.3 seconds, but took 5.8 on a slow Windows runner, more than the 5 that Bun allows.

  test("an error on the way leaves the Store as it was", () => {
    const { path, opts } = oldStore();
    const state = queue(path);
    const detect = () => {
      throw new Error("made-up error");
    };
    expect(() => repairStore(path, true, { ...opts, detect })).toThrow("made-up error");
    expect(queue(path)).toEqual(state);
  });

  test("without a place for the copy, --apply changes nothing", () => {
    const { root, path, opts } = oldStore();
    const state = queue(path);
    writeFileSync(join(root, "backups"), "a file, not a folder");
    expect(() => repairStore(path, true, opts)).toThrow();
    expect(queue(path)).toEqual(state);
  });

  test("the command makes no Store, and refuses an argument that it does not know", () => {
    const home = mkdtempSync(join(tmp, "home-"));
    const run = (...args: string[]) => Bun.spawnSync(["bun", cli, "store", "repair", ...args], { env: homeEnv(home) });
    expect(run().stdout.toString()).toContain("nothing to repair");
    expect(run("--aply").exitCode).toBe(1);
    expect(existsSync(join(home, ".lucid"))).toBe(false);
  });
});
