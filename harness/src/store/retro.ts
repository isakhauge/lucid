import type { Database } from "bun:sqlite";
import type { Prices } from "../core/config";
import { costUsd, type Usage, USAGE_COLUMNS } from "./cost";
import { isOwnSkill, OWN_PLUGIN } from "./registry";
import { median } from "./rollup";

export interface RetroOptions {
  days: number;
  /** One skill, with its namespace. */
  skill?: string;
  /** With fewer uses than this, a skill gets no median and no place in an order: chance decides too much. */
  minUses: number;
  prices: Prices;
  now?: number;
}

export interface RetroSkill {
  skill: string;
  uses: number;
  /** With the helper agents that its uses started. */
  estimatedUsd: number;
  /** Uses whose cost is not in `estimatedUsd`, or only in part. */
  unpriced: number;
  waitMs: number;
  /** Uses that were interrupted, or in which a call was refused. */
  stopped: number;
  good: number;
  bad: number;
  /** Only with `minUses` uses or more. */
  medianWorkMs?: number;
}

/** What the Store knows of the Plugin's own skills in a period. It names no other skill, and holds no id and no hash. */
export interface Retro {
  from: number;
  to: number;
  /** The first use of an own skill that the Store holds, of any period. */
  firstUse?: number;
  skill?: string;
  minUses: number;
  uses: number;
  sessions: number;
  estimatedUsd: number;
  /** The part of `estimatedUsd` that the helper agents used. */
  helperUsd: number;
  unpriced: number;
  /** What the Evals of the period cost by their own reports. Missing with one skill: an Eval run has no cost per skill. */
  evalUsd?: number;
  workMs: number;
  waitUserMs: number;
  waitBackgroundMs: number;
  /** Uses that an older Harness version recorded. Their tokens can count too high and their waiting time is not known, so only their count is shown. */
  old: number;
  models: Record<string, number>;
  /** Uses with no one model: no reply of their own, or replies of several. */
  noModel: number;
  versions: Record<string, number>;
  good: number;
  bad: number;
  /** Skills with `minUses` uses or more, highest cost first. */
  skills: RetroSkill[];
  /** The others, by name. */
  tooFew: RetroSkill[];
  missed: { skill: string; misses: number }[];
  unjudgedMisses: number;
}

type Use = Usage & {
  id: number;
  skill: string;
  session: string;
  model: string | null;
  version: string | null;
  stopped: number;
  duration: number;
  waitUser: number;
  waitBackground: number;
  current: number;
  rating: "good" | "bad" | null;
};

const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);

const tally = (xs: (string | null)[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const x of xs) if (x !== null) out[x] = (out[x] ?? 0) + 1;
  return out;
};

export function retro(db: Database, opts: RetroOptions): Retro {
  const to = opts.now ?? Date.now();
  const from = to - opts.days * 86_400_000;
  const shown = (skill: string) => isOwnSkill(skill) && (!opts.skill || skill === opts.skill);
  const uses = (
    db
      .query(
        `SELECT invocation_id AS id, skill_name AS skill, session_id AS session, model, plugin_version AS version, ${USAGE_COLUMNS},
                outcome IN ('interrupted', 'denied') AS stopped, duration_ms AS duration, COALESCE(wait_user_ms, 0) AS waitUser, COALESCE(wait_background_ms, 0) AS waitBackground,
                EXISTS (SELECT 1 FROM transcript_ingest_state s WHERE s.source = i.source AND s.read_hash = s.content_hash) AS current,
                (SELECT kind FROM feedback_events f WHERE f.invocation_id = i.invocation_id AND kind IN ('good', 'bad') ORDER BY f.id DESC LIMIT 1) AS rating
         FROM skill_invocations i WHERE started_at >= ? AND started_at <= ? ORDER BY started_at, invocation_id`,
      )
      .all(from, to) as Use[]
  ).filter((u) => shown(u.skill));
  const helpers = new Map<number, (Usage & { model: string | null })[]>();
  for (const h of db.query(`SELECT l.parent_invocation_id AS use, h.model, ${USAGE_COLUMNS} FROM helper_usage h JOIN subagent_links l USING (agent_id)`).all() as (Usage & { use: number; model: string | null })[])
    (helpers.get(h.use) ?? helpers.set(h.use, []).get(h.use)!).push(h);

  const costs = new Map(
    uses.map((u) => {
      const own = u.current ? costUsd(opts.prices, u.model, u) : undefined;
      const helped = (helpers.get(u.id) ?? []).map((h) => costUsd(opts.prices, h.model, h));
      return [u.id, { own: own ?? 0, helper: sum(helped, (usd) => usd ?? 0), known: own !== undefined && !helped.includes(undefined) }];
    }),
  );
  const cost = (u: Use) => costs.get(u.id)!;
  const work = (u: Use) => u.duration - u.waitUser - u.waitBackground;
  const rated = (us: Use[], kind: Use["rating"]) => us.filter((u) => u.rating === kind).length;
  const skills = [...Map.groupBy(uses, (u) => u.skill)].map(([skill, us]): RetroSkill => {
    const timed = us.filter((u) => u.current);
    return {
      skill,
      uses: us.length,
      estimatedUsd: sum(us, (u) => cost(u).own + cost(u).helper),
      unpriced: us.filter((u) => !cost(u).known).length,
      waitMs: sum(timed, (u) => u.waitUser + u.waitBackground),
      stopped: us.filter((u) => u.stopped).length,
      good: rated(us, "good"),
      bad: rated(us, "bad"),
      ...(timed.length >= opts.minUses ? { medianWorkMs: median(timed.map(work)) } : {}),
    };
  });
  const missed = (
    db
      .query(
        `SELECT candidate_skill AS skill, SUM(judge_verdict = 'plausible_miss') AS misses, SUM(judge_verdict = 'unjudged') AS unjudged
         FROM missed_trigger_candidates WHERE prompt_at >= ? AND prompt_at <= ? GROUP BY candidate_skill ORDER BY candidate_skill`,
      )
      .all(from, to) as { skill: string; misses: number; unjudged: number }[]
  ).filter((m) => shown(m.skill));
  const first = (db.query("SELECT skill_name AS skill, MIN(started_at) AS at FROM skill_invocations GROUP BY skill_name").all() as { skill: string; at: number }[]).filter((f) => shown(f.skill));
  const timed = uses.filter((u) => u.current);

  return {
    from,
    to,
    ...(first.length ? { firstUse: Math.min(...first.map((f) => f.at)) } : {}),
    ...(opts.skill ? { skill: opts.skill } : {}),
    minUses: opts.minUses,
    uses: uses.length,
    sessions: new Set(uses.map((u) => u.session)).size,
    estimatedUsd: sum(uses, (u) => cost(u).own + cost(u).helper),
    helperUsd: sum(uses, (u) => cost(u).helper),
    unpriced: uses.filter((u) => !cost(u).known).length,
    ...(opts.skill ? {} : { evalUsd: (db.query("SELECT COALESCE(SUM(spent_usd), 0) AS usd FROM eval_runs WHERE started_at >= ? AND started_at <= ?").get(from, to) as { usd: number }).usd }),
    workMs: sum(timed, work),
    waitUserMs: sum(timed, (u) => u.waitUser),
    waitBackgroundMs: sum(timed, (u) => u.waitBackground),
    old: uses.length - timed.length,
    models: tally(uses.map((u) => u.model)),
    noModel: uses.filter((u) => u.model === null).length,
    versions: tally(uses.map((u) => u.version)),
    good: rated(uses, "good"),
    bad: rated(uses, "bad"),
    skills: skills.filter((s) => s.uses >= opts.minUses).sort((a, b) => b.estimatedUsd - a.estimatedUsd || a.skill.localeCompare(b.skill)),
    tooFew: skills.filter((s) => s.uses < opts.minUses).sort((a, b) => a.skill.localeCompare(b.skill)),
    missed: missed.filter((m) => m.misses > 0).map(({ skill, misses }) => ({ skill, misses })),
    unjudgedMisses: sum(missed, (m) => m.unjudged),
  };
}

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const usd = (n: number) => `$${n.toFixed(2)}`;
const hours = (ms: number) => `${(ms / 3_600_000).toFixed(1)} h`;
/** A time in the unit that fits it, for one skill: seconds, minutes or hours. */
const time = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : ms < 3_600_000 ? `${(ms / 60_000).toFixed(1)} min` : hours(ms));
const bare = (skill: string) => skill.slice(OWN_PLUGIN.length + 1);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const counts = (r: Record<string, number>, name = (k: string) => k) => Object.entries(r).map(([k, n]) => `${name(k)} ${n}`);

/** Lines up the columns: the first to the left, the others to the right. */
function table(rows: string[][]): string[] {
  const width = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows.map((r) => r.map((c, i) => (i === 0 ? c.padEnd(width[i]!) : c.padStart(width[i]!))).join("   "));
}

export function formatRetro(r: Retro): string {
  const title = `Lucid retro${r.skill ? ` of ${bare(r.skill)}` : ""}, ${day(r.from)} to ${day(r.to)}${r.firstUse && r.firstUse > r.from ? ` (first use recorded: ${day(r.firstUse)})` : ""}`;
  const all = [...r.skills, ...r.tooFew];
  const starts = r.missed.map((m) => `${bare(m.skill)} ${m.misses}`).join(", ") || "none";
  const missed = ["", "MISSED STARTS (a model judged them, so each is an estimate)", `${starts}. Not judged yet: ${r.unjudgedMisses}.`];
  if (r.uses === 0) return [title, "", "No use of a Lucid skill is recorded in this period.", ...(r.missed.length || r.unjudgedMisses ? missed : [])].join("\n");
  const waiting = r.waitUserMs + r.waitBackgroundMs;
  const out = [
    title,
    "",
    `${count(r.uses, "use")} of ${count(all.length, "skill")} in ${count(r.sessions, "session")}`,
    `Cost      about ${usd(r.estimatedUsd)}, an estimate from the tokens and the prices in harness/config.json${r.helperUsd ? `; ${usd(r.helperUsd)} of it for helper agents` : ""}`,
    ...(r.unpriced ? [`          ${count(r.unpriced, "use")} ${r.unpriced === 1 ? "is" : "are"} not in it, or only in part: no price for the model, several models, or an old record`] : []),
    ...(r.evalUsd ? [`Evals     ${usd(r.evalUsd)} by their own reports, not in the cost above`] : []),
    `Time      about ${hours(r.workMs + waiting)} = ${hours(r.workMs)} work + ${hours(r.waitUserMs)} waiting for you + ${hours(r.waitBackgroundMs)} waiting for checks or helpers`,
    `Models    ${[...counts(r.models, (m) => m.replace(/^claude-/, "")), ...(r.noModel ? [`none or several ${r.noModel}`] : [])].join(", ")}`,
    ...(Object.keys(r.versions).length ? [`Versions  ${counts(r.versions, (v) => (v === "unversioned" ? "checkout" : v)).join(", ")}`] : []),
    `Ratings   ${r.good} good, ${r.bad} bad, ${r.uses - r.good - r.bad} not rated`,
  ];
  if (r.old) out.push("", `An older Harness version recorded ${count(r.old, "use")}. Their cost and time are left out, because their tokens can count too high. To correct them while their transcripts exist: bun run harness store repair`);
  if (r.skills.length)
    out.push(
      "",
      ...table([
        [`HIGHEST COST, of the skills with ${r.minUses} uses or more`, "uses", "cost", "work per use", "waiting", "stopped", "good / bad"],
        ...r.skills.map((s) => [bare(s.skill), String(s.uses), usd(s.estimatedUsd), s.medianWorkMs === undefined ? "-" : time(s.medianWorkMs), time(s.waitMs), String(s.stopped), `${s.good} / ${s.bad}`]),
      ]),
      "The order says what a skill cost, not how good it is. Work per use is the median.",
    );
  if (r.tooFew.length)
    out.push(
      "",
      ...table([["TOO FEW TO JUDGE, by name", "uses", "cost", "stopped", "good / bad"], ...r.tooFew.map((s) => [bare(s.skill), String(s.uses), usd(s.estimatedUsd), String(s.stopped), `${s.good} / ${s.bad}`])]),
      `${r.tooFew.length} of ${count(all.length, "skill")} ${r.tooFew.length === 1 ? "has" : "have"} fewer than ${r.minUses} uses. One use can change such a number a lot.`,
    );
  out.push("", "Each cost is an estimate, and includes reading the conversation that was already open.");
  if (!all.some((s) => s.good + s.bad >= r.minUses)) out.push(`No skill has ${r.minUses} ratings, so the ratings do not say yet how good a skill is.`);
  out.push("To rate a result, send only + or - soon after it. It costs one short reply, but far more once the cache of the conversation has expired, after an hour at most.", ...missed);
  return out.join("\n");
}
