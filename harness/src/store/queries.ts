import type { Database } from "bun:sqlite";
import { median } from "./rollup";
import { frontDoors, isOwnSkill } from "./registry";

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
const RATES = ["error", "denial", "interrupt", "correction", "retry"] as const;

export interface WeakSkill {
  skill: string;
  invocations: number;
  rates: Record<(typeof RATES)[number], number>;
  medianDurationMs: number;
  medianTokens: number;
  /** What is above the multiple of the Plugin median: a rate name, "duration" or "tokens". */
  flags: string[];
  /** The largest value over its Plugin median among the flags: the Finding's size. */
  worst: number;
}

/**
 * Weak skills: error, denial, interrupt, correction and retry rates above `weakRateMultiple` x the
 * Plugin median, plus duration and token outliers, over `weakWindowDays`. A median of 0 is
 * floored at one event in `weakMinInvocations`, so one stray error does not flag a skill. Front Doors are
 * left out of the medians and the flags: their spans close as soon as they Delegate (ADR 0015).
 */
export function weakSkills(db: Database, cfg: QueryConfig, now = Date.now()): WeakSkill[] {
  const since = now - cfg.weakWindowDays * DAY;
  const rows = db
    .query(
      `SELECT i.skill_name AS skill, COUNT(*) AS n,
              SUM(i.outcome = 'error') AS error, SUM(i.denial_count > 0) AS denial, SUM(i.outcome = 'interrupted') AS interrupt,
              SUM(i.correction_count > 0) AS correction,
              (SELECT COUNT(*) FROM feedback_events f JOIN skill_invocations j ON j.invocation_id = f.invocation_id
                WHERE f.kind = 'retry' AND j.skill_name = i.skill_name AND j.started_at >= ?) AS retry
       FROM skill_invocations i WHERE i.started_at >= ? GROUP BY i.skill_name HAVING n >= ?`,
    )
    .all(since, since, cfg.weakMinInvocations) as ({ skill: string; n: number } & Record<(typeof RATES)[number], number>)[];
  const doors = frontDoors(db);
  const per = db.query("SELECT duration_ms, input_tokens + output_tokens AS tokens FROM skill_invocations WHERE skill_name = ? AND started_at >= ?");
  const skills = rows.filter((r) => !doors.has(r.skill)).map((r) => {
    const spans = per.all(r.skill, since) as { duration_ms: number; tokens: number }[];
    return {
      skill: r.skill,
      invocations: r.n,
      rates: Object.fromEntries(RATES.map((k) => [k, r[k] / r.n])) as WeakSkill["rates"],
      medianDurationMs: median(spans.map((s) => s.duration_ms)),
      medianTokens: median(spans.map((s) => s.tokens)),
      flags: [] as string[],
      worst: 0,
    };
  });
  const floor = 1 / cfg.weakMinInvocations;
  for (const k of RATES) {
    const m = Math.max(median(skills.map((s) => s.rates[k])), floor);
    for (const s of skills)
      if (s.rates[k] > cfg.weakRateMultiple * m) {
        s.flags.push(k);
        s.worst = Math.max(s.worst, s.rates[k] / m);
      }
  }
  for (const [flag, get] of [["duration", (s: WeakSkill) => s.medianDurationMs], ["tokens", (s: WeakSkill) => s.medianTokens]] as const) {
    const m = median(skills.map(get));
    for (const s of skills)
      if (m > 0 && get(s) > cfg.weakRateMultiple * m) {
        s.flags.push(flag);
        s.worst = Math.max(s.worst, get(s) / m);
      }
  }
  return skills.filter((s) => s.flags.length > 0).sort((a, b) => b.flags.length - a.flags.length || a.skill.localeCompare(b.skill));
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
 * A pair joined by `parent_invocation_id` in more than half of the sessions with both is skipped: a
 * Delegation always co-occurs, so it is no merge signal (ADR 0015).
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
  const links = db.query(
    "SELECT c.skill_name AS child, p.skill_name AS parent, c.session_id AS session FROM skill_invocations c JOIN skill_invocations p ON p.invocation_id = c.parent_invocation_id",
  ).all() as { child: string; parent: string; session: string }[];
  for (const l of links) {
    const k = key(l.child, l.parent);
    (linked.get(k) ?? linked.set(k, new Set()).get(k)!).add(l.session);
  }
  const names = [...sessions.keys()].filter((s) => (spans.get(s) ?? 0) >= cfg.mergeMinSpans).sort();
  const out: { a: string; b: string; share: number; together: number }[] = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = sessions.get(names[i]!)!;
      const b = sessions.get(names[j]!)!;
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
