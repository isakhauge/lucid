import { Database } from "bun:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { dataFolder, harnessVar, oldHome } from "../core/home";

const STORE_FILE = "store.sqlite";

/** The Store's file, in the Harness's data folder. LUCID_HARNESS_HOME names another folder, for tests. */
export const storePath = () => join(harnessVar("HOME") ?? dataFolder(), STORE_FILE);

/**
 * Each migration moves the Store one `PRAGMA user_version` up. Append new ones; never edit an applied one.
 * Every row that comes from a transcript carries `source`, the hashed transcript path, so a re-import
 * replaces that file's rows and adds none.
 */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  CREATE TABLE sessions (
    session_id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    cwd_hash TEXT,
    git_branch_hash TEXT,
    entrypoint TEXT,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    total_cost_usd REAL,
    total_tool_ms INTEGER,
    total_lines_added INTEGER,
    total_lines_removed INTEGER,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_sessions_source ON sessions(source);

  CREATE TABLE skill_invocations (
    invocation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    source TEXT NOT NULL,
    seq INTEGER NOT NULL,
    skill_name TEXT NOT NULL,
    invoked_by TEXT NOT NULL,          -- user | claude
    anchor_kind TEXT NOT NULL,         -- skill_tool_use | typed_command
    is_subagent INTEGER NOT NULL DEFAULT 0,
    confirmed INTEGER NOT NULL DEFAULT 0, -- attributionSkill named the skill inside the span
    started_at INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    end_kind TEXT NOT NULL,            -- next_anchor | turn_end | session_end
    outcome TEXT NOT NULL,             -- success | error | denied | interrupted
    duration_ms INTEGER NOT NULL,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    tool_call_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    denial_count INTEGER NOT NULL DEFAULT 0,
    correction_count INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_invocations_skill ON skill_invocations(skill_name, started_at);
  CREATE INDEX idx_invocations_source ON skill_invocations(source);

  -- Every tool call, inside a span or not: tool sequences with no skill feed the uncovered-workflow mining.
  CREATE TABLE invocation_tool_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    source TEXT NOT NULL,
    invocation_id INTEGER REFERENCES skill_invocations(invocation_id),
    seq INTEGER NOT NULL,
    tool_name TEXT NOT NULL,
    is_error INTEGER NOT NULL DEFAULT 0,
    denied INTEGER NOT NULL DEFAULT 0,
    at INTEGER NOT NULL
  );
  CREATE INDEX idx_tool_calls_invocation ON invocation_tool_calls(invocation_id);
  CREATE INDEX idx_tool_calls_source ON invocation_tool_calls(source);

  CREATE TABLE feedback_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    source TEXT NOT NULL,
    invocation_id INTEGER REFERENCES skill_invocations(invocation_id),
    kind TEXT NOT NULL,                -- interrupt | denial | correction | retry
    at INTEGER NOT NULL
  );
  CREATE INDEX idx_feedback_source ON feedback_events(source);

  -- A prompt is kept only as its Fingerprint, never as text.
  CREATE TABLE prompt_fingerprints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    source TEXT NOT NULL,
    seq INTEGER NOT NULL,
    fingerprint TEXT NOT NULL,
    at INTEGER NOT NULL
  );
  CREATE INDEX idx_prompts_source ON prompt_fingerprints(source);

  -- Skill descriptions are public, so they are the only free text the Store keeps.
  CREATE TABLE skill_registry (
    skill_name TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    source TEXT NOT NULL,
    registered_at INTEGER NOT NULL
  );
  CREATE VIRTUAL TABLE skill_registry_fts USING fts5(skill_name UNINDEXED, description, content='skill_registry', content_rowid='rowid');
  CREATE TRIGGER skill_registry_ai AFTER INSERT ON skill_registry BEGIN
    INSERT INTO skill_registry_fts(rowid, skill_name, description) VALUES (new.rowid, new.skill_name, new.description);
  END;
  CREATE TRIGGER skill_registry_ad AFTER DELETE ON skill_registry BEGIN
    INSERT INTO skill_registry_fts(skill_registry_fts, rowid, skill_name, description) VALUES ('delete', old.rowid, old.skill_name, old.description);
  END;
  CREATE TRIGGER skill_registry_au AFTER UPDATE ON skill_registry BEGIN
    INSERT INTO skill_registry_fts(skill_registry_fts, rowid, skill_name, description) VALUES ('delete', old.rowid, old.skill_name, old.description);
    INSERT INTO skill_registry_fts(rowid, skill_name, description) VALUES (new.rowid, new.skill_name, new.description);
  END;

  CREATE TABLE missed_trigger_candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    turn_fingerprint TEXT NOT NULL,
    candidate_skill TEXT NOT NULL,
    cosine_score REAL,
    bm25_score REAL,
    judge_verdict TEXT,                -- plausible_miss | not_a_miss | unjudged
    judge_model TEXT,
    judged_at INTEGER
  );

  CREATE TABLE uncovered_patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pattern TEXT NOT NULL,             -- tool names, comma-separated
    support_sessions INTEGER NOT NULL,
    support_occurrences INTEGER NOT NULL,
    prompt_cluster_fingerprint TEXT,
    paraphrase TEXT,
    first_seen_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'candidate'
  );

  CREATE TABLE transcript_ingest_state (
    source TEXT PRIMARY KEY,           -- the hashed transcript path
    last_uuid TEXT,
    content_hash TEXT NOT NULL,
    size INTEGER NOT NULL,
    mtime_ms INTEGER NOT NULL,         -- with size, lets an untouched file skip the read
    imported_at INTEGER NOT NULL
  );

  CREATE TABLE skill_metrics_daily (
    skill_name TEXT NOT NULL,
    day TEXT NOT NULL,
    invocations INTEGER NOT NULL,
    successes INTEGER NOT NULL,
    errors INTEGER NOT NULL,
    denials INTEGER NOT NULL,
    interrupts INTEGER NOT NULL,
    corrections INTEGER NOT NULL,
    median_duration_ms INTEGER,
    total_tokens INTEGER,
    distinct_sessions INTEGER NOT NULL,
    PRIMARY KEY (skill_name, day)
  );

  CREATE TABLE lint_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at INTEGER NOT NULL,
    profile TEXT NOT NULL,
    standard_version TEXT,
    skills INTEGER NOT NULL,
    errors INTEGER NOT NULL,
    warnings INTEGER NOT NULL
  );

  CREATE TABLE eval_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_key TEXT NOT NULL UNIQUE,      -- content hash of the report
    started_at INTEGER NOT NULL,
    budget TEXT NOT NULL,
    cap_usd REAL NOT NULL,
    spent_usd REAL NOT NULL,
    partial INTEGER NOT NULL
  );

  CREATE TABLE eval_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    eval_run_id INTEGER NOT NULL REFERENCES eval_runs(id) ON DELETE CASCADE,
    skill TEXT NOT NULL,
    kind TEXT NOT NULL,
    model TEXT NOT NULL,
    case_name TEXT NOT NULL,
    score REAL NOT NULL,
    runs INTEGER NOT NULL,
    passed_runs INTEGER NOT NULL,
    passed INTEGER NOT NULL,
    verdict TEXT
  );

  CREATE TABLE compression_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    at INTEGER NOT NULL,
    tokens_before INTEGER NOT NULL,
    tokens_after INTEGER NOT NULL,
    verdict TEXT,
    accepted INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE suggestion_candidates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    origin TEXT NOT NULL,              -- transcript | taxonomy | manual
    fingerprint TEXT,
    paraphrase TEXT,                   -- leaves the Store only after a human review
    support_sessions INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'candidate',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    finding TEXT NOT NULL,
    pr_url TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL
  );
  `,
  // 2: the prompt time of a missed-trigger candidate, for the query window and purge.
  `
  ALTER TABLE missed_trigger_candidates ADD COLUMN prompt_at INTEGER;
  CREATE UNIQUE INDEX idx_missed_trigger_turn ON missed_trigger_candidates(turn_fingerprint, candidate_skill);
  `,
  // 3: the Improvement Loop's queue and its memory of rejected and failed attempts.
  `
  ALTER TABLE proposals ADD COLUMN kind TEXT;
  ALTER TABLE proposals ADD COLUMN query TEXT;
  ALTER TABLE proposals ADD COLUMN threshold TEXT;
  ALTER TABLE proposals ADD COLUMN value REAL;
  ALTER TABLE proposals ADD COLUMN gap REAL;
  ALTER TABLE proposals ADD COLUMN evidence TEXT;   -- public, day-level aggregates for this skill only
  ALTER TABLE proposals ADD COLUMN content_hash TEXT;
  ALTER TABLE proposals ADD COLUMN cost_usd REAL NOT NULL DEFAULT 0;
  ALTER TABLE proposals ADD COLUMN branch TEXT;
  ALTER TABLE proposals ADD COLUMN note TEXT;
  ALTER TABLE proposals ADD COLUMN updated_at INTEGER;
  -- status: queued | proposed (a draft PR is open) | merged | rejected | failed | closed (it no longer meets its limit)
  CREATE TABLE finding_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    kind TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    value REAL NOT NULL,
    outcome TEXT NOT NULL,             -- rejected | failed
    at INTEGER NOT NULL
  );
  CREATE INDEX idx_finding_memory ON finding_memory(skill, kind);
  `,
  // 4: the Skill Suggestion pipeline: dedupe keys, sources, review state and rejection memory.
  `
  ALTER TABLE suggestion_candidates ADD COLUMN key TEXT;
  ALTER TABLE suggestion_candidates ADD COLUMN sources TEXT;      -- JSON list of origins
  ALTER TABLE suggestion_candidates ADD COLUMN title TEXT;
  ALTER TABLE suggestion_candidates ADD COLUMN url TEXT;          -- an external skill's public URL
  ALTER TABLE suggestion_candidates ADD COLUMN terms TEXT;        -- trigger terms, space-separated
  ALTER TABLE suggestion_candidates ADD COLUMN collision TEXT;    -- the own skill it collides with
  ALTER TABLE suggestion_candidates ADD COLUMN last_seen_at INTEGER;
  ALTER TABLE suggestion_candidates ADD COLUMN defer_until INTEGER;
  ALTER TABLE suggestion_candidates ADD COLUMN rejected_support INTEGER;
  ALTER TABLE suggestion_candidates ADD COLUMN reason TEXT;
  ALTER TABLE suggestion_candidates ADD COLUMN updated_at INTEGER;
  CREATE UNIQUE INDEX idx_suggestion_key ON suggestion_candidates(key);
  `,
  // 5: each Invocation's parent, the span open in the same turn when it anchored (ADR 0015).
  // Clearing the checkpoints makes the next import re-read every transcript and fill in the older rows.
  `
  ALTER TABLE skill_invocations ADD COLUMN parent_invocation_id INTEGER REFERENCES skill_invocations(invocation_id);
  CREATE INDEX idx_invocations_parent ON skill_invocations(parent_invocation_id);
  DELETE FROM transcript_ingest_state;
  `,
  // 6: a subagent's first span links to the span that started its Agent call, in the main transcript (ADR 0015).
  `
  ALTER TABLE skill_invocations ADD COLUMN agent_id TEXT;   -- set on the spans of a subagent transcript
  CREATE INDEX idx_invocations_agent ON skill_invocations(agent_id, seq);
  -- One row per Agent call of a main transcript, so the link holds whichever file is imported first.
  CREATE TABLE subagent_links (
    agent_id TEXT PRIMARY KEY,
    source TEXT NOT NULL,              -- the main transcript's hashed path
    parent_invocation_id INTEGER NOT NULL REFERENCES skill_invocations(invocation_id)
  );
  CREATE INDEX idx_subagent_links_source ON subagent_links(source);
  DELETE FROM transcript_ingest_state;
  `,
  // 7: the skills that an own skill declares it Delegates to, so a hand-on to another Front Door can be told apart (ADR 0015).
  `
  ALTER TABLE skill_registry ADD COLUMN requires TEXT;   -- metadata.requires; NULL when not known
  `,
  // 8: the cap that a Finding did not fit in, so that the same cap does not pay for it again.
  `
  ALTER TABLE proposals ADD COLUMN cap_usd REAL;   -- NULL: not known; 0: a person put it back, so the next run tries it whatever the estimate says
  `,
  // 9: the scores of the short trigger test, for the gate of a missed-trigger fix. Only a complete test has a row.
  `
  CREATE TABLE trigger_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    skill TEXT NOT NULL,
    text_hash TEXT NOT NULL,           -- SKILL.md and the trigger cases: the score counts for this text only
    mean REAL NOT NULL,
    cases INTEGER NOT NULL,
    runs INTEGER NOT NULL,
    models TEXT NOT NULL,              -- JSON list of the concrete models
    cost_usd REAL NOT NULL,
    measured_at INTEGER NOT NULL
  );
  CREATE INDEX idx_trigger_scores ON trigger_scores(skill, text_hash);
  `,
  // 10: what a use ran on, used and waited for. The older rows count each reply once per record, so `store repair --apply` reads their transcripts again.
  // No foreign key to skill_invocations: the importer of an older checkout deletes its rows first, and would fail on it.
  `
  ALTER TABLE skill_invocations ADD COLUMN model TEXT;                      -- NULL: no reply, more than one model, or imported by an older checkout
  ALTER TABLE skill_invocations ADD COLUMN plugin_version TEXT;             -- "unversioned" for a skill outside an installed plugin, such as one of a checkout
  ALTER TABLE skill_invocations ADD COLUMN cache_write_5m_tokens INTEGER;   -- this and the next two are a part of input_tokens
  ALTER TABLE skill_invocations ADD COLUMN cache_write_1h_tokens INTEGER;
  ALTER TABLE skill_invocations ADD COLUMN cache_read_tokens INTEGER;
  ALTER TABLE skill_invocations ADD COLUMN wait_user_ms INTEGER;            -- this and the next are a part of duration_ms
  ALTER TABLE skill_invocations ADD COLUMN wait_background_ms INTEGER;
  -- The content_hash that this importer read. An older checkout changes content_hash alone, so the two then differ.
  ALTER TABLE transcript_ingest_state ADD COLUMN read_hash TEXT;
  -- What a helper agent used outside its own skill uses, which skill_invocations holds. subagent_links names the use that started it.
  CREATE TABLE helper_usage (
    agent_id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    model TEXT,
    input_tokens INTEGER NOT NULL,
    cache_write_5m_tokens INTEGER NOT NULL,
    cache_write_1h_tokens INTEGER NOT NULL,
    cache_read_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL
  );
  CREATE INDEX idx_helper_usage_source ON helper_usage(source);
  -- What Claude Code itself says that a session cost, to check the prices in the config.
  CREATE TABLE session_model_costs (
    source TEXT NOT NULL,
    model TEXT NOT NULL,
    input_tokens INTEGER NOT NULL,
    cache_write_5m_tokens INTEGER NOT NULL,
    cache_write_1h_tokens INTEGER NOT NULL,
    cache_read_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    web_searches INTEGER NOT NULL,
    cost_usd REAL NOT NULL,
    PRIMARY KEY (source, model)
  );
  DELETE FROM transcript_ingest_state;
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** How long a statement waits for another process that holds the Store. */
export const BUSY_MS = 5000;

/** Whether SQLite gave up because another process holds the Store. */
export const isBusy = (err: unknown) => String((err as { code?: string }).code).startsWith("SQLITE_BUSY");

/** Switches the Store into or out of WAL mode. While another process is in the way, SQLite reports busy at once and skips `busy_timeout`, so this waits itself. */
function setJournalMode(db: Database, mode: "WAL" | "DELETE"): void {
  for (const end = Date.now() + BUSY_MS; ; Bun.sleepSync(10))
    try {
      db.run(`PRAGMA journal_mode = ${mode}`);
      return;
    } catch (err) {
      if (!isBusy(err) || Date.now() >= end) throw err;
    }
}

/** Opens the Store in WAL mode and applies the migrations it has not seen. Several processes may do this at once. */
export function openStore(path = storePath()): Database {
  // Never the old data folder: a process that chose it just before `harness store move` would make a second one.
  if (path !== ":memory:" && dirname(path) !== oldHome()) mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path, { create: true });
  // First, so that later statements wait for another process instead of failing.
  db.run(`PRAGMA busy_timeout = ${BUSY_MS}`);
  setJournalMode(db, "WAL");
  db.run("PRAGMA synchronous = NORMAL");
  db.run("PRAGMA foreign_keys = ON");
  const version = () => (db.query("PRAGMA user_version").get() as { user_version: number }).user_version;
  if (version() < MIGRATIONS.length)
    // The write lock comes before the second read: another process may have migrated the Store since the first.
    db.transaction(() => {
      for (let v = version(); v < MIGRATIONS.length; v++) {
        db.run(MIGRATIONS[v]!);
        db.run(`PRAGMA user_version = ${v + 1}`);
      }
    }).immediate();
  return db;
}

/**
 * Proves that no other process has the Store in this folder open, and writes its WAL into the main file:
 * SQLite leaves WAL mode only then. Throws when the Store is in use or damaged. Without a Store it does nothing.
 */
export function releaseStore(folder: string): void {
  const path = join(folder, STORE_FILE);
  if (!existsSync(path)) return;
  const db = new Database(path, { readwrite: true, create: false });
  try {
    setJournalMode(db, "DELETE");
    const check = db.prepare("PRAGMA quick_check(1)");
    const { quick_check: result } = check.get() as { quick_check: string };
    check.finalize();
    if (result !== "ok") throw new Error(result);
  } catch (err) {
    if (isBusy(err)) throw new Error("another process has the Store open. Wait until it is done, then run this again");
    throw new Error(`the Store cannot be read: ${(err as Error).message}`);
  } finally {
    db.close();
  }
}

/** Checkpoints the WAL and closes the Store, so no sidecar files stay behind. */
export function closeStore(db: Database): void {
  db.run("PRAGMA wal_checkpoint(TRUNCATE)");
  db.close();
}

export function getMeta(db: Database, key: string): string | undefined {
  return (db.query("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | null)?.value;
}

export function setMeta(db: Database, key: string, value: string): void {
  db.query("INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}
