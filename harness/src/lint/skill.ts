import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/** The sentence that marks an Internal Skill's description (FM-009): `Internal to lucid:<sd>.`, with the space before it. */
export const INTERNAL_SENTENCE = /\s*\bInternal to [a-z0-9-]+:[a-z0-9-]+\./;

/** True when a description has the Internal Skill form: such a skill is Delegated to, never started from a prompt. */
export const isInternalDescription = (description: string) => INTERNAL_SENTENCE.test(description);

/** The Front Door that an Internal Skill's description names, as `lucid:<sd>`; undefined for any other skill. */
export const internalTo = (description: string) => /\bInternal to ([a-z0-9-]+:[a-z0-9-]+)\./.exec(description)?.[1];

/** One skill folder, loaded from disk or built from a fixture. Paths use forward slashes. */
export interface Skill {
  /** Folder name. */
  name: string;
  /** Every file in the folder, by relative path. */
  files: Map<string, string>;
  /** Raw SKILL.md text, if present. */
  skillMd?: string;
  /** Parsed frontmatter; undefined when missing, null when it failed to parse. */
  frontmatter?: Record<string, unknown> | null;
  /** Frontmatter parse error, when frontmatter is null. */
  frontmatterError?: string;
  /** SKILL.md text after the frontmatter. */
  body: string;
}

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Splits SKILL.md into frontmatter and body. */
export function parseSkillMd(text: string): Pick<Skill, "frontmatter" | "frontmatterError" | "body"> {
  const m = FENCE.exec(text);
  if (!m) return { frontmatter: undefined, body: text };
  const body = text.slice(m[0].length);
  try {
    const parsed: unknown = Bun.YAML.parse(m[1] ?? "");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      return { frontmatter: null, frontmatterError: "frontmatter is not a mapping", body };
    return { frontmatter: parsed as Record<string, unknown>, body };
  } catch (err) {
    return { frontmatter: null, frontmatterError: (err as Error).message, body };
  }
}

/** Builds a Skill from in-memory files (used by fixtures). */
export function skillFromFiles(name: string, files: Record<string, string>): Skill {
  const map = new Map(Object.entries(files));
  const skillMd = map.get("SKILL.md");
  return { name, files: map, skillMd, ...(skillMd === undefined ? { body: "" } : parseSkillMd(skillMd)) };
}

function walk(dir: string, root: string, out: Record<string, string>): void {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, root, out);
    else out[relative(root, full).split(sep).join("/")] = readFileSync(full, "utf8");
  }
}

/** Loads one skill folder from disk. */
export function loadSkill(dir: string, name: string): Skill {
  const files: Record<string, string> = {};
  walk(dir, dir, files);
  return skillFromFiles(name, files);
}

/** Loads every skill folder under skillsDir, sorted by name. */
export function loadSkills(skillsDir: string, only?: string[]): Skill[] {
  return readdirSync(skillsDir)
    .filter((n) => statSync(join(skillsDir, n)).isDirectory())
    .filter((n) => !only || only.length === 0 || only.includes(n))
    .sort()
    .map((n) => loadSkill(join(skillsDir, n), n));
}
