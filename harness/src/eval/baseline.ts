import { createHash } from "node:crypto";
import type { Skill } from "../lint/skill";

export const BASELINE_FILE = "evals/baseline.json";

/** A Linter-score entry, gated by the skill's content hash: when the hash matches, the scores must match exactly. */
export interface StaticEntry {
  hash: string;
  errors: number;
  warnings: number;
}

/** A judged entry: the mean Eval score with its 95% confidence interval and minimum detectable effect. */
export interface JudgedEntry {
  mean: number;
  ci95: [number, number];
  mde: number;
  /** Case scores the mean is over. */
  n: number;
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

/** A judged entry from case scores. The MDE compares two samples of this size and spread. */
export function judgedEntry(scores: number[], models: string[], recordedAt = new Date().toISOString()): JudgedEntry {
  const { mean, sd, n } = stats(scores);
  const se = n > 0 ? sd / Math.sqrt(n) : 0;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return { mean, ci95: [clamp(mean - Z95 * se), clamp(mean + Z95 * se)], mde: Z_MDE * Math.SQRT2 * se, n, models, recordedAt };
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
