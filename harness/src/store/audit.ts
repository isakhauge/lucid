import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { NO_HOOK_ENV } from "../core/home";
import { isInternalDescription, isOwnSkill } from "./registry";
import { parseTranscript } from "./transcript";

export type JudgeVerdict = "plausible_miss" | "not_a_miss";

/** Asks a model whether the skill's description plausibly matched the prompt. Text goes to the model, never to the Store. */
export type Judge = (prompt: string, skill: string, description: string) => Promise<{ verdict: JudgeVerdict; costUsd: number; /** The concrete model behind an alias. */ model?: string }>;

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
  prompts: number;
  candidates: number;
  judged: number;
  /** Candidates left at `unjudged`, because the cap was spent or no judge ran. */
  unjudged: number;
  spentUsd: number;
  stoppedAtCap: boolean;
}

const STOP = new Set("about above after again also been before being below between both could does doing down during each from further have having here into itself just more most other over same should some such than that their them then there these they this those through under until very what when where which while will with would your please want make like need using".split(" "));

/** Content words of a text: lower-case, four letters or more, no stop words. */
export const contentWords = (text: string) => new Set((text.toLowerCase().match(/[\p{L}][\p{L}\p{N}-]{3,}/gu) ?? []).filter((w) => !STOP.has(w)));

/**
 * The missed-trigger audit. For each prompt in the window whose turn started no skill, the cheap first
 * pass ranks the registry with FTS5 BM25; the best skill is a candidate when it shares two or more
 * content words with the prompt. Internal Skills are left out: only Front Doors start from a prompt.
 * The judge then reads each unjudged candidate, newest first, until the cap is spent; the rest stay
 * `unjudged` and are counted. The prompt text stays in memory.
 */
export async function auditMissedTriggers(db: Database, opts: AuditOptions): Promise<AuditReport> {
  const now = opts.now ?? Date.now();
  const since = now - opts.windowDays * 86_400_000;
  const report: AuditReport = { prompts: 0, candidates: 0, judged: 0, unjudged: 0, spentUsd: 0, stoppedAtCap: false };
  const registry = new Map((db.query("SELECT skill_name, description FROM skill_registry").all() as { skill_name: string; description: string }[]).map((r) => [r.skill_name, r.description]));
  const candidate = opts.candidate ?? isOwnSkill;
  const allowed = (skill: string) => candidate(skill) && !isInternalDescription(registry.get(skill) ?? "");
  // No LIMIT: the best match that may be a candidate can rank below any number of Internal Skills.
  const search = db.query(
    "SELECT skill_name, bm25(skill_registry_fts) AS score FROM skill_registry_fts WHERE skill_registry_fts MATCH ? ORDER BY score",
  );
  const exists = db.query("SELECT id, judge_verdict FROM missed_trigger_candidates WHERE turn_fingerprint = ? AND candidate_skill = ?");
  const insert = db.query(
    "INSERT INTO missed_trigger_candidates (session_id, turn_fingerprint, candidate_skill, bm25_score, judge_verdict, prompt_at) VALUES (?, ?, ?, ?, 'unjudged', ?) RETURNING id",
  );
  const pending: { id: number; text: string; skill: string; at: number }[] = [];

  for (const file of opts.files) {
    if (!existsSync(file)) continue;
    const t = parseTranscript(readFileSync(file, "utf8"), { withText: true });
    t.prompts.forEach((p, i) => {
      if (p.at < since || !p.text) return;
      const next = t.prompts[i + 1]?.at ?? Infinity;
      if (t.invocations.some((inv) => inv.startedAt >= p.at && inv.startedAt < next)) return;
      report.prompts++;
      const words = contentWords(p.text);
      if (words.size === 0) return;
      const query = [...words].map((w) => `"${w.replace(/"/g, "")}"`).join(" OR ");
      const hit = (search.all(query) as { skill_name: string; score: number }[]).find((h) => allowed(h.skill_name));
      if (!hit) return;
      const shared = [...contentWords(registry.get(hit.skill_name) ?? "")].filter((w) => words.has(w));
      if (shared.length < 2) return;
      const row = exists.get(p.fingerprint, hit.skill_name) as { id: number; judge_verdict: string } | null;
      const id = row?.id ?? (insert.get(t.sessionId ?? "", p.fingerprint, hit.skill_name, hit.score, p.at) as { id: number }).id;
      if (!row) report.candidates++;
      if (!row || row.judge_verdict === "unjudged") pending.push({ id, text: p.text, skill: hit.skill_name, at: p.at });
    });
  }

  pending.sort((a, b) => b.at - a.at);
  const setVerdict = db.query("UPDATE missed_trigger_candidates SET judge_verdict = ?, judge_model = ?, judged_at = ? WHERE id = ?");
  for (const c of pending) {
    if (!opts.judge || report.spentUsd >= opts.capUsd) {
      report.stoppedAtCap ||= Boolean(opts.judge);
      report.unjudged++;
      continue;
    }
    try {
      const r = await opts.judge(c.text, c.skill, registry.get(c.skill) ?? "");
      report.spentUsd += r.costUsd;
      setVerdict.run(r.verdict, r.model ?? opts.judgeModel, now, c.id);
      report.judged++;
    } catch {
      report.unjudged++;
    }
  }
  return report;
}

const SYSTEM =
  "You audit skill triggering. Given a user's request and one skill's description, answer MISS if the skill's description plausibly matches the request, so the skill should have been used, or NOT if it does not. Answer with the one word only.";

/** The default judge: one `claude -p` call per candidate, with no tools and no saved session. */
export function claudeJudge(model: string, claude: string[] = ["claude"]): Judge {
  return async (prompt, skill, description) => {
    const input = `Request:\n${prompt.slice(0, 4000)}\n\nSkill: ${skill}\nDescription: ${description}`;
    const proc = Bun.spawn(
      [...claude, "-p", "--model", model, "--output-format", "json", "--no-session-persistence", "--tools", "", "--max-turns", "1", "--system-prompt", SYSTEM],
      { stdin: new TextEncoder().encode(input), stdout: "pipe", stderr: "pipe", env: { ...process.env, ...NO_HOOK_ENV } },
    );
    const out = await new Response(proc.stdout).text();
    await proc.exited;
    const json = JSON.parse(out) as { result?: string; total_cost_usd?: number; modelUsage?: Record<string, unknown> };
    const used = Object.keys(json.modelUsage ?? {}).find((m) => m.includes(model));
    return { ...(used ? { model: used } : {}), verdict: /^\s*MISS/i.test(json.result ?? "") ? "plausible_miss" : "not_a_miss", costUsd: json.total_cost_usd ?? 0 };
  };
}
