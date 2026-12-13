import type { Database } from "bun:sqlite";

export const median = (xs: number[]): number => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Rebuilds skill_metrics_daily from the Invocations: a plain GROUP BY, cheap at one user's volume. */
export function rollup(db: Database): number {
  const rows = db
    .query(
      `SELECT skill_name, date(started_at / 1000, 'unixepoch') AS day, outcome, correction_count, duration_ms,
              input_tokens + output_tokens AS tokens, session_id
       FROM skill_invocations`,
    )
    .all() as { skill_name: string; day: string; outcome: string; correction_count: number; duration_ms: number; tokens: number; session_id: string }[];
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = `${r.skill_name}\u0000${r.day}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  db.transaction(() => {
    db.run("DELETE FROM skill_metrics_daily");
    const ins = db.query(
      `INSERT INTO skill_metrics_daily (skill_name, day, invocations, successes, errors, denials, interrupts, corrections, median_duration_ms, total_tokens, distinct_sessions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const g of groups.values()) {
      const count = (o: string) => g.filter((r) => r.outcome === o).length;
      ins.run(
        g[0]!.skill_name, g[0]!.day, g.length, count("success"), count("error"), count("denied"), count("interrupted"),
        g.filter((r) => r.correction_count > 0).length, Math.round(median(g.map((r) => r.duration_ms))),
        g.reduce((n, r) => n + r.tokens, 0), new Set(g.map((r) => r.session_id)).size,
      );
    }
  })();
  return groups.size;
}
