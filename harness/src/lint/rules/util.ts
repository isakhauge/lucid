import type { Skill } from "../skill";
import { domainOfName, type Taxonomy } from "../taxonomy";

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

/** A Front Door's name is one word: no hyphen (NAME-001 checks the grammar, and REG-003 that layers.yaml lists it). Every other skill is an Internal Skill. */
export const isFrontDoor = (s: Skill): boolean => !nameOf(s).includes("-");

/** The Front Door an Internal Skill is reached through: its name's first part. A Front Door is its own. */
export const homeDoorOf = (s: Skill): string => nameOf(s).split("-")[0]!;

/** The Skill Domain a skill belongs to, as the Layer Registry has it. */
export const domainOf = (s: Skill, t: Taxonomy | undefined): string => domainOfName(nameOf(s), t);

export const violation = (message: string, file = "SKILL.md") => ({ file, message });
