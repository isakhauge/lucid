import { createHash } from "node:crypto";
import type { Skill } from "../lint/skill";
import type { Kind } from "./stage";

export const BASELINE_FILE = "evals/baseline.json";

/** A Linter-score entry, gated by the skill's content hash: when the hash matches, the scores must match exactly. */
export interface StaticEntry {
  hash: string;
  errors: number;
  warnings: number;
}

/** A mean Eval score with its 95% confidence interval and minimum detectable effect. */
export interface ScoreEntry {
  mean: number;
  ci95: [number, number];
  mde: number;
  /** Case scores the mean is over. */
  n: number;
}

/** A judged entry: the score over all of a skill's cases. */
export interface JudgedEntry extends ScoreEntry {
  /** The same over the cases of one kind, for a run of that kind only. A Baseline recorded before this field has none. */
  kinds?: Partial<Record<Kind, ScoreEntry>>;
  models: string[];
  recordedAt: string;
}

export interface Baseline {
  static?: StaticEntry;
  judged?: JudgedEntry;
}

export function parseBaseline(text: string | undefined): Baseline | undefined {
  if (text === undefined) return undefined;
  const raw = JSON.parse(text) as Baseline;
  return typeof raw === "object" && raw !== null ? raw : undefined;
}

/** SHA-256 over every file of the skill except the Baseline itself, sorted by path, with LF line endings. */
export function contentHash(skill: Skill): string {
  const h = createHash("sha256");
  for (const path of [...skill.files.keys()].sort()) {
    if (path === BASELINE_FILE) continue;
    h.update(`${path}\0${skill.files.get(path)!.replace(/\r\n/g, "\n")}\0`);
  }
  return h.digest("hex");
}

export type StaticResult = "match" | "mismatch" | "stale" | "none";

/** The static Baseline check: free, so CI runs it on every PR. */
export function checkStatic(skill: Skill, baseline: Baseline | undefined, lint: { errors: number; warnings: number }): StaticResult {
  const s = baseline?.static;
  if (!s) return "none";
  if (s.hash !== contentHash(skill)) return "stale"; // the skill changed; `harness release` re-records it
  return s.errors === lint.errors && s.warnings === lint.warnings ? "match" : "mismatch";
}

export interface Stats {
  mean: number;
  sd: number;
  n: number;
}

export function stats(scores: number[]): Stats {
  const n = scores.length;
  if (n === 0) return { mean: 0, sd: 0, n: 0 };
  const mean = scores.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  return { mean, sd, n };
}

/** 1.96 for a two-sided 95% interval; 2.8 adds 80% power to it. */
const Z95 = 1.96;
const Z_MDE = 2.8;

/** The MDE compares two samples of this size and spread. */
function scoreEntry(scores: number[]): ScoreEntry {
  const { mean, sd, n } = stats(scores);
  const se = n > 0 ? sd / Math.sqrt(n) : 0;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return { mean, ci95: [clamp(mean - Z95 * se), clamp(mean + Z95 * se)], mde: Z_MDE * Math.SQRT2 * se, n };
}

/** A judged entry from case scores, and from the scores of each kind when they are given. */
export function judgedEntry(scores: number[], models: string[], recordedAt = new Date().toISOString(), byKind: Partial<Record<Kind, number[]>> = {}): JudgedEntry {
  const kinds = Object.fromEntries(Object.entries(byKind).filter(([, s]) => s.length > 0).map(([k, s]) => [k, scoreEntry(s)]));
  return { ...scoreEntry(scores), ...(Object.keys(kinds).length > 0 ? { kinds } : {}), models, recordedAt };
}

/** The part of a Baseline that a run of these kinds compares with: its own kind's entry for one kind, else the whole. Undefined when it was not recorded. */
export function comparable(base: JudgedEntry | undefined, kinds: readonly Kind[]): JudgedEntry | undefined {
  const [kind, ...others] = new Set(kinds);
  if (!base || !kind || others.length > 0) return base;
  const own = base.kinds?.[kind];
  return own && { ...own, models: base.models, recordedAt: base.recordedAt };
}

/** Uplift needs at least this many paired cases; with fewer, the skill is unmeasured. */
export const UPLIFT_MIN_CASES = 5;

export type UpliftCall = "uplift" | "no uplift" | "harm" | "unmeasured";

/** Skill score minus Control score over the same cases, with a 95% interval from a bootstrap that resamples cases. */
export interface Uplift {
  mean: number;
  ci95: [number, number];
  /** Paired cases. */
  n: number;
  /** The Control's mean over those cases. */
  control: number;
  call: UpliftCall;
}

const RESAMPLES = 2000;

/** A small seeded generator (mulberry32), so the same scores always give the same interval. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function uplift(pairs: { skill: number; control: number }[]): Uplift | undefined {
  const n = pairs.length;
  if (n === 0) return undefined;
  const diffs = pairs.map((p) => p.skill - p.control);
  const random = seeded(n);
  const means = Array.from({ length: RESAMPLES }, () => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += diffs[Math.floor(random() * n)]!;
    return sum / n;
  }).sort((a, b) => a - b);
  const ci95: [number, number] = [means[Math.floor(RESAMPLES * 0.025)]!, means[Math.ceil(RESAMPLES * 0.975) - 1]!];
  const call = n < UPLIFT_MIN_CASES ? "unmeasured" : ci95[0] > 0 ? "uplift" : ci95[1] < 0 ? "harm" : "no uplift";
  return { mean: stats(diffs).mean, ci95, n, control: stats(pairs.map((p) => p.control)).mean, call };
}

export type Verdict = "no regression" | "inconclusive" | "confirmed" | "no baseline";

/**
 * The call on a judged score against the Baseline: a drop of at least the MDE is a confirmed regression,
 * a smaller drop is inconclusive, and no drop is no regression.
 */
export function verdict(base: JudgedEntry | undefined, mean: number): Verdict {
  if (!base) return "no baseline";
  const drop = base.mean - mean;
  if (drop <= 0) return "no regression";
  return drop >= base.mde && base.mde > 0 ? "confirmed" : "inconclusive";
}
