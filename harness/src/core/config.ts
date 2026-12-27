import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Claude Code's model aliases: each means the latest version of its family, so a new release needs no edit here. */
export const MODEL_ALIASES = ["fable", "opus", "sonnet", "haiku"] as const;

/** US dollars per million tokens. */
export interface Price {
  /** Input that is not in the cache. */
  input: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
  output: number;
}

export type Prices = Record<string, Price>;

export interface HarnessConfig {
  /** Models are named by alias (`MODEL_ALIASES`), never by version. */
  targetModels: string[];
  judgeModel: string;
  /** The cheap judge for the nightly missed-trigger audit. */
  storeJudgeModel: string;
  budgetUsd: { local: number; ci: number; nightly: number; release: number; storeJudge: number; triggerTest: number };
  /** `harness eval --changed`: the share of the cap kept for quality cases, and the Smoke Set as `<Front Door>/<trigger case>`. */
  changedEvals: { qualityShare: number; smokeCases: string[] };
  tokens: { charsPerToken: number };
  /** By the exact model id in a transcript, because each version has its own price. The nightly pass checks them against Claude Code's own cost. */
  pricesUsdPerMillion: Prices;
  density: { sequential: number; mixed: number; judgment: number };
  /** LANG-004: a prose metric warns above factor x the Plugin median, once there are minSkills skills. */
  prose: { minSkills: number; factor: number };
  improvement: Record<string, number>;
  suggestion: Record<string, number>;
  externalSkillSets: string[];
  /** The pinned local embedding model behind `harness collisions --similarity`. */
  collision: { embedding: { package: string; model: string; revision: string } };
}

export const DEFAULT_CONFIG_PATH = join(import.meta.dir, "..", "..", "config.json");

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isNumRecord = (v: unknown): v is Record<string, number> =>
  typeof v === "object" && v !== null && Object.values(v).every(isNum);
const isStrArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === "string");

/** Checks a parsed config and returns the list of problems; empty means valid. */
export function validateConfig(raw: unknown): string[] {
  const errors: string[] = [];
  if (typeof raw !== "object" || raw === null) return ["config is not an object"];
  const c = raw as Record<string, unknown>;
  if (!isStrArray(c.targetModels) || c.targetModels.length === 0)
    errors.push("targetModels: non-empty string array required");
  if (typeof c.judgeModel !== "string" || c.judgeModel === "")
    errors.push("judgeModel: string required");
  if (typeof c.storeJudgeModel !== "string" || c.storeJudgeModel === "")
    errors.push("storeJudgeModel: string required");
  const aliases: readonly unknown[] = MODEL_ALIASES;
  const models = { targetModels: isStrArray(c.targetModels) ? c.targetModels : [], judgeModel: [c.judgeModel], storeJudgeModel: [c.storeJudgeModel] };
  for (const [key, names] of Object.entries(models))
    for (const m of names)
      if (typeof m === "string" && m !== "" && !aliases.includes(m)) errors.push(`${key}: "${m}" is not an alias for the latest version (${MODEL_ALIASES.join(", ")})`);
  const imp = c.improvement as Record<string, unknown> | undefined;
  for (const k of ["weakRateMultiple", "weakMinInvocations", "weakWindowDays", "unusedDays", "mergeCoInvocationShare", "mergeMinSpans", "missedTriggerMin", "missedTriggerWindowDays"])
    if (imp && !isNum(imp[k])) errors.push(`improvement.${k}: number required`);
  const sug = c.suggestion as Record<string, unknown> | undefined;
  for (const k of ["minSessions", "minDays", "minProjects"]) if (sug && !isNum(sug[k])) errors.push(`suggestion.${k}: number required`);
  for (const key of ["budgetUsd", "tokens", "density", "prose", "improvement", "suggestion"] as const) {
    if (!isNumRecord(c[key])) errors.push(`${key}: object of numbers required`);
  }
  const budget = c.budgetUsd as Record<string, unknown> | undefined;
  for (const k of ["local", "ci", "nightly", "release", "storeJudge", "triggerTest"]) {
    if (budget && !isNum(budget[k])) errors.push(`budgetUsd.${k}: number required`);
  }
  const changed = c.changedEvals as Record<string, unknown> | undefined;
  if (!(isNum(changed?.qualityShare) && changed.qualityShare >= 0 && changed.qualityShare < 1)) errors.push("changedEvals.qualityShare: number from 0 to below 1 required");
  if (!isStrArray(changed?.smokeCases) || !changed.smokeCases.every((s) => /^[^/]+\/[^/]+$/.test(s))) errors.push("changedEvals.smokeCases: array of <skill>/<case> required");
  const tokens = c.tokens as Record<string, unknown> | undefined;
  if (tokens && !(isNum(tokens.charsPerToken) && tokens.charsPerToken > 0))
    errors.push("tokens.charsPerToken: positive number required");
  const prices = c.pricesUsdPerMillion;
  if (typeof prices !== "object" || prices === null || Array.isArray(prices)) errors.push("pricesUsdPerMillion: object required");
  else
    for (const [model, price] of Object.entries(prices as Record<string, Record<string, unknown> | null>))
      if (!["input", "cacheWrite5m", "cacheWrite1h", "cacheRead", "output"].every((k) => isNum(price?.[k]) && (price[k] as number) >= 0))
        errors.push(`pricesUsdPerMillion.${model}: input, cacheWrite5m, cacheWrite1h, cacheRead and output, as numbers of 0 or more, required`);
  const density = c.density as Record<string, unknown> | undefined;
  for (const k of ["sequential", "mixed", "judgment"]) {
    if (density && !isNum(density[k])) errors.push(`density.${k}: number required`);
  }
  const prose = c.prose as Record<string, unknown> | undefined;
  if (prose && !(isNum(prose.minSkills) && prose.minSkills >= 2)) errors.push("prose.minSkills: number of at least 2 required");
  if (prose && !(isNum(prose.factor) && prose.factor > 1)) errors.push("prose.factor: number above 1 required");
  if (!isStrArray(c.externalSkillSets)) errors.push("externalSkillSets: string array required");
  const emb = (c.collision as { embedding?: Record<string, unknown> } | undefined)?.embedding;
  for (const k of ["package", "model", "revision"])
    if (typeof emb?.[k] !== "string" || emb[k] === "") errors.push(`collision.embedding.${k}: string required`);
  if (typeof emb?.revision === "string" && !/^[0-9a-f]{40}$/.test(emb.revision)) errors.push("collision.embedding.revision: a pinned 40-character commit hash required");
  return errors;
}

/** Loads and validates the Harness config; throws with every problem listed. */
export function loadConfig(path: string = DEFAULT_CONFIG_PATH): HarnessConfig {
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  const errors = validateConfig(raw);
  if (errors.length > 0) throw new Error(`Invalid config ${path}:\n- ${errors.join("\n- ")}`);
  return raw as HarnessConfig;
}
