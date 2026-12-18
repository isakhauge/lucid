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

/** The skill's name: the frontmatter `name`, else its folder. */
export const nameOf = (s: Skill): string => (typeof fm(s)?.name === "string" ? (fm(s)!.name as string) : s.name);

/** A Front Door is named with the bare Skill Domain id: no hyphen (NAME-001 checks the grammar). Every other skill is an Internal Skill. */
export const isFrontDoor = (s: Skill): boolean => !nameOf(s).includes("-");

/** The Skill Domain a skill belongs to: its name's first part. */
export const domainOf = (s: Skill): string => nameOf(s).split("-")[0]!;

export const violation = (message: string, file = "SKILL.md") => ({ file, message });
