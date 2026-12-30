import type { Database } from "bun:sqlite";
import { median } from "./rollup";
import { frontDoors, internalTo, isOwnSkill, OWN_PLUGIN, suggesters } from "./registry";

export interface QueryConfig {
  weakRateMultiple: number;
  weakMinInvocations: number;
  weakWindowDays: number;
  unusedDays: number;
  mergeCoInvocationShare: number;
  mergeMinSpans: number;
  missedTriggerMin: number;
  missedTriggerWindowDays: number;
}

const DAY = 86_400_000;
/** The Front Door that names the Front Doors that fit: the one that follows it is its result, not a Routing Miss. */
const CONCIERGE = `${OWN_PLUGIN}:ask`;
/** With fewer of the Plugin's own skills than this, their median is no fair measure: one skill is half of it or more. */
const MIN_FOR_MEDIAN = 3;
const RATES = ["error", "denial", "interrupt", "correction", "retry"] as const;

export interface WeakSkill {
  skill: string;
  invocations: number;
  /** An Internal Skill's RATES, or a Front Door's `routingMiss` alone. */
  rates: Partial<Record<(typeof RATES)[number] | "routingMiss", number>>;
  toolCalls: number;
  /** The failed ones by tool, most first, under a name from `publicTool`. */
  failedCalls: Record<string, number>;
  /** Of the working time: the duration without the time that it waited for the user, for checks or for helpers. */
  medianDurationMs: number;
  medianTokens: number;
  /** What is above the multiple of the Plugin median: a rate name, "duration" or "tokens". */
  flags: string[];
  /** The largest value over its Plugin median among the flags: the Finding's size. */
  worst: number;
}

/** Claude Code's own tools. Any other name can come from a server or a plugin of the user, and this evidence reaches a PR. */
const CLAUDE_CODE_TOOLS = new Set([
  "Agent", "AskUserQuestion", "Bash", "BashOutput", "Edit", "EnterPlanMode", "ExitPlanMode", "Glob", "Grep", "KillShell", "LSP", "Monitor", "MultiEdit",
  "NotebookEdit", "Read", "SendMessage", "Skill", "Task", "TaskOutput", "TaskStop", "TodoWrite", "ToolSearch", "WebFetch", "WebSearch", "Workflow", "Write",
]);
const publicTool = (name: string) => (CLAUDE_CODE_TOOLS.has(name) ? name : name.startsWith("mcp__") ? "MCP tool" : "other tool");

interface ToolCalls {
  all: number;
  failed: number;
  byTool: Record<string, number>;
}

/** Each skill's tool calls since `since`, and how many of them failed. A denied call is stored as an error too, but it did not fail. */
function toolCalls(db: Database, since: number): Map<string, ToolCalls> {
  const rows = db
    .query(
      `SELECT i.skill_name AS skill, t.tool_name AS tool, COUNT(*) AS n, SUM(t.is_error AND NOT t.denied) AS failed
       FROM invocation_tool_calls t JOIN skill_invocations i ON i.invocation_id = t.invocation_id WHERE i.started_at >= ? GROUP BY i.skill_name, t.tool_name`,
    )
    .all(since) as { skill: string; tool: string; n: number; failed: number }[];
  const out = new Map<string, ToolCalls>();
  for (const r of rows) {
    const c = out.get(r.skill) ?? { all: 0, failed: 0, byTool: {} };
    out.set(r.skill, c);
    c.all += r.n;
    c.failed += r.failed;
    if (r.failed > 0) c.byTool[publicTool(r.tool)] = (c.byTool[publicTool(r.tool)] ?? 0) + r.failed;
  }
  for (const c of out.values()) c.byTool = Object.fromEntries(Object.entries(c.byTool).sort(([a, x], [b, y]) => y - x || a.localeCompare(b)));
  return out;
}

/**
 * Weak skills: error, denial, interrupt, correction and retry rates above `weakRateMultiple` x the
 * Plugin median, plus outliers in working time and tokens, over `weakWindowDays`. The error rate is the failed tool
 * calls over all tool calls, because a long Invocation nearly always has one that failed; a denied call is no failed one.
 * The other rates are per Invocation. A median of 0 is floored at one event in `weakMinInvocations` Invocations, for
 * the error rate spread over the calls that the skill makes in them, so one stray error does not flag a skill. Only the Plugin's own
 * skills make the medians: another plugin's skill is compared with them, but never moves them. With fewer than
 * `MIN_FOR_MEDIAN` own skills, a rate is compared with the floor alone, and duration and tokens flag nothing. Front Doors are
 * left out of those medians and flags: their spans close as soon as they Delegate (ADR 0015). A Front Door
 * is flagged only on its Routing Miss rate, against the Front Door median, floored the same way. `ask` has no such
 * rate, because its work is to lead to other Front Doors.
 */
export function weakSkills(db: Database, cfg: QueryConfig, now = Date.now()): WeakSkill[] {
  const since = now - cfg.weakWindowDays * DAY;
  const rows = db
    .query(
      `SELECT i.skill_name AS skill, COUNT(*) AS n,
              SUM(i.denial_count > 0) AS denial, SUM(i.outcome = 'interrupted') AS interrupt,
              SUM(i.correction_count > 0) AS correction,
              (SELECT COUNT(*) FROM feedback_events f JOIN skill_invocations j ON j.invocation_id = f.invocation_id
                WHERE f.kind = 'retry' AND j.skill_name = i.skill_name AND j.started_at >= ?) AS retry
       FROM skill_invocations i WHERE i.started_at >= ? GROUP BY i.skill_name HAVING n >= ?`,
    )
    .all(since, since, cfg.weakMinInvocations) as ({ skill: string; n: number } & Record<Exclude<(typeof RATES)[number], "error">, number>)[];
  const doors = frontDoors(db);
  const calls = toolCalls(db, since);
  const per = db.query("SELECT duration_ms - COALESCE(wait_user_ms, 0) - COALESCE(wait_background_ms, 0) AS duration_ms, input_tokens + output_tokens AS tokens FROM skill_invocations WHERE skill_name = ? AND started_at >= ?");
  const skills = rows.filter((r) => !doors.has(r.skill)).map((r) => {
    const spans = per.all(r.skill, since) as { duration_ms: number; tokens: number }[];
    const c = calls.get(r.skill) ?? { all: 0, failed: 0, byTool: {} };
    return {
      skill: r.skill,
      invocations: r.n,
      rates: Object.fromEntries(RATES.map((k) => [k, k === "error" ? c.failed / Math.max(c.all, 1) : r[k] / r.n])) as WeakSkill["rates"],
      toolCalls: c.all,
      failedCalls: c.byTool,
      medianDurationMs: median(spans.map((s) => s.duration_ms)),
      medianTokens: median(spans.map((s) => s.tokens)),
      flags: [] as string[],
      worst: 0,
    };
  });
  const floor = 1 / cfg.weakMinInvocations;
  const flagRate = (group: WeakSkill[], k: (typeof RATES)[number] | "routingMiss", peers = group) => {
    const mid = median(peers.map((s) => s.rates[k]!));
    for (const s of group) {
      const m = Math.max(mid, k === "error" ? (floor * s.invocations) / Math.max(s.toolCalls, 1) : floor);
      if (s.rates[k]! > cfg.weakRateMultiple * m) {
        s.flags.push(k);
        s.worst = Math.max(s.worst, s.rates[k]! / m);
      }
    }
  };
  const own = skills.filter((s) => isOwnSkill(s.skill));
  // The median of no skills is 0: the rates then use their floor, and duration and tokens are skipped.
  const peers = own.length >= MIN_FOR_MEDIAN ? own : [];
  for (const k of RATES) flagRate(skills, k, peers);
  for (const [flag, get] of [["duration", (s: WeakSkill) => s.medianDurationMs], ["tokens", (s: WeakSkill) => s.medianTokens]] as const) {
    const m = median(peers.map(get));
    for (const s of skills)
      if (m > 0 && get(s) > cfg.weakRateMultiple * m) {
        s.flags.push(flag);
        s.worst = Math.max(s.worst, get(s) / m);
      }
  }
  const misses = routingMisses(db, doors, since);
  const doorSkills: WeakSkill[] = rows.filter((r) => doors.has(r.skill) && r.skill !== CONCIERGE).map((r) => ({
    skill: r.skill,
    invocations: r.n,
    rates: { routingMiss: (misses.get(r.skill) ?? 0) / r.n },
    toolCalls: calls.get(r.skill)?.all ?? 0,
    failedCalls: calls.get(r.skill)?.byTool ?? {},
    medianDurationMs: 0,
    medianTokens: 0,
    flags: [],
    worst: 0,
  }));
  flagRate(doorSkills, "routingMiss");
  return [...skills, ...doorSkills].filter((s) => s.flags.length > 0).sort((a, b) => b.flags.length - a.flags.length || a.skill.localeCompare(b.skill));
}

/**
 * Routing Misses per Front Door since `since`: a Front Door span followed in the same session, within 2
 * user turns, by an anchor of a different Front Door, with no Delegation in between (ADR 0015). A child span is
 * a Delegation, except that other Front Door itself when neither this span's skill nor a caller above it in the
 * turn declares it in `metadata.requires`: then the Front Door did not fit and handed the request on. A skill
 * whose `requires` is not known counts as declaring it. User turns are the prompts after the span up to that anchor, plus the anchor itself when it is a typed command,
 * since a typed command records no prompt.
 */
function routingMisses(db: Database, doors: Set<string>, since: number): Map<string, number> {
  const out = new Map<string, number>();
  if (doors.size === 0) return out;
  const list = JSON.stringify([...doors]);
  const rows = db
    .query(
      `SELECT d.skill_name AS skill,
              (SELECT COUNT(*) FROM prompt_fingerprints p WHERE p.session_id = d.session_id AND p.at > d.started_at AND p.at <= e.started_at)
                + (e.anchor_kind = 'typed_command') AS turns,
              EXISTS (SELECT 1 FROM skill_invocations c WHERE c.parent_invocation_id = d.invocation_id AND c.started_at <= e.started_at AND c.invocation_id != e.invocation_id)
                OR (e.parent_invocation_id = d.invocation_id AND EXISTS (
                  WITH RECURSIVE up(skill, parent) AS (
                    SELECT d.skill_name, d.parent_invocation_id
                    UNION SELECT p.skill_name, p.parent_invocation_id FROM up JOIN skill_invocations p ON p.invocation_id = up.parent)
                  SELECT 1 FROM up LEFT JOIN skill_registry r ON r.skill_name = up.skill
                  WHERE r.requires IS NULL OR instr(' ' || r.requires || ' ', ' ' || e.skill_name || ' ') > 0)) AS delegated
       FROM skill_invocations d
       JOIN skill_invocations e ON e.invocation_id = (
         SELECT n.invocation_id FROM skill_invocations n
         WHERE n.session_id = d.session_id AND n.skill_name != d.skill_name AND n.skill_name IN (SELECT value FROM json_each(?))
           AND (n.started_at > d.started_at OR (n.started_at = d.started_at AND n.seq > d.seq))
         ORDER BY n.started_at, n.seq LIMIT 1)
       WHERE d.started_at >= ? AND d.skill_name IN (SELECT value FROM json_each(?))`,
    )
    .all(list, since, list) as { skill: string; turns: number; delegated: number }[];
  for (const r of rows) if (r.turns <= 2 && !r.delegated) out.set(r.skill, (out.get(r.skill) ?? 0) + 1);
  return out;
}

/** Unused skills: the Plugin's own registered skills with no Invocation in `unusedDays`. */
export function unusedSkills(db: Database, cfg: QueryConfig, now = Date.now()): { skill: string; lastUsedAt: number | null }[] {
  const since = now - cfg.unusedDays * DAY;
  const rows = db
    .query(
      `SELECT r.skill_name AS skill, (SELECT MAX(started_at) FROM skill_invocations i WHERE i.skill_name = r.skill_name) AS lastUsedAt
       FROM skill_registry r ORDER BY r.skill_name`,
    )
    .all() as { skill: string; lastUsedAt: number | null }[];
  return rows.filter((r) => isOwnSkill(r.skill) && (r.lastUsedAt ?? 0) < since);
}

/**
 * Merge candidates: skill pairs invoked in the same session in most of their sessions. The share is
 * the sessions with both over the sessions of the less-used skill; each skill needs `mergeMinSpans` spans.
 * A pair joined by `parent_invocation_id`, directly or through a chain of parents, in more than half of the
 * sessions with both is skipped: a Delegation always co-occurs, so it is no merge signal (ADR 0015). A Front Door and
 * its own Internal Skill are always skipped, because rows from before the parent links hold no link. So are two skills
 * of which one declares the other in `metadata.requires`, and two Front Doors, which `authoring-reshape-skills` does not
 * merge. So is a skill that suggests Front Doors: the one that it suggests follows it by design.
 */
export function mergeCandidates(db: Database, cfg: QueryConfig): { a: string; b: string; share: number; together: number }[] {
  const rows = db.query("SELECT skill_name, session_id, COUNT(*) AS n FROM skill_invocations GROUP BY skill_name, session_id").all() as {
    skill_name: string;
    session_id: string;
    n: number;
  }[];
  const sessions = new Map<string, Set<string>>();
  const spans = new Map<string, number>();
  for (const r of rows) {
    (sessions.get(r.skill_name) ?? sessions.set(r.skill_name, new Set()).get(r.skill_name)!).add(r.session_id);
    spans.set(r.skill_name, (spans.get(r.skill_name) ?? 0) + r.n);
  }
  const key = (x: string, y: string) => (x < y ? `${x}\n${y}` : `${y}\n${x}`);
  const linked = new Map<string, Set<string>>();
  const all = db.query("SELECT invocation_id AS id, skill_name AS skill, session_id AS session, parent_invocation_id AS parent FROM skill_invocations").all() as {
    id: number;
    skill: string;
    session: string;
    parent: number | null;
  }[];
  const byId = new Map(all.map((r) => [r.id, r]));
  for (const c of all) {
    // Each ancestor once, so a cycle in bad data cannot loop.
    const seen = new Set<number>();
    for (let up = c.parent === null ? undefined : byId.get(c.parent); up && !seen.has(up.id); up = up.parent === null ? undefined : byId.get(up.parent)) {
      seen.add(up.id);
      const k = key(c.skill, up.skill);
      (linked.get(k) ?? linked.set(k, new Set()).get(k)!).add(c.session);
    }
  }
  const doorOf = new Map((db.query("SELECT skill_name AS skill, description FROM skill_registry").all() as { skill: string; description: string }[]).map((r) => [r.skill, internalTo(r.description)]));
  const guides = suggesters(db);
  const doors = frontDoors(db);
  const requires = new Map((db.query("SELECT skill_name AS skill, requires FROM skill_registry WHERE requires IS NOT NULL").all() as { skill: string; requires: string }[]).map((r) => [r.skill, new Set(r.requires.split(" "))]));
  const names = [...sessions.keys()].filter((s) => (spans.get(s) ?? 0) >= cfg.mergeMinSpans && !guides.has(s)).sort();
  const out: { a: string; b: string; share: number; together: number }[] = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = sessions.get(names[i]!)!;
      const b = sessions.get(names[j]!)!;
      if (doorOf.get(names[i]!) === names[j] || doorOf.get(names[j]!) === names[i]) continue;
      if (doors.has(names[i]!) && doors.has(names[j]!)) continue;
      if (requires.get(names[i]!)?.has(names[j]!) || requires.get(names[j]!)?.has(names[i]!)) continue;
      const together = [...a].filter((s) => b.has(s)).length;
      if ((linked.get(key(names[i]!, names[j]!))?.size ?? 0) * 2 > together) continue;
      const share = together / Math.min(a.size, b.size);
      if (share >= cfg.mergeCoInvocationShare) out.push({ a: names[i]!, b: names[j]!, share, together });
    }
  }
  return out.sort((x, y) => y.share - x.share);
}

/** Missed-trigger hotspots: skills with `missedTriggerMin` or more judged misses in the window, with the unjudged count. */
export function missedTriggerHotspots(db: Database, cfg: QueryConfig, now = Date.now()): { skill: string; misses: number; unjudged: number }[] {
  const since = now - cfg.missedTriggerWindowDays * DAY;
  return db
    .query(
      `SELECT candidate_skill AS skill, SUM(judge_verdict = 'plausible_miss') AS misses, SUM(judge_verdict = 'unjudged') AS unjudged
       FROM missed_trigger_candidates WHERE COALESCE(prompt_at, 0) >= ? GROUP BY candidate_skill HAVING misses >= ? ORDER BY misses DESC`,
    )
    .all(since, cfg.missedTriggerMin) as { skill: string; misses: number; unjudged: number }[];
}

/** Skills whose judged misses are too few for a hotspot, but would be enough if the judge confirmed the unjudged ones: nobody knows yet. */
export function undecidedMissedTriggers(db: Database, cfg: QueryConfig, now = Date.now()): string[] {
  const since = now - cfg.missedTriggerWindowDays * DAY;
  const rows = db
    .query(
      `SELECT candidate_skill AS skill, SUM(judge_verdict = 'plausible_miss') AS misses, SUM(judge_verdict IN ('plausible_miss', 'unjudged')) AS possible
       FROM missed_trigger_candidates WHERE COALESCE(prompt_at, 0) >= ? GROUP BY candidate_skill HAVING misses < ? AND possible >= ?`,
    )
    .all(since, cfg.missedTriggerMin, cfg.missedTriggerMin) as { skill: string }[];
  return rows.map((r) => r.skill);
}

/** Top uncovered workflows by session support. */
export function uncoveredWorkflows(db: Database, limit = 20): { pattern: string; sessions: number; occurrences: number; status: string }[] {
  return db
    .query(
      "SELECT pattern, support_sessions AS sessions, support_occurrences AS occurrences, status FROM uncovered_patterns ORDER BY support_sessions DESC, support_occurrences DESC LIMIT ?",
    )
    .all(limit) as { pattern: string; sessions: number; occurrences: number; status: string }[];
}

export const NAMED_QUERIES = ["weak-skills", "unused-skills", "merge-candidates", "missed-trigger-hotspots", "uncovered-workflows"] as const;
export type QueryName = (typeof NAMED_QUERIES)[number];

export function runQuery(db: Database, name: QueryName, cfg: QueryConfig, now = Date.now()): unknown[] {
  switch (name) {
    case "weak-skills":
      return weakSkills(db, cfg, now);
    case "unused-skills":
      return unusedSkills(db, cfg, now);
    case "merge-candidates":
      return mergeCandidates(db, cfg);
    case "missed-trigger-hotspots":
      return missedTriggerHotspots(db, cfg, now);
    case "uncovered-workflows":
      return uncoveredWorkflows(db);
  }
}

/**
 * The public boundary: what may reach the repo, a PR body or an issue. Only per-skill aggregates of the
 * Plugin's own skills pass, with whitelisted fields. Uncovered workflows never pass: they describe
 * the user's own work, and a Skill Suggestion leaves the Store only after a human review.
 */
export function toPublic(name: QueryName, rows: unknown[]): unknown[] {
  switch (name) {
    case "weak-skills":
      return (rows as WeakSkill[]).filter((r) => isOwnSkill(r.skill)).map(({ skill, invocations, rates, flags }) => ({ skill, invocations, rates, flags }));
    case "unused-skills":
      return (rows as { skill: string; lastUsedAt: number | null }[])
        .filter((r) => isOwnSkill(r.skill))
        .map((r) => ({ skill: r.skill, lastUsedDay: r.lastUsedAt ? new Date(r.lastUsedAt).toISOString().slice(0, 10) : null }));
    case "merge-candidates":
      return (rows as { a: string; b: string; share: number }[]).filter((r) => isOwnSkill(r.a) && isOwnSkill(r.b)).map(({ a, b, share }) => ({ a, b, share }));
    case "missed-trigger-hotspots":
      return (rows as { skill: string; misses: number; unjudged: number }[]).filter((r) => isOwnSkill(r.skill)).map(({ skill, misses, unjudged }) => ({ skill, misses, unjudged }));
    case "uncovered-workflows":
      throw new Error("uncovered-workflows never leaves the Store; a Skill Suggestion passes only after a human review");
  }
}

/**
 * A last check on anything bound for the repo: no session id, hash, Fingerprint or other plugin's
 * skill name from the Store may appear in it. Returns the values that break the boundary.
 */
export function boundaryViolations(db: Database, value: unknown): string[] {
  const text = JSON.stringify(value);
  const bad: string[] = [];
  const secrets = db
    .query(
      `SELECT session_id AS v FROM sessions UNION SELECT session_id FROM skill_invocations UNION SELECT session_id FROM invocation_tool_calls
       UNION SELECT session_id FROM missed_trigger_candidates UNION SELECT turn_fingerprint FROM missed_trigger_candidates
       UNION SELECT cwd_hash FROM sessions UNION SELECT git_branch_hash FROM sessions
       UNION SELECT fingerprint FROM prompt_fingerprints UNION SELECT source FROM transcript_ingest_state
       UNION SELECT skill_name FROM skill_registry UNION SELECT skill_name FROM skill_invocations`,
    )
    .all() as { v: string | null }[];
  for (const { v } of secrets) {
    if (!v || isOwnSkill(v)) continue;
    if (text.includes(JSON.stringify(v))) bad.push(v);
  }
  return bad;
}
