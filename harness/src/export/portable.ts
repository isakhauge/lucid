import type { Corpus } from "../lint/corpus";
import { INTERNAL_SENTENCE, type Skill } from "../lint/skill";
import { CATALOG_FILE, CATALOG_SKILL } from "../lint/catalog";
import { type Domain, domainOfName } from "../lint/taxonomy";
import { OPEN_STANDARD_KEYS } from "../lint/rules/fm";

/**
 * The Portable Export (spec section 5.7, ADR 0002): one skill per Domain. The main Front Door becomes SKILL.md,
 * the Domain's other skills, extra Front Doors too, become references/<skill>.md, and their own files are flattened beside it.
 */

/** The plugin namespace in skill references, with the optional slash of a slash command and its backticks. */
const NAMESPACED = /`?\/?lucid:([a-z0-9]+(?:-[a-z0-9]+)*)`?/g;

/** Claude Code variables the export can rewrite: each becomes the text that means the same outside Claude Code. */
const VARIABLES: [RegExp, string][] = [
  [/\$\{CLAUDE_SKILL_DIR\}\//g, ""],
  [/\$\{CLAUDE_SKILL_DIR\}/g, "this skill's folder"],
  [/\$\{CLAUDE_PLUGIN_ROOT\}\//g, ""],
  [/\$\{CLAUDE_PLUGIN_DATA\}/g, "<data folder>"],
  [/\$\{CLAUDE_SESSION_ID\}/g, "the session id"],
  [/\$ARGUMENTS\b/g, "the user's input"],
];

/** Statuses that ship. A `scoped` or `migrating` skill is not ready, so the export leaves it out. */
const SHIPPED = ["active", "deprecated"];

const RESOURCE_DIRS = ["references", "scripts", "assets"];

export type DomainExport = { domain: string; files: Record<string, string>; skills: string[]; nonPortable: string[] } | { domain: string; skip: string };

const metaOf = (s: Skill) => ((s.frontmatter ?? {}) as Record<string, unknown>).metadata as Record<string, unknown> | undefined;
/** What an export says of itself: the descriptions of its Front Doors, the main one first, so that a request for any of them finds it. */
const joined = (domain: Domain, descriptionOf: (door: string) => string | undefined) =>
  [domain.id, ...domain.doors.map((d) => d.name)].flatMap((door) => descriptionOf(door)?.trim() || []).filter((text) => !text.startsWith("Deprecated:")).join(" ");
const statusOf = (s: Skill) => String(metaOf(s)?.status ?? "");

/** The old name of a Front Door only leads a user to the new command, and other surfaces have no commands. */
const isOldCommand = (s: Skill) => !s.name.includes("-") && statusOf(s) === "deprecated";

/** Frontmatter as YAML: flow style accepts JSON values, so every value is JSON-encoded. */
function frontmatterText(fm: Record<string, unknown>): string {
  return `---\n${Object.entries(fm)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n")}\n---\n`;
}

/** Where a file of a folded skill goes in the export, or undefined when it does not ship. */
function flatPath(skill: string, file: string): string | undefined {
  const [dir, ...rest] = file.split("/");
  if (!dir || !RESOURCE_DIRS.includes(dir) || rest.length === 0) return undefined;
  return `${dir}/${skill}-${rest.join("-")}`;
}

/**
 * Rewrites one text of the export.
 * - `at` is the folder of the file in the export ("" for SKILL.md, "references" for a reference), for relative links.
 * - `skillOf` gives the skill that another Skill Domain's Front Door is exported as.
 * - `moved` maps a resource path of the source skill (`references/x.md`) to its path in the export.
 */
export function rewrite(text: string, o: { at: string; moved: Map<string, string>; domainSkills: Set<string>; frontDoor: string; skillOf: (door: string) => string }): string {
  const rel = (target: string) => {
    if (o.at === "") return target;
    const [dir, ...rest] = target.split("/");
    return dir === o.at ? rest.join("/") : `../${target}`;
  };
  // Other surfaces have no Skill tool: a folded skill is a reference file to read and follow.
  let out = text.replace(/ with the Skill tool, by the name in the row,/g, " from the row's link,");
  // A slash command with a placeholder name: other surfaces start a skill by its name alone.
  out = out.replace(/`\/[a-z0-9-]+:(<[a-z]+>[^`]*)`/g, "`$1`");
  for (const [re, to] of VARIABLES) out = out.replace(re, to);
  out = out.replace(NAMESPACED, (_m, name: string) => {
    if (name === o.frontDoor) return o.at === "" ? "this skill" : "[this skill](../SKILL.md)";
    if (o.domainSkills.has(name)) return `[${name}](${rel(`references/${name}.md`)})`;
    return `the \`${name.includes("-") ? name : o.skillOf(name)}\` skill, which this export does not include`;
  });
  for (const [from, to] of o.moved) {
    const local = from.replace(/^references\//, "");
    // A Markdown link target: relative to the file that holds it.
    out = out.replaceAll(`](${from})`, `](${rel(to)})`);
    if (o.at === "references" && !from.includes("/", "references/".length) && from.startsWith("references/")) out = out.replaceAll(`](${local})`, `](${rel(to)})`);
    // A path in prose or code: relative to the skill folder.
    out = out.replace(new RegExp(`(?<![\\w/.-])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w/-])`, "g"), to);
  }
  // Bun looks for the script from `/`, so there its path has to be a full one.
  return out.replace(/( --cwd=\/ "?)(?=scripts\/)/g, "$1<full path of this skill's folder>/");
}

const CATALOG_ROW = /^- `[a-z0-9-]+:([a-z0-9]+)`: (.*)/;

/**
 * The ask catalog in an export: each Skill Domain exports as its own skill, named by its id. Its Front Doors
 * become one row, where the first of them stood, and those of one with no export (export: false) are dropped.
 */
function portableCatalog(text: string, c: Corpus): string {
  const lines = text.split("\n");
  const rows = new Map(lines.flatMap((line) => (([, door, description]) => (door ? [[door, description!] as const] : []))(CATALOG_ROW.exec(line) ?? [])));
  const done = new Set<string>();
  return lines
    .flatMap((line) => {
      const door = CATALOG_ROW.exec(line)?.[1];
      if (!door) return [line];
      const domain = c.taxonomy?.domains.find((d) => d.id === domainOfName(door, c.taxonomy));
      if (!domain?.export || done.has(domain.id)) return [];
      done.add(domain.id);
      return [`- the \`${domain.id}\` skill: ${joined(domain, (d) => rows.get(d))}`];
    })
    .join("\n");
}

/** The export of one Domain, from the Plugin's skills. */
export function exportDomain(c: Corpus, domain: Domain, pluginVersion: string, o: { repoBound?: boolean } = {}): DomainExport {
  if (!domain.export && !o.repoBound) return { domain: domain.id, skip: "export: false (repo-bound)" };
  const skills = c.skills.filter((s) => domainOfName(s.name, { domains: [domain] }) === domain.id && SHIPPED.includes(statusOf(s)) && !isOldCommand(s));
  const front = skills.find((s) => s.name === domain.id);
  if (!front) return { domain: domain.id, skip: `no active Front Door named ${domain.id}` };
  const others = skills.filter((s) => s !== front).sort((a, b) => a.name.localeCompare(b.name));
  const domainSkills = new Set(others.map((s) => s.name));
  const files: Record<string, string> = {};
  const put = (path: string, text: string) => {
    if (path in files) throw new Error(`The export of ${domain.id} writes ${path} twice`);
    files[path] = text;
  };

  // The Front Door keeps its own resources where they are.
  const frontMoved = new Map<string, string>();
  for (const f of front.files.keys()) if (RESOURCE_DIRS.includes(f.split("/")[0]!)) frontMoved.set(f, f);
  const nonPortable = skills.filter((s) => [...s.files.keys()].some((f) => f.startsWith("scripts/") && /\.tsx?$/.test(f))).map((s) => s.name);

  const fm = front.frontmatter as Record<string, unknown>;
  const kept = Object.fromEntries(Object.entries(fm).filter(([k]) => OPEN_STANDARD_KEYS.includes(k) && k !== "metadata"));
  const m = metaOf(front) ?? {};
  const metadata: Record<string, string> = {};
  for (const k of ["task-type", "deliverable"]) if (m[k] !== undefined) metadata[k] = String(m[k]);
  // A Domain's Portable Export takes the plugin version (spec section 13.1).
  Object.assign(metadata, { version: pluginVersion, status: "active" });
  if (nonPortable.length > 0) {
    const note = `Needs Bun to run the TypeScript scripts of ${nonPortable.join(", ")}.`;
    kept.compatibility = kept.compatibility ? `${kept.compatibility} ${note}` : note;
  }
  const ctx = { domainSkills, frontDoor: front.name, skillOf: (door: string) => domainOfName(door, c.taxonomy) };
  const description = joined(domain, (door) => skills.find((s) => s.name === door)?.frontmatter?.description as string | undefined);
  put("SKILL.md", frontmatterText({ ...kept, name: domain.id, description, metadata }) + rewrite(front.body, { ...ctx, at: "", moved: frontMoved }));
  for (const f of frontMoved.keys()) put(f, rewrite(front.files.get(f)!, { ...ctx, at: f.split("/")[0]!, moved: frontMoved }));

  for (const s of others) {
    const moved = new Map<string, string>();
    for (const f of s.files.keys()) {
      const to = flatPath(s.name, f);
      if (to) moved.set(f, to);
    }
    const sfm = (s.frontmatter ?? {}) as Record<string, unknown>;
    // An Internal Skill's Delegation sentence (FM-009): a folded skill is reached through this export's SKILL.md, so it is dropped.
    const head = [`# ${s.name}`, "", String(sfm.description ?? "").replace(INTERNAL_SENTENCE, "").trim(), "", `Deliverable: ${String(metaOf(s)?.deliverable ?? "")}`];
    if (sfm["argument-hint"]) head.push(`Input: ${String(sfm["argument-hint"])}`);
    put(`references/${s.name}.md`, `${head.join("\n")}\n\n${rewrite(s.body, { ...ctx, at: "references", moved })}`);
    for (const [from, to] of moved) {
      const text = s.name === CATALOG_SKILL && from === CATALOG_FILE ? portableCatalog(s.files.get(from)!, c) : s.files.get(from)!;
      put(to, rewrite(text, { ...ctx, at: to.split("/")[0]!, moved }));
    }
  }
  return { domain: domain.id, files, skills: skills.map((s) => s.name), nonPortable };
}

/** Every Domain's export, in Taxonomy order. */
export function exportAll(c: Corpus, pluginVersion: string, only: string[] = []): DomainExport[] {
  const domains = (c.taxonomy?.domains ?? []).filter((d) => only.length === 0 || only.includes(d.id));
  return domains.map((d) => exportDomain(c, d, pluginVersion));
}
