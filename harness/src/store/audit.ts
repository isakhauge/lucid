import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { NO_HOOK_ENV } from "../core/home";
import { isInternalDescription, isOwnSkill } from "./registry";
import { parseTranscript } from "./transcript";

export type JudgeVerdict = "plausible_miss" | "not_a_miss";

/** Asks a model whether the skill's description plausibly matched the prompt. Text goes to the model, never to the Store. */
/** One paid call, which may cost `maxUsd`. It throws when it gave no answer or no cost. */
export type Judge = (prompt: string, skill: string, description: string, maxUsd: number) => Promise<{ verdict: JudgeVerdict; costUsd: number; /** The concrete model behind an alias. */ model?: string }>;

export interface AuditOptions {
  /** Transcript files to read in memory. */
  files: string[];
  windowDays: number;
  capUsd: number;
  judge?: Judge;
  judgeModel: string;
  now?: number;
  /** Which skills may be candidates; default: the Plugin's own. An Internal Skill never is. */
  candidate?: (skill: string) => boolean;
}

export interface AuditReport {
  /** Prompts that a person wrote and whose turn started no skill. */
  prompts: number;
  candidates: number;
  judged: number;
  /** Candidates left at `unjudged`, because the cap was spent or no judge ran. */
  unjudged: number;
  /** With `unknownUsd`, the most that can be spent. */
  spentUsd: number;
  /** The part of `spentUsd` that nobody knows, because a call gave no cost. No other call started after it. */
  unknownUsd?: number;
  stoppedAtCap: boolean;
}

const STOP = new Set("about above after again also been before being below between both could does doing down during each from further have having here into itself just more most other over same should some such than that their them then there these they this those through under until very what when where which while will with would your please want make like need using".split(" "));

/** Content words of a text: lower-case, four letters or more, no stop words. */
export const contentWords = (text: string) => new Set((text.toLowerCase().match(/[\p{L}][\p{L}\p{N}-]{3,}/gu) ?? []).filter((w) => !STOP.has(w)));

interface Miss {
  sessionId: string;
  fingerprint: string;
  at: number;
  /** The person's own words. In memory only. */
  text: string;
  /** The skill that may have been missed, if one fits. */
  hit?: { skill: string; score: number };
}

/**
 * Finds, in one transcript, each prompt that a person wrote and whose turn started no skill, with the skill it
 * may have missed. A prompt that is not a person's for certain is left out (see `ParsedPrompt.personText`), and so is
 * one whose session has no list of its skills. The cheap first pass ranks the registry with FTS5 BM25; the best
 * skill that the session had is the hit when it shares two or more content words with the person's own words.
 */
function missFinder(db: Database, candidate: (skill: string) => boolean = isOwnSkill): (file: string) => Miss[] {
  const registry = new Map((db.query("SELECT skill_name, description FROM skill_registry").all() as { skill_name: string; description: string }[]).map((r) => [r.skill_name, r.description]));
  const allowed = (skill: string) => candidate(skill) && !isInternalDescription(registry.get(skill) ?? "");
  // No LIMIT: the best match that may be a candidate can rank below any number of Internal Skills.
  const search = db.query(
    "SELECT skill_name, bm25(skill_registry_fts) AS score FROM skill_registry_fts WHERE skill_registry_fts MATCH ? ORDER BY score",
  );
  const hitFor = (text: string, skills: ReadonlySet<string>): Miss["hit"] => {
    const words = contentWords(text);
    if (words.size === 0) return undefined;
    const query = [...words].map((w) => `"${w.replace(/"/g, "")}"`).join(" OR ");
    const best = (search.all(query) as { skill_name: string; score: number }[]).find((h) => allowed(h.skill_name) && skills.has(h.skill_name));
    if (!best || [...contentWords(registry.get(best.skill_name) ?? "")].filter((w) => words.has(w)).length < 2) return undefined;
    return { skill: best.skill_name, score: best.score };
  };
  return (file) => {
    const text = readFileSync(file, "utf8");
    // Most transcripts are of agents and headless runs. Without this mark no prompt in it is a person's, so it needs no parse.
    if (!/"kind"\s*:\s*"human"/.test(text)) return [];
    const t = parseTranscript(text, { withText: true });
    return t.prompts.flatMap((p, i) => {
      const { personText, skills } = p;
      const next = t.prompts[i + 1]?.at ?? Infinity;
      if (!personText || !skills || t.invocations.some((inv) => inv.startedAt >= p.at && inv.startedAt < next)) return [];
      return [{ sessionId: t.sessionId ?? "", fingerprint: p.fingerprint, at: p.at, text: personText, hit: hitFor(personText, skills) }];
    });
  };
}

/**
 * Sets every stored miss aside, as `excluded`, that the audit would not raise from these transcripts today:
 * an older audit also read prompts that no person wrote, and skills that the session did not have. A miss
 * whose transcript is gone cannot be checked, so it is set aside too. The row stays. Returns the count per skill.
 */
export function excludeMisses(db: Database, files: string[]): Map<string, number> {
  const misses = missFinder(db);
  const holds = new Set(files.flatMap((f) => misses(f)).flatMap((m) => (m.hit ? [`${m.fingerprint} ${m.hit.skill}`] : [])));
  const rows = db.query("SELECT id, turn_fingerprint AS f, candidate_skill AS skill FROM missed_trigger_candidates WHERE judge_verdict IN ('plausible_miss', 'unjudged')").all() as { id: number; f: string; skill: string }[];
  const set = db.query("UPDATE missed_trigger_candidates SET judge_verdict = 'excluded' WHERE id = ?");
  const out = new Map<string, number>();
  for (const r of rows.filter((r) => !holds.has(`${r.f} ${r.skill}`))) {
    set.run(r.id);
    out.set(r.skill, (out.get(r.skill) ?? 0) + 1);
  }
  return out;
}

/**
 * The missed-trigger audit. Each prompt in the window that a person wrote, and whose turn started no skill, gives
 * at most one candidate (see `missFinder`). Internal Skills are left out: only Front Doors start from a prompt.
 * The judge then reads each unjudged candidate, newest first, until the cap is spent; the rest stay
 * `unjudged` and are counted. The prompt text stays in memory.
 */
export async function auditMissedTriggers(db: Database, opts: AuditOptions): Promise<AuditReport> {
  const now = opts.now ?? Date.now();
  const since = now - opts.windowDays * 86_400_000;
  const report: AuditReport = { prompts: 0, candidates: 0, judged: 0, unjudged: 0, spentUsd: 0, stoppedAtCap: false };
  const registry = new Map((db.query("SELECT skill_name, description FROM skill_registry").all() as { skill_name: string; description: string }[]).map((r) => [r.skill_name, r.description]));
  const misses = missFinder(db, opts.candidate);
  const exists = db.query("SELECT id, judge_verdict FROM missed_trigger_candidates WHERE turn_fingerprint = ? AND candidate_skill = ?");
  const insert = db.query(
    "INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, bm25_score, judge_verdict, prompt_at) VALUES (?, ?, ?, ?, 'unjudged', ?) RETURNING id",
  );
  const pending: { id: number; text: string; skill: string; at: number }[] = [];

  for (const file of opts.files) {
    if (!existsSync(file)) continue;
    for (const m of misses(file)) {
      if (m.at < since) continue;
      report.prompts++;
      if (!m.hit) continue;
      const row = exists.get(m.fingerprint, m.hit.skill) as { id: number; judge_verdict: string } | null;
      const id = row?.id ?? (insert.get(m.sessionId, m.fingerprint, m.hit.skill, m.hit.score, m.at) as { id: number }).id;
      if (!row) report.candidates++;
      if (!row || row.judge_verdict === "unjudged") pending.push({ id, text: m.text, skill: m.hit.skill, at: m.at });
    }
  }

  pending.sort((a, b) => b.at - a.at);
  const setVerdict = db.query("UPDATE missed_trigger_candidates SET judge_verdict = ?, judge_model = ?, judged_at = ? WHERE id = ?");
  for (const c of pending) {
    if (!opts.judge || report.unknownUsd || report.spentUsd >= opts.capUsd) {
      report.stoppedAtCap ||= Boolean(opts.judge) && !report.unknownUsd;
      report.unjudged++;
      continue;
    }
    const left = opts.capUsd - report.spentUsd;
    try {
      const r = await opts.judge(c.text, c.skill, registry.get(c.skill) ?? "", left);
      report.spentUsd += r.costUsd;
      setVerdict.run(r.verdict, r.model ?? opts.judgeModel, now, c.id);
      report.judged++;
    } catch {
      report.unknownUsd = left;
      report.spentUsd += left;
      report.unjudged++;
    }
  }
  return report;
}

const SYSTEM =
  "You audit skill triggering. Given a user's request and one skill's description, answer MISS if the skill's description plausibly matches the request, so the skill should have been used, or NOT if it does not. Answer with the one word only.";

/** The default judge: one `claude -p` call per candidate, with no tools and no saved session. */
export function claudeJudge(model: string, claude: string[] = ["claude"]): Judge {
  return async (prompt, skill, description, maxUsd) => {
    const input = `Request:\n${prompt.slice(0, 4000)}\n\nSkill: ${skill}\nDescription: ${description}`;
    const proc = Bun.spawn(
      [...claude, "-p", "--model", model, "--output-format", "json", "--no-session-persistence", "--tools", "", "--max-turns", "1", "--max-budget-usd", maxUsd.toFixed(4), "--system-prompt", SYSTEM],
      { stdin: new TextEncoder().encode(input), stdout: "pipe", stderr: "pipe", env: { ...process.env, ...NO_HOOK_ENV } },
    );
    const out = await new Response(proc.stdout).text();
    await proc.exited;
    const json = JSON.parse(out) as { result?: string; total_cost_usd?: number; modelUsage?: Record<string, unknown> };
    if (json.total_cost_usd === undefined) throw new Error("the judge named no cost");
    const used = Object.keys(json.modelUsage ?? {}).find((m) => m.includes(model));
    return { ...(used ? { model: used } : {}), verdict: /^\s*MISS/i.test(json.result ?? "") ? "plausible_miss" : "not_a_miss", costUsd: json.total_cost_usd };
  };
}
