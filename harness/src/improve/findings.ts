import type { Database } from "bun:sqlite";
import { mergeCandidates, missedTriggerHotspots, type QueryConfig, undecidedMissedTriggers, unusedSkills, weakSkills } from "../store/queries";
import { isOwnSkill, OWN_PLUGIN } from "../store/registry";

/** Finding kinds, in harm-first priority order (spec section 10.2). */
export const KINDS = ["regression", "missed-trigger", "weak", "over-budget", "merge", "unused"] as const;
export type FindingKind = (typeof KINDS)[number];

export interface Finding {
  /** The bare skill name, as in the plugin folder. A merge Finding names its pair as `a+b`. */
  skill: string;
  kind: FindingKind;
  query: string;
  threshold: string;
  /** The measured value; higher is worse for every kind. */
  value: number;
  /** How far the value is over the threshold, for priority within a kind. */
  gap: number;
  /** Public, day-level aggregates for this skill only. */
  evidence: Record<string, unknown>;
}

const DAY = 86_400_000;
const bare = (s: string) => s.slice(s.indexOf(":") + 1);

export interface DetectOptions {
  config: QueryConfig;
  now?: number;
  /** When each own skill first existed (unix ms), for the unused Finding's age rule. */
  skillBornAt?: (skill: string) => number | undefined;
  /** Own skills with size or prose-metric lint warnings, with the rule IDs. */
  overBudget?: { skill: string; rules: string[] }[];
}

/** The Findings for the Plugin's own skills, from the named queries, CI regressions and lint. */
export function detectFindings(db: Database, opts: DetectOptions): Finding[] {
  const cfg = opts.config;
  const now = opts.now ?? Date.now();
  const out: Finding[] = [];

  // A confirmed regression from an imported Eval report: the latest run of each skill that has a Verdict. An older report can be imported later.
  const regressions = db
    .query(
      `SELECT r.skill, AVG(r.score) AS mean, COUNT(*) AS cases, SUM(r.passed) AS passed, MAX(e.started_at) AS at
       FROM eval_results r JOIN eval_runs e ON e.id = r.eval_run_id
       WHERE r.verdict = 'confirmed' AND e.id = (SELECT e2.id FROM eval_runs e2 JOIN eval_results r2 ON r2.eval_run_id = e2.id
         WHERE r2.skill = r.skill AND r2.verdict IS NOT NULL ORDER BY e2.started_at DESC, e2.id DESC LIMIT 1)
       GROUP BY r.skill`,
    )
    .all() as { skill: string; mean: number; cases: number; passed: number; at: number }[];
  for (const r of regressions) {
    out.push({
      skill: bare(r.skill), kind: "regression", query: "eval verdict", threshold: "Verdict confirmed", value: 1 - r.mean, gap: 1 - r.mean,
      evidence: { day: new Date(r.at).toISOString().slice(0, 10), meanScore: round(r.mean), cases: r.cases, passedCases: r.passed },
    });
  }

  for (const h of missedTriggerHotspots(db, cfg, now).filter((h) => isOwnSkill(h.skill))) {
    out.push({
      skill: bare(h.skill), kind: "missed-trigger", query: "missed-trigger-hotspots", threshold: `${cfg.missedTriggerMin} or more judged misses in ${cfg.missedTriggerWindowDays} days`,
      value: h.misses, gap: h.misses - cfg.missedTriggerMin, evidence: { misses: h.misses, unjudged: h.unjudged, windowDays: cfg.missedTriggerWindowDays },
    });
  }

  for (const w of weakSkills(db, cfg, now).filter((w) => isOwnSkill(w.skill))) {
    out.push({
      skill: bare(w.skill), kind: "weak", query: "weak-skills", threshold: `a rate at ${cfg.weakRateMultiple}x the Plugin median, with ${cfg.weakMinInvocations} or more Invocations in ${cfg.weakWindowDays} days`,
      value: round(w.worst), gap: round(w.worst - cfg.weakRateMultiple),
      evidence: { invocations: w.invocations, flags: w.flags, rates: Object.fromEntries(Object.entries(w.rates).map(([k, v]) => [k, round(v)])), toolCalls: w.toolCalls, failedCalls: w.failedCalls, windowDays: cfg.weakWindowDays },
    });
  }

  for (const o of opts.overBudget ?? []) {
    out.push({ skill: o.skill, kind: "over-budget", query: "lint", threshold: "no size or prose-metric warning", value: o.rules.length, gap: o.rules.length, evidence: { rules: o.rules } });
  }

  for (const m of mergeCandidates(db, cfg).filter((m) => isOwnSkill(m.a) && isOwnSkill(m.b))) {
    out.push({
      skill: `${bare(m.a)}+${bare(m.b)}`, kind: "merge", query: "merge-candidates", threshold: `${Math.round(cfg.mergeCoInvocationShare * 100)}% co-invocation with ${cfg.mergeMinSpans} or more spans`,
      value: round(m.share), gap: round(m.share - cfg.mergeCoInvocationShare), evidence: { share: round(m.share), sessionsTogether: m.together },
    });
  }

  for (const u of unusedSkills(db, cfg, now)) {
    const born = opts.skillBornAt?.(bare(u.skill));
    if (born === undefined || now - born < cfg.unusedDays * DAY) continue;
    const idle = Math.floor((now - Math.max(u.lastUsedAt ?? 0, born)) / DAY);
    out.push({
      skill: bare(u.skill), kind: "unused", query: "unused-skills", threshold: `0 Invocations in ${cfg.unusedDays} days, for a skill older than ${cfg.unusedDays} days`,
      value: idle, gap: idle - cfg.unusedDays, evidence: { daysWithoutInvocation: idle, lastUsedDay: u.lastUsedAt ? new Date(u.lastUsedAt).toISOString().slice(0, 10) : null },
    });
  }
  return out;
}

const round = (x: number) => Math.round(x * 1000) / 1000;

/** Harm first, in the order of the fix map; within a kind, the largest gap first. */
export function byPriority(a: Pick<Finding, "kind" | "gap">, b: Pick<Finding, "kind" | "gap">): number {
  return KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.gap - a.gap;
}

/** The suppression key the PR footer shows. */
export const suppressionKey = (skill: string, kind: string, contentHash: string) => `${skill} ${kind} ${contentHash.slice(0, 12)}`;

/**
 * True when memory holds a rejected or failed attempt at this Finding for the same content, and the
 * metric is not yet 50% worse (`resurfaceWorsening`) than it was then.
 */
export function suppressed(db: Database, f: Pick<Finding, "skill" | "kind" | "value">, contentHash: string, worsening: number): boolean {
  const rows = db.query("SELECT value FROM finding_memory WHERE skill = ? AND kind = ? AND content_hash = ?").all(f.skill, f.kind, contentHash) as { value: number }[];
  return rows.some((r) => f.value < r.value * (1 + worsening));
}

export function remember(db: Database, f: { skill: string; kind: string; value: number }, contentHash: string, outcome: "rejected" | "failed", now = Date.now()): void {
  db.query("INSERT INTO finding_memory (skill, kind, content_hash, value, outcome, at) VALUES (?, ?, ?, ?, ?, ?)").run(f.skill, f.kind, contentHash, f.value, outcome, now);
}

export interface FailedFinding {
  id: number;
  skill: string;
  kind: string;
  value: number;
  note: string | null;
  updated_at: number;
  /** The cap that it did not fit in, when that is why it was set aside. */
  capUsd?: number;
  /** The newest later row for the same skill and kind: the Finding came back by itself. */
  later?: { id: number; status: string };
}

/** The Findings that were set aside, because their fix failed its gate or did not fit the cap, newest first. */
export function failedFindings(db: Database): FailedFinding[] {
  const later = db.query("SELECT id, status FROM proposals WHERE skill = ? AND kind = ? AND id > ? ORDER BY id DESC LIMIT 1");
  return (db.query("SELECT id, skill, kind, value, note, updated_at, cap_usd FROM proposals WHERE status = 'failed' ORDER BY updated_at DESC, id DESC").all() as (FailedFinding & { cap_usd: number | null })[]).map(({ cap_usd, ...f }) => ({
    ...f,
    ...(cap_usd ? { capUsd: cap_usd } : {}),
    later: (later.get(f.skill, f.kind, f.id) as { id: number; status: string } | null) ?? undefined,
  }));
}

/** Puts a failed Finding back in the queue and forgets its failed attempts, a cap that it did not fit in included. What a person rejected stays in memory. */
export function retryFailed(db: Database, id: number, now = Date.now()): { ok: true; skill: string; kind: string } | { ok: false; reason: string } {
  const row = db.query("SELECT skill, kind, status FROM proposals WHERE id = ?").get(id) as { skill: string; kind: string; status: string } | null;
  if (!row) return { ok: false, reason: `there is no Finding #${id}` };
  if (row.status !== "failed") return { ok: false, reason: `#${id} is ${row.status}, not failed` };
  const open = db.query("SELECT id, status FROM proposals WHERE skill = ? AND kind = ? AND status IN ('queued', 'proposed')").get(row.skill, row.kind) as { id: number; status: string } | null;
  if (open) return { ok: false, reason: `the Finding already came back as #${open.id}, which is ${open.status}` };
  db.transaction(() => {
    db.query("DELETE FROM finding_memory WHERE skill = ? AND kind = ? AND outcome = 'failed'").run(row.skill, row.kind);
    db.query("UPDATE proposals SET status = 'queued', cap_usd = 0, updated_at = ? WHERE id = ?").run(now, id);
  })();
  return { ok: true, skill: row.skill, kind: row.kind };
}

/**
 * Puts the Findings back in the queue that did not fit a lower cap than this one. Run it before the detection, which
 * closes those that no longer hold. They keep the cap that they did not fit in, so a later run with that cap sets them aside again.
 */
export function retryWithCap(db: Database, capUsd: number, now = Date.now()): void {
  const rows = db
    .query(
      `SELECT id, skill, kind, content_hash FROM proposals p WHERE status = 'failed' AND cap_usd > 0 AND cap_usd < ?
       AND NOT EXISTS (SELECT 1 FROM proposals l WHERE l.skill = p.skill AND l.kind = p.kind AND l.id > p.id)`,
    )
    .all(capUsd) as { id: number; skill: string; kind: string; content_hash: string }[];
  db.transaction(() => {
    for (const r of rows) {
      db.query("DELETE FROM finding_memory WHERE skill = ? AND kind = ? AND content_hash = ? AND outcome = 'failed'").run(r.skill, r.kind, r.content_hash);
      db.query("UPDATE proposals SET status = 'queued', updated_at = ? WHERE id = ?").run(now, r.id);
    }
  })();
}

/**
 * The bare names of the skills whose missed-trigger Finding cannot be settled before the judge runs. The automatic
 * pass runs no judge, so confirmed misses age out of the window while new candidates wait for a verdict.
 */
export const undecided = (db: Database, cfg: QueryConfig, now = Date.now()) => new Set(undecidedMissedTriggers(db, cfg, now).filter(isOwnSkill).map(bare));

export interface QueueResult {
  queued: number;
  updated: number;
  suppressed: number;
  /** Queued rows that left the queue, because their Finding no longer meets its limit. */
  closed: { skill: string; kind: string; reason: string }[];
}

/**
 * Puts each Finding in the `proposals` queue: one row per (skill, kind) that is not yet open or
 * resolved. A suppressed Finding is skipped. `contentHash` gives a skill's current SKILL.md hash.
 * `findings` is everything that detection reports now, so a queued row that is not in it no longer meets its
 * limit: it becomes `closed`, with the reason in its note. If the Finding comes back, it gets a new row.
 * A Finding about a skill that no longer `exists` is left out, and closes the same way. A queued missed trigger of a
 * skill in `waiting` stays as it is, because its unjudged candidates could still meet the limit (see `undecided`).
 */
export function queueFindings(db: Database, findings: Finding[], contentHash: (skill: string) => string, worsening: number, now = Date.now(), exists: (skill: string) => boolean = () => true, waiting: ReadonlySet<string> = new Set()): QueueResult {
  const r: QueueResult = { queued: 0, updated: 0, suppressed: 0, closed: [] };
  const gone = (pair: string) => pair.split("+").filter((s) => !exists(s));
  const current = findings.filter((f) => gone(f.skill).length === 0);
  const still = new Set(current.map((f) => `${f.kind} ${f.skill}`));
  const open = db.query("SELECT id, status FROM proposals WHERE skill = ? AND kind = ? AND status IN ('queued', 'proposed')");
  const insert = db.query(
    `INSERT INTO proposals (skill, finding, kind, query, threshold, value, gap, evidence, content_hash, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
  );
  const update = db.query("UPDATE proposals SET value = ?, gap = ?, evidence = ?, content_hash = ?, updated_at = ? WHERE id = ?");
  const close = db.query("UPDATE proposals SET status = 'closed', note = ?, updated_at = ? WHERE id = ?");
  // The write lock comes before the first read: SQLite refuses a write at once when another process wrote since that read.
  db.transaction(() => {
    const queued = db.query("SELECT id, skill, kind, threshold, value FROM proposals WHERE status = 'queued' ORDER BY id").all() as { id: number; skill: string; kind: string; threshold: string; value: number }[];
    for (const q of queued.filter((q) => !still.has(`${q.kind} ${q.skill}`))) {
      const missing = gone(q.skill);
      if (missing.length === 0 && q.kind === "missed-trigger" && waiting.has(q.skill)) continue;
      const reason = missing.length ? `there is no skill ${missing.join(" or ")} any more` : `it no longer meets its limit (${q.threshold}); the last value was ${q.value}`;
      close.run(reason, now, q.id);
      r.closed.push({ skill: q.skill, kind: q.kind, reason });
    }
    for (const f of current) {
      const hash = contentHash(f.skill);
      if (suppressed(db, f, hash, worsening)) {
        r.suppressed++;
        continue;
      }
      const row = open.get(f.skill, f.kind) as { id: number; status: string } | null;
      if (row?.status === "proposed") continue;
      if (row) {
        update.run(f.value, f.gap, JSON.stringify(f.evidence), hash, now, row.id);
        r.updated++;
      } else {
        insert.run(f.skill, `${f.kind}: ${f.query}`, f.kind, f.query, f.threshold, f.value, f.gap, JSON.stringify(f.evidence), hash, now, now);
        r.queued++;
      }
    }
  }).immediate();
  return r;
}

export { OWN_PLUGIN };
