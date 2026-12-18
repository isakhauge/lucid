import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { type Glossary, parseGlossary } from "./glossary";
import { README } from "../standard/areas";
import { standardVersion } from "../standard/generate";
import { type DenyEntry, loadDenylist, parseDenylist } from "./privacy";
import { SHARED_DIR } from "./shared";
import { type Skill, loadSkills, skillFromFiles } from "./skill";
import { type Taxonomy, TAXONOMY_PATH, parseTaxonomy } from "./taxonomy";

/** What a Collection rule sees: the repo's text files, its skills and its Glossary. */
export interface Collection {
  /** Every text file a Collection rule checks, by forward-slash path. */
  files: Map<string, string>;
  /** Path prefix of skill folders inside `files`, e.g. `plugins/isakhauge-skills/skills/`. */
  skillPrefix: string;
  skills: Skill[];
  glossary: Glossary;
  /** taxonomy.yaml, when its shape can be read. */
  taxonomy?: Taxonomy;
  /** Problems in taxonomy.yaml, reported by TAX-001. */
  taxonomyErrors: string[];
  /** Shared Files by repo path (`shared/references/x.md`). */
  shared: Map<string, string>;
  /** The Skill Standard's version, from standard/README.md. */
  standardVersion?: string;
  /** The local denylist; undefined when there is none, as in CI. */
  denylist?: DenyEntry[];
}

const sharedOf = (files: Map<string, string>) => new Map([...files].filter(([p]) => p.startsWith(SHARED_DIR)));

/** Parses taxonomy.yaml text, or reports it missing. */
function taxonomyFields(text: string | undefined): Pick<Collection, "taxonomy" | "taxonomyErrors"> {
  if (text === undefined) return { taxonomyErrors: ["is missing"] };
  const { taxonomy, errors } = parseTaxonomy(text);
  return { taxonomy, taxonomyErrors: errors };
}

export const GLOSSARY_PATH = "GLOSSARY.md";

/** Splits a path in `files` into its skill and the path inside that skill; skill is "" outside every skill. */
export function locate(c: Collection, path: string): { skill: string; file: string } {
  if (!path.startsWith(c.skillPrefix)) return { skill: "", file: path };
  const rest = path.slice(c.skillPrefix.length);
  const slash = rest.indexOf("/");
  if (slash < 0) return { skill: "", file: path };
  return { skill: rest.slice(0, slash), file: rest.slice(slash + 1) };
}

/** Builds a Collection from in-memory repo files (used by fixtures). Skills are the folders under skillPrefix. */
export function collectionFromFiles(files: Record<string, string>, skillPrefix = "skills/", denylist?: string[]): Collection {
  const map = new Map(Object.entries(files));
  const bySkill = new Map<string, Record<string, string>>();
  for (const [path, text] of map) {
    const { skill, file } = locate({ files: map, skillPrefix, skills: [], glossary: { terms: [] }, taxonomyErrors: [], shared: new Map() }, path);
    if (skill === "") continue;
    bySkill.set(skill, { ...bySkill.get(skill), [file]: text });
  }
  const skills = [...bySkill.keys()].sort().map((n) => skillFromFiles(n, bySkill.get(n)!));
  return {
    files: map,
    skillPrefix,
    skills,
    glossary: parseGlossary(map.get(GLOSSARY_PATH) ?? ""),
    ...taxonomyFields(map.get(TAXONOMY_PATH)),
    shared: sharedOf(map),
    standardVersion: standardVersion(map.get(README)),
    denylist: denylist && parseDenylist(denylist.join("\n")),
  };
}

const isText = (bytes: Uint8Array) => !bytes.subarray(0, 8000).includes(0);

/** Paths git tracks under root, forward-slash. */
function trackedFiles(root: string): string[] {
  const r = Bun.spawnSync(["git", "ls-files", "-z"], { cwd: root });
  if (r.exitCode !== 0) throw new Error(`git ls-files failed in ${root}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString().split("\0").filter((p) => p !== "");
}

/** The repo's tracked text files, its skills and its Glossary. */
export function loadCollection(root: string, skillsDir: string, skillPrefix: string): Collection {
  const files = new Map<string, string>();
  for (const path of trackedFiles(root)) {
    const full = join(root, path);
    if (!existsSync(full)) continue; // deleted in the working tree, not yet staged
    const bytes = readFileSync(full);
    if (isText(bytes)) files.set(path, bytes.toString("utf8"));
  }
  return {
    files,
    skillPrefix,
    skills: loadSkills(skillsDir),
    glossary: parseGlossary(files.get(GLOSSARY_PATH) ?? ""),
    ...taxonomyFields(files.get(TAXONOMY_PATH)),
    shared: sharedOf(files),
    standardVersion: standardVersion(files.get(README)),
    denylist: loadDenylist(),
  };
}

/** Every file under a repo's shared/ folder on disk, by repo path. */
function readShared(repoRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir)) {
      const full = join(dir, e);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(relative(repoRoot, full).split(sep).join("/"), readFileSync(full, "utf8"));
    }
  };
  walk(join(repoRoot, SHARED_DIR));
  return out;
}

/** A Collection made of one skills folder only, checked against the repo's Glossary, Taxonomy and Shared Files (for `lint --dir`). */
export function collectionFromSkillsDir(skillsDir: string, repoRoot: string): Collection {
  const glossaryPath = join(repoRoot, GLOSSARY_PATH);
  const taxonomyPath = join(repoRoot, TAXONOMY_PATH);
  const skills = loadSkills(skillsDir);
  const files = new Map<string, string>();
  for (const s of skills) for (const [path, text] of s.files) files.set(`${s.name}/${path}`, text);
  const glossary = parseGlossary(existsSync(glossaryPath) ? readFileSync(glossaryPath, "utf8") : "");
  return {
    files,
    skillPrefix: "",
    skills,
    glossary,
    ...taxonomyFields(existsSync(taxonomyPath) ? readFileSync(taxonomyPath, "utf8") : undefined),
    shared: readShared(repoRoot),
    standardVersion: standardVersion(existsSync(join(repoRoot, README)) ? readFileSync(join(repoRoot, README), "utf8") : undefined),
    denylist: loadDenylist(),
  };
}
