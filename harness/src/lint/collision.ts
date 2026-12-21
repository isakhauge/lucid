import { isInternalDescription, type Skill } from "./skill";
import { splitName } from "./taxonomy";

/** Words that carry no trigger meaning. */
const STOP = new Set(
  "a an the and or but nor so of to in on at by with from into for as than then if when while that this these those it its is are be been being has have had do does did can could will would should may might must not no use used user users want wants asks ask needs need any all some one each every other another via about over more most such what which who how why where".split(" "),
);

/** A light singular: "skills" -> "skill", "queries" -> "query". */
const singular = (w: string) => (w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.endsWith("ss") ? w : w.endsWith("s") ? w.slice(0, -1) : w);

/**
 * The text the trigger terms come from: the `Use when …` clause, up to a `Not for` clause; else the whole description.
 * An Internal Skill's description claims no trigger (FM-009): its Front Door carries them, so it gives none.
 */
export function triggerText(description: string): string {
  if (isInternalDescription(description) && !/\bUse when\b/i.test(description)) return "";
  const use = /\bUse when\b([\s\S]*)/i.exec(description);
  const text = use ? use[1]! : description;
  return text.split(/\bNot for\b/i)[0]!;
}

/** Content words of a skill's trigger text, with Domain ids removed. */
export function triggerTerms(description: string, domainIds: string[]): Set<string> {
  const words = triggerText(description).toLowerCase().match(/[a-z][a-z-]+/g) ?? [];
  return new Set(
    words.map(singular).filter((w) => w.length >= 3 && !STOP.has(w) && !domainIds.includes(w)),
  );
}

/** Levenshtein distance, for near-duplicate names. */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length]!;
}

export interface PairResult {
  a: string;
  b: string;
  sharedTerms: string[];
  nameDistance: number;
  /** True when the flag is vetoed: see `vetoReason`. */
  vetoed: boolean;
  /** "different verbs" when both names carry a verb and the verbs differ; "Front Door" when one is the other's Front Door, which names its skills' situations by design. */
  vetoReason?: "different verbs" | "Front Door";
  flagged: boolean;
}

export interface CollisionLimits {
  minSharedTerms: number;
  maxNameEdits: number;
}

export const DEFAULT_LIMITS: CollisionLimits = { minSharedTerms: 2, maxNameEdits: 2 };

const description = (s: Skill) => (typeof s.frontmatter?.description === "string" ? (s.frontmatter.description as string) : "");

/** Every pair of skills, with why it is flagged or vetoed. */
export function pairs(skills: Skill[], domainIds: string[], limits: CollisionLimits = DEFAULT_LIMITS): PairResult[] {
  const terms = new Map(skills.map((s) => [s.name, triggerTerms(description(s), domainIds)]));
  const out: PairResult[] = [];
  for (let i = 0; i < skills.length; i++) {
    for (let j = i + 1; j < skills.length; j++) {
      const a = skills[i]!.name;
      const b = skills[j]!.name;
      const sharedTerms = [...terms.get(a)!].filter((t) => terms.get(b)!.has(t)).sort();
      const nameDistance = editDistance(a, b);
      const va = splitName(a).verb;
      const vb = splitName(b).verb;
      // A Front Door is the bare Domain id; it routes to the skills named `<id>-…`.
      const frontDoor = (!a.includes("-") && b.startsWith(`${a}-`)) || (!b.includes("-") && a.startsWith(`${b}-`));
      const vetoReason = va !== undefined && vb !== undefined && va !== vb ? "different verbs" : frontDoor ? "Front Door" : undefined;
      const vetoed = vetoReason !== undefined;
      const hit = sharedTerms.length >= limits.minSharedTerms || nameDistance <= limits.maxNameEdits;
      out.push({ a, b, sharedTerms, nameDistance, vetoed, ...(vetoReason ? { vetoReason } : {}), flagged: hit && !vetoed });
    }
  }
  return out;
}

/** The sibling names a description's `Not for …, see <name>` clauses point at. */
export function notForTargets(description: string): string[] {
  const out: string[] = [];
  for (const m of description.matchAll(/\bNot for\b[^.]*?\bsee\s+((?:[a-z0-9-]+:)?[a-z0-9]+(?:-[a-z0-9]+)*)/gi)) out.push(m[1]!.replace(/^[a-z0-9-]+:/, ""));
  return out;
}
