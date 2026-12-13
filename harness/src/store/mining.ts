import type { Database } from "bun:sqlite";

export interface MiningConfig {
  minSessions: number;
  minDays: number;
  minProjects: number;
}

/** Tools that carry no workflow meaning on their own. */
const NOISE = new Set(["Skill", "ToolSearch", "TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "TaskGet"]);
const MIN_LEN = 3;
const MAX_LEN = 6;

/**
 * Mines tool sequences outside every Invocation for contiguous patterns that recur across sessions,
 * days and projects. Repeats of one tool collapse to one step. A pattern is dropped when a longer
 * pattern that holds it has the same session support. Returns the patterns kept.
 */
export function mineWorkflows(db: Database, cfg: MiningConfig): { pattern: string; sessions: number; occurrences: number }[] {
  const calls = db
    .query(
      `SELECT c.source, c.session_id, c.tool_name, c.at, COALESCE(s.cwd_hash, c.session_id) AS project
       FROM invocation_tool_calls c LEFT JOIN sessions s ON s.session_id = c.session_id
       WHERE c.invocation_id IS NULL ORDER BY c.source, c.seq`,
    )
    .all() as { source: string; session_id: string; tool_name: string; at: number; project: string }[];
  const seqs = new Map<string, typeof calls>();
  for (const c of calls) {
    if (NOISE.has(c.tool_name)) continue;
    const s = seqs.get(c.source) ?? seqs.set(c.source, []).get(c.source)!;
    if (s.at(-1)?.tool_name !== c.tool_name) s.push(c);
  }
  type Stat = { sessions: Set<string>; days: Set<string>; projects: Set<string>; occurrences: number; first: number; last: number };
  const stats = new Map<string, Stat>();
  for (const s of seqs.values()) {
    for (let n = MIN_LEN; n <= MAX_LEN; n++) {
      for (let i = 0; i + n <= s.length; i++) {
        const win = s.slice(i, i + n);
        const key = win.map((c) => c.tool_name).join(",");
        const st = stats.get(key) ?? stats.set(key, { sessions: new Set(), days: new Set(), projects: new Set(), occurrences: 0, first: Infinity, last: 0 }).get(key)!;
        st.sessions.add(win[0]!.session_id);
        st.days.add(new Date(win[0]!.at).toISOString().slice(0, 10));
        st.projects.add(win[0]!.project);
        st.occurrences++;
        st.first = Math.min(st.first, win[0]!.at);
        st.last = Math.max(st.last, win[0]!.at);
      }
    }
  }
  const frequent = [...stats].filter(([, s]) => s.sessions.size >= cfg.minSessions && s.days.size >= cfg.minDays && s.projects.size >= cfg.minProjects);
  const closed = frequent.filter(([p, s]) => !frequent.some(([q, t]) => q !== p && q.length > p.length && `,${q},`.includes(`,${p},`) && t.sessions.size === s.sessions.size));
  db.transaction(() => {
    db.run("DELETE FROM uncovered_patterns WHERE status = 'candidate'");
    const known = new Set((db.query("SELECT pattern FROM uncovered_patterns").all() as { pattern: string }[]).map((r) => r.pattern));
    const ins = db.query(
      "INSERT INTO uncovered_patterns (pattern, support_sessions, support_occurrences, first_seen_at, last_seen_at) VALUES (?, ?, ?, ?, ?)",
    );
    const upd = db.query("UPDATE uncovered_patterns SET support_sessions = ?, support_occurrences = ?, last_seen_at = ? WHERE pattern = ?");
    for (const [p, s] of closed) {
      if (known.has(p)) upd.run(s.sessions.size, s.occurrences, s.last, p);
      else ins.run(p, s.sessions.size, s.occurrences, s.first, s.last);
    }
  })();
  return closed.map(([pattern, s]) => ({ pattern, sessions: s.sessions.size, occurrences: s.occurrences })).sort((a, b) => b.sessions - a.sessions);
}
