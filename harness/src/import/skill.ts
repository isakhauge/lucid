import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { collectionFromFiles } from "../lint/collection";
import type { DenyEntry } from "../lint/privacy";
import type { CollectionViolation } from "../lint/registry";
import { NAME_PATTERN } from "../lint/rules/fm";
import { PRIV_001, PRIV_002 } from "../lint/rules/priv";
import { parseSkillMd } from "../lint/skill";

/** `harness import` (spec section 14): one of the user's own skills, copied in as `migrating` at 0.1.0. */

export interface ImportOptions {
  /** The skill folder to import. */
  from: string;
  /** The Collection's skills folder. */
  skillsDir: string;
  /** The new name; the folder name when absent. */
  name?: string;
  /** A Domain id for `metadata.domain`. */
  domain?: string;
  denylist?: DenyEntry[];
  dryRun?: boolean;
}

export type ImportResult =
  | { ok: true; name: string; files: string[]; to: string }
  | { ok: false; reason: string; privacy?: { rule: string; file: string; message: string }[] };

/** Every file under a folder, by forward-slash path, skipping dot folders such as .git. */
function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d)) {
      if (e.startsWith(".")) continue;
      const full = join(d, e);
      if (statSync(full).isDirectory()) walk(full);
      else out.push(relative(dir, full).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

const isText = (bytes: Uint8Array) => !bytes.subarray(0, 8000).includes(0);

/**
 * The privacy rules over the folder and the new name. A finding cites the file and line, never the term.
 * A binary file cannot be checked, so it counts as a hit.
 */
export function privacyHits(dir: string, name: string, denylist: DenyEntry[] | undefined): { rule: string; file: string; message: string }[] {
  const files: Record<string, string> = { "skills/x/NAME": `${name}\n` };
  const hits: { rule: string; file: string; message: string }[] = [];
  for (const f of listFiles(dir)) {
    const bytes = readFileSync(join(dir, f));
    if (isText(bytes)) files[`skills/x/${f}`] = bytes.toString("utf8");
    else hits.push({ rule: "PRIV", file: f, message: "a binary file, which the privacy rules cannot read" });
  }
  const c = { ...collectionFromFiles(files), denylist };
  for (const rule of [PRIV_001, PRIV_002]) {
    for (const v of ("checkCollection" in rule ? rule.checkCollection(c) : []) as CollectionViolation[]) hits.push({ rule: rule.id, file: v.file === "NAME" ? "(the skill name)" : v.file, message: v.message });
  }
  return hits;
}

const yamlValue = (v: unknown) => JSON.stringify(v);

/** SKILL.md with the new name, `status: migrating`, version 0.1.0 and, when given, the Domain. Other keys are kept. */
export function migratingSkillMd(text: string, name: string, domain?: string): string {
  const { frontmatter, body } = parseSkillMd(text);
  const fm: Record<string, unknown> = frontmatter ? { ...frontmatter } : {};
  // The open standard defines metadata as a map from strings to strings.
  const meta: Record<string, string> = Object.fromEntries(Object.entries((fm.metadata ?? {}) as Record<string, unknown>).map(([k, v]) => [k, String(v)]));
  if (domain) meta.domain = domain;
  Object.assign(meta, { version: "0.1.0", status: "migrating" });
  const out: Record<string, unknown> = { ...fm, name, metadata: meta };
  if (!("description" in out)) out.description = "";
  // Flow style: YAML reads JSON values, so every value is JSON-encoded.
  return `---\n${Object.entries(out)
    .map(([k, v]) => `${k}: ${yamlValue(v)}`)
    .join("\n")}\n---\n${frontmatter ? body : text}`;
}

export function importSkill(o: ImportOptions): ImportResult {
  if (!existsSync(o.from) || !statSync(o.from).isDirectory()) return { ok: false, reason: `${o.from} is not a folder` };
  if (!existsSync(join(o.from, "SKILL.md"))) return { ok: false, reason: `${o.from} has no SKILL.md` };
  const name = o.name ?? basename(o.from.replace(/[\\/]+$/, ""));
  if (!NAME_PATTERN.test(name) || name.length > 64) return { ok: false, reason: `"${name}" is not a valid skill name: use lowercase kebab-case, or pass --name` };
  const to = join(o.skillsDir, name);
  if (existsSync(to)) return { ok: false, reason: `A skill named ${name} exists already: pass --name` };
  // The privacy rule runs before anything is copied, and any hit refuses the import.
  const privacy = privacyHits(o.from, name, o.denylist);
  if (privacy.length > 0) return { ok: false, reason: `The privacy rules found ${privacy.length} hit(s), so nothing was copied`, privacy };
  const files = listFiles(o.from);
  if (o.dryRun) return { ok: true, name, files, to };
  cpSync(o.from, to, { recursive: true, filter: (src) => !basename(src).startsWith(".") || src === o.from });
  writeFileSync(join(to, "SKILL.md"), migratingSkillMd(readFileSync(join(to, "SKILL.md"), "utf8"), name, o.domain));
  return { ok: true, name, files, to };
}
