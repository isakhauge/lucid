import type { Skill } from "../skill";

export type Status = "scoped" | "migrating" | "active" | "deprecated";

/** The skill's frontmatter, or undefined when FM-001 fails (other rules then stay silent). */
export const fm = (s: Skill): Record<string, unknown> | undefined => s.frontmatter ?? undefined;

/** The metadata mapping, or undefined when absent or not a mapping. */
export function meta(s: Skill): Record<string, unknown> | undefined {
  const m = fm(s)?.metadata;
  return typeof m === "object" && m !== null && !Array.isArray(m) ? (m as Record<string, unknown>) : undefined;
}

export const status = (s: Skill): Status | undefined => meta(s)?.status as Status | undefined;

/** User-invoked: `disable-model-invocation: true`. Everything else is Model-invoked. */
export const isModelInvoked = (s: Skill): boolean => fm(s)?.["disable-model-invocation"] !== true;

export const violation = (message: string, file = "SKILL.md") => ({ file, message });
