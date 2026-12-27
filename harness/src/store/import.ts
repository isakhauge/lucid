import type { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, sep } from "node:path";
import { harnessVar } from "../core/home";
import { type Usage, USAGE_KEYS } from "./cost";
import { getMeta, setMeta } from "./db";
import { contentHash, hashId } from "./fingerprint";
import { parseTranscript } from "./transcript";
import { ingest } from "../suggest/candidates";
import { externalCandidates, type ExternalSkill } from "../suggest/external";
import { OWN_PLUGIN } from "./registry";

/** Where Claude Code keeps transcripts. LUCID_HARNESS_TRANSCRIPTS overrides it, then CLAUDE_CONFIG_DIR. */
export function transcriptsRoot(): string {
  return harnessVar("TRANSCRIPTS") ?? join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "projects");
}

/** The per-Store salt for hashed paths and branch names, made on first use. */
export function salt(db: Database): string {
  let s = getMeta(db, "salt");
  if (!s) {
    s = crypto.randomUUID();
    setMeta(db, "salt", s);
  }
  return s;
}

/** The weekly external-corpus scan's artifact (`harness suggest scan --out external-skills.json`). */
export const EXTERNAL_FILE = "external-skills.json";

/** Imports an external scan as Skill Suggestion candidates; a known URL adds nothing. */
function importExternal(db: Database, file: string): number | "unchanged" {
  const skills = JSON.parse(readFileSync(file, "utf8")) as ExternalSkill[];
  const own = db.query("SELECT skill_name AS name, description FROM skill_registry WHERE source = ?").all(OWN_PLUGIN) as { name: string; description: string }[];
  const r = ingest(db, externalCandidates(skills), own.map((o) => ({ name: o.name.slice(o.name.indexOf(":") + 1), description: o.description })), []);
  return r.added + r.merged === 0 ? "unchanged" : r.added;
}

/** Rows older than this (unix ms) were purged; a re-import keeps them out. */
const purgeFloor = (db: Database) => Number(getMeta(db, "purged_before") ?? 0);

export interface ImportSummary {
  files: number;
  imported: number;
  unchanged: number;
  failed: number;
  /** Transcripts of headless runs that an import of everything left out. */
  headless: number;
  invocations: number;
  evalRuns: number;
}

const empty = (): ImportSummary => ({ files: 0, imported: 0, unchanged: 0, failed: 0, headless: 0, invocations: 0, evalRuns: 0 });

/** Every .jsonl file under a folder, subagent transcripts included, and every Eval report.json. The traces that an Eval keeps beside its report are no sessions of a user. */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if ((name.endsWith(".jsonl") && !name.endsWith(".trace.jsonl")) || name === "report.json" || name === EXTERNAL_FILE) out.push(p);
  }
  return out;
}

/**
 * The files to import: the given paths (files or folders), or the whole transcripts root. Only the root leaves headless
 * sessions out, because nearly all of them are test runs of skills; a path is the choice of a person or of the hook.
 */
export function importFiles(db: Database, paths?: string[]): ImportSummary {
  const summary = empty();
  for (const p of paths ?? [transcriptsRoot()]) {
    if (!existsSync(p)) continue;
    for (const file of statSync(p).isDirectory() ? walk(p) : [p]) {
      summary.files++;
      try {
        const r = file.endsWith(".jsonl") ? importTranscript(db, file, { skipHeadless: !paths }) : file.endsWith(EXTERNAL_FILE) ? importExternal(db, file) : importEvalReport(db, file);
        if (r === "unchanged") summary.unchanged++;
        else if (r === "headless") summary.headless++;
        else {
          summary.imported++;
          if (file.endsWith(".jsonl")) summary.invocations += r;
          else summary.evalRuns++;
        }
      } catch {
        summary.failed++;
      }
    }
  }
  return summary;
}

/** A session's transcript plus its subagent transcripts, in `<session>/subagents/`. */
export function sessionFiles(transcriptPath: string): string[] {
  const sub = join(dirname(transcriptPath), basename(transcriptPath, ".jsonl"), "subagents");
  return [transcriptPath, ...(existsSync(sub) ? walk(sub).filter((f) => f.endsWith(".jsonl")) : [])];
}

const TRANSCRIPT_TABLES = ["session_model_costs", "helper_usage", "subagent_links", "feedback_events", "invocation_tool_calls", "prompt_fingerprints", "skill_invocations", "sessions"];

/** The tables that show that the Store holds a transcript, also when its checkpoint is gone. */
const HELD = ["sessions", "skill_invocations", "invocation_tool_calls", "prompt_fingerprints", "helper_usage"].map((t) => `SELECT source FROM ${t}`).join(" UNION ");

/** How Claude Code marks the sessions of `claude -p`. */
const HEADLESS = "sdk-cli";

/** The values of a `Usage` in the order of its columns: input, cache write 5m, cache write 1h, cache read, output. */
const usageValues = (u: Usage) => USAGE_KEYS.map((k) => u[k]);

/**
 * Imports one transcript. The checkpoint is the last record uuid plus a content hash of the file: an
 * unchanged file is skipped, and a changed one (appended or rewritten by a compaction) replaces all
 * the rows that came from it. So a re-import adds no rows. Returns the Invocations written, or "unchanged".
 * With `skipHeadless`, a headless session that the Store does not hold is left out: "headless".
 */
export function importTranscript(db: Database, file: string, opts: { skipHeadless?: boolean } = {}): number | "unchanged" | "headless" {
  const s = salt(db);
  const source = hashId(s, file);
  const stat = statSync(file);
  const state = db.query("SELECT content_hash, size, mtime_ms FROM transcript_ingest_state WHERE source = ? AND read_hash = content_hash").get(source) as
    | { content_hash: string; size: number; mtime_ms: number }
    | null;
  if (state && state.size === stat.size && state.mtime_ms === Math.trunc(stat.mtimeMs)) return "unchanged";
  const text = readFileSync(file, "utf8");
  const hash = contentHash(text);
  const touch = db.query("UPDATE transcript_ingest_state SET size = ?, mtime_ms = ? WHERE source = ?");
  if (state?.content_hash === hash) {
    touch.run(stat.size, Math.trunc(stat.mtimeMs), source);
    return "unchanged";
  }

  const isSubagent = file.split(sep).includes("subagents") || file.includes("/subagents/");
  const t = parseTranscript(text, { isSubagent });
  if (opts.skipHeadless && t.entrypoint === HEADLESS && !db.query(`SELECT 1 FROM (${HELD}) WHERE source = ?`).get(source)) return "headless";
  const agentId = t.isSubagent ? (t.agentId ?? /^agent-(.+)\.jsonl$/.exec(basename(file))?.[1]) : undefined;
  const floor = purgeFloor(db);
  const keep = (at: number) => at >= floor;
  let written = 0;
  db.transaction(() => {
    // Subagent spans of other files may point at this file's rows: unlink them, and link them again below.
    db.query(
      "UPDATE skill_invocations SET parent_invocation_id = NULL WHERE source != ? AND parent_invocation_id IN (SELECT invocation_id FROM skill_invocations WHERE source = ?)",
    ).run(source, source);
    for (const table of TRANSCRIPT_TABLES) db.query(`DELETE FROM ${table} WHERE source = ?`).run(source);
    if (t.sessionId && t.startedAt !== undefined && keep(t.startedAt)) {
      const verb = t.isSubagent ? "INSERT OR IGNORE" : "INSERT OR REPLACE";
      db.query(
        `${verb} INTO sessions (session_id, source, cwd_hash, git_branch_hash, entrypoint, started_at, ended_at, total_cost_usd, total_tool_ms, total_lines_added, total_lines_removed, input_tokens, output_tokens)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        t.sessionId, source,
        t.cwd ? hashId(s, t.cwd) : null, t.gitBranch ? hashId(s, t.gitBranch) : null, t.entrypoint ?? null,
        t.startedAt, t.endedAt ?? null,
        t.totals.costUsd ?? null, t.totals.toolMs ?? null, t.totals.linesAdded ?? null, t.totals.linesRemoved ?? null,
        t.totals.inputTokens, t.totals.outputTokens,
      );
      const insCost = db.query(
        `INSERT INTO session_model_costs (source, model, input_tokens, cache_write_5m_tokens, cache_write_1h_tokens, cache_read_tokens, output_tokens, web_searches, cost_usd)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const c of t.modelCosts) insCost.run(source, c.model, ...usageValues(c), c.webSearches, c.costUsd);
      if (agentId)
        db.query(
          `INSERT OR REPLACE INTO helper_usage (agent_id, source, started_at, model, input_tokens, cache_write_5m_tokens, cache_write_1h_tokens, cache_read_tokens, output_tokens)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(agentId, source, t.startedAt, t.outside.model ?? null, ...usageValues(t.outside));
    }
    const session = t.sessionId ?? source;
    const ids: (number | undefined)[] = [];
    const insInv = db.query(
      `INSERT INTO skill_invocations (session_id, source, seq, skill_name, invoked_by, anchor_kind, is_subagent, confirmed, started_at, ended_at, end_kind, outcome, duration_ms, wait_user_ms, wait_background_ms, model, plugin_version,
         input_tokens, cache_write_5m_tokens, cache_write_1h_tokens, cache_read_tokens, output_tokens, tool_call_count, error_count, denial_count, correction_count, parent_invocation_id, agent_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING invocation_id`,
    );
    for (const i of t.invocations) {
      if (!keep(i.startedAt)) {
        ids.push(undefined);
        continue;
      }
      const row = insInv.get(
        session, source, i.seq, i.skill, i.invokedBy, i.anchor, t.isSubagent ? 1 : 0, i.confirmed ? 1 : 0,
        i.startedAt, i.endedAt, i.endKind, i.outcome, i.endedAt - i.startedAt, i.waitUserMs, i.waitBackgroundMs, i.model ?? null, i.pluginVersion ?? null,
        ...usageValues(i),
        i.toolCalls, i.errors, i.denials, i.corrections, i.parent === undefined ? null : (ids[i.parent] ?? null), agentId ?? null,
      ) as { invocation_id: number };
      ids.push(row.invocation_id);
      written++;
    }
    const id = (n?: number) => (n === undefined ? null : (ids[n] ?? null));
    const insLink = db.query("INSERT OR REPLACE INTO subagent_links (agent_id, source, parent_invocation_id) VALUES (?, ?, ?)");
    const link = db.query(
      `UPDATE skill_invocations SET parent_invocation_id = (SELECT parent_invocation_id FROM subagent_links WHERE agent_id = ?1)
       WHERE invocation_id = (SELECT invocation_id FROM skill_invocations WHERE agent_id = ?1 ORDER BY seq LIMIT 1)
         AND EXISTS (SELECT 1 FROM subagent_links WHERE agent_id = ?1)`,
    );
    for (const a of t.agents) {
      const parent = id(a.invocation);
      if (parent === null) continue;
      insLink.run(a.agentId, source, parent);
      link.run(a.agentId);
    }
    if (agentId) link.run(agentId);
    const insCall = db.query("INSERT INTO invocation_tool_calls (session_id, source, invocation_id, seq, tool_name, is_error, denied, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    for (const c of t.toolCalls) if (keep(c.at)) insCall.run(session, source, id(c.invocation), c.seq, c.tool, c.isError ? 1 : 0, c.denied ? 1 : 0, c.at);
    const insFb = db.query("INSERT INTO feedback_events (session_id, source, invocation_id, kind, at) VALUES (?, ?, ?, ?, ?)");
    for (const f of t.feedback) if (keep(f.at)) insFb.run(session, source, id(f.invocation), f.kind, f.at);
    const insPrompt = db.query("INSERT INTO prompt_fingerprints (session_id, source, seq, fingerprint, at) VALUES (?, ?, ?, ?, ?)");
    for (const p of t.prompts) if (keep(p.at)) insPrompt.run(session, source, p.seq, p.fingerprint, p.at);
    db.query(
      `INSERT INTO transcript_ingest_state (source, last_uuid, content_hash, read_hash, size, mtime_ms, imported_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(source) DO UPDATE SET last_uuid = excluded.last_uuid, content_hash = excluded.content_hash, read_hash = excluded.read_hash, size = excluded.size,
         mtime_ms = excluded.mtime_ms, imported_at = excluded.imported_at`,
    ).run(source, t.lastUuid ?? null, hash, hash, stat.size, Math.trunc(stat.mtimeMs), Date.now());
  })();
  return written;
}

/**
 * Reads again the transcripts whose rows the Store holds without a current checkpoint. A migration clears the checkpoints
 * when old rows lack something, such as their parent links, and an older checkout's import leaves one that is not current.
 * A session that the Store never held stays out.
 */
export function rereadHeld(db: Database, files: string[]): { reread: number; gone: number; failed: number } {
  const s = salt(db);
  const held = db
    .query(
      `SELECT source FROM (${HELD}) WHERE source NOT IN (SELECT source FROM transcript_ingest_state WHERE read_hash = content_hash)`,
    )
    .all() as { source: string }[];
  const wanted = new Set(held.map((h) => h.source));
  const found = files.filter((f) => wanted.has(hashId(s, f)));
  const { failed } = importFiles(db, found);
  return { reread: found.length - failed, gone: wanted.size - found.length, failed };
}

/**
 * Reads again the transcripts with a checkpoint that changed since, and returns how many. Claude Code writes a session's cost
 * after the SessionEnd hook has started, so the hook can miss it. What an older checkout imported is read again too. Rows
 * without a checkpoint wait for `store repair`, which shows its changes and keeps a copy first.
 */
export function refreshHeld(db: Database, files: string[]): number {
  const s = salt(db);
  const known = new Set((db.query("SELECT source FROM transcript_ingest_state").all() as { source: string }[]).map((r) => r.source));
  return importFiles(db, files.filter((f) => known.has(hashId(s, f)))).imported;
}

interface EvalReportJson {
  startedAt?: string;
  budget?: string;
  capUsd?: number;
  spentUsd?: number;
  partial?: boolean;
  narrowed?: boolean;
  skills?: { skill: string; verdict?: string; planned?: number; cases?: { name: string; kind: string; model: string; score: number; runs: number; passedRuns: number; passed: boolean }[] }[];
}

/**
 * Imports an Eval Runner report.json, from a local run or a CI artifact. The content hash keys it, so a re-import adds
 * nothing. A Verdict counts only when the run measured the skill as its Baseline did: every planned case, and no case,
 * run count or model that a person chose. Otherwise it is left out, so it opens no regression Finding.
 */
export function importEvalReport(db: Database, file: string): number | "unchanged" {
  const text = readFileSync(file, "utf8");
  const key = contentHash(text);
  if (db.query("SELECT 1 FROM eval_runs WHERE run_key = ?").get(key)) return "unchanged";
  const r = JSON.parse(text) as EvalReportJson;
  if (!Array.isArray(r.skills)) throw new Error(`not an Eval report: ${file}`);
  db.transaction(() => {
    const run = db
      .query("INSERT INTO eval_runs (run_key, started_at, budget, cap_usd, spent_usd, partial) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
      .get(key, Date.parse(r.startedAt ?? "") || 0, r.budget ?? "unknown", r.capUsd ?? 0, r.spentUsd ?? 0, r.partial ? 1 : 0) as { id: number };
    const ins = db.query(
      "INSERT INTO eval_results (eval_run_id, skill, kind, model, case_name, score, runs, passed_runs, passed, verdict) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    for (const s of r.skills ?? []) {
      const cases = s.cases ?? [];
      const whole = !r.narrowed && cases.length >= (s.planned ?? 0);
      for (const c of cases) ins.run(run.id, s.skill, c.kind, c.model, c.name, c.score, c.runs, c.passedRuns, c.passed ? 1 : 0, (whole && s.verdict) || null);
    }
  })();
  return 1;
}

/** Deletes rows from before the date, and keeps a later re-import from bringing them back. */
export function purge(db: Database, before: Date): Record<string, number> {
  const ms = before.getTime();
  const day = before.toISOString().slice(0, 10);
  const counts: Record<string, number> = {};
  db.transaction(() => {
    const del = (table: string, where: string, arg: number | string) => {
      counts[table] = db.query(`DELETE FROM ${table} WHERE ${where}`).run(arg).changes;
    };
    del("feedback_events", "at < ?", ms);
    del("invocation_tool_calls", "at < ?", ms);
    del("prompt_fingerprints", "at < ?", ms);
    // Calls and events after the date may still point at an older span; keep them, unlinked.
    db.query("UPDATE invocation_tool_calls SET invocation_id = NULL WHERE invocation_id IN (SELECT invocation_id FROM skill_invocations WHERE started_at < ?)").run(ms);
    db.query("UPDATE feedback_events SET invocation_id = NULL WHERE invocation_id IN (SELECT invocation_id FROM skill_invocations WHERE started_at < ?)").run(ms);
    db.query("UPDATE skill_invocations SET parent_invocation_id = NULL WHERE parent_invocation_id IN (SELECT invocation_id FROM skill_invocations WHERE started_at < ?)").run(ms);
    db.query("DELETE FROM subagent_links WHERE parent_invocation_id IN (SELECT invocation_id FROM skill_invocations WHERE started_at < ?)").run(ms);
    del("skill_invocations", "started_at < ?", ms);
    del("helper_usage", "started_at < ?", ms);
    del("session_model_costs", "source IN (SELECT source FROM sessions WHERE started_at < ?)", ms);
    del("sessions", "started_at < ?", ms);
    del("missed_trigger_candidates", "COALESCE(prompt_at, 0) < ?", ms);
    del("skill_metrics_daily", "day < ?", day);
    del("lint_runs", "at < ?", ms);
    del("eval_runs", "started_at < ?", ms);
    del("compression_attempts", "at < ?", ms);
    del("trigger_scores", "measured_at < ?", ms);
    if (ms > purgeFloor(db)) setMeta(db, "purged_before", String(ms));
  })();
  return counts;
}
