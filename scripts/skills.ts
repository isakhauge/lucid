// Keeps the skills in order, with no model and no network.
//
//   bun run skills sync    writes the copies of shared/ into the skills that have them, and the catalog of `ask`
//   bun run skills check   names each error, and exits 1 when there is one
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

export const REPO_ROOT = join(import.meta.dir, "..");
export const PLUGIN_ROOT = join(REPO_ROOT, "plugins", "lucid");
export const SKILLS_DIR = join(PLUGIN_ROOT, "skills");
export const LAYERS_FILE = join(SKILLS_DIR, "inventory", "assets", "layers.yaml");

const CATALOG = "ask/references/front-doors.md";
/** The keys of the open Agent Skills format that Lucid uses. Any other key means something to one agent only. */
const KEYS = ["name", "description", "compatibility"];
/** Text that only one agent or model understands. */
const VENDOR = /\b(?:claude|anthropic|openai|codex|gemini|copilot|cursor|sonnet|opus|haiku|gpt-\d\S*)\b|CLAUDE_|AskUserQuestion|\bSkill tool\b|\/?\blucid:[a-z]|\$ARGUMENTS\b/i;

/** The path of a file below `root`, with forward slashes. */
const at = (root: string, path: string) => relative(root, path).replaceAll("\\", "/");
/** A CRLF checkout, as on Windows, counts as LF. */
const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const filesIn = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name)).sort() : [];

const header = (source: string) => {
  const text = `generated-from: ${source}. Edit that file, then run \`bun run skills sync\`.`;
  return source.endsWith(".md") ? `<!-- ${text} -->` : `// ${text}`;
};

export function frontmatter(text: string): Record<string, unknown> | undefined {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  try {
    return match ? (Bun.YAML.parse(match[1]!) as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** What each generated file has to hold, by its path in the skills folder. */
export function generated(root = REPO_ROOT): Map<string, string> {
  const skills = join(root, "plugins", "lucid", "skills");
  const doors = readdirSync(skills).filter((name) => existsSync(join(skills, name, "SKILL.md"))).sort();
  const out = new Map<string, string>();
  for (const file of filesIn(join(root, "shared"))) {
    const path = at(join(root, "shared"), file);
    for (const door of doors) if (existsSync(join(skills, door, path))) out.set(`${door}/${path}`, `${header(`shared/${path}`)}\n${read(file)}`);
  }
  const rows = doors.filter((door) => door !== "ask").map((door) => `- [${door}](../../${door}/SKILL.md): ${String(frontmatter(read(join(skills, door, "SKILL.md")))?.description ?? "")}`);
  if (doors.includes("ask")) out.set(CATALOG, `<!-- generated-from: the description of each Front Door. Run \`bun run skills sync\`. -->\n# Front Doors\n\nEvery Front Door of Lucid but \`ask\`, with its description.\n\n${rows.join("\n")}\n`);
  return out;
}

export function sync(root = REPO_ROOT): string[] {
  const skills = join(root, "plugins", "lucid", "skills");
  return [...generated(root)].filter(([path, text]) => {
    const file = join(skills, path);
    if (existsSync(file) && read(file) === text) return false;
    writeFileSync(file, text);
    return true;
  }).map(([path]) => path);
}

export function check(root = REPO_ROOT): { errors: string[]; warnings: string[] } {
  const skills = join(root, "plugins", "lucid", "skills");
  const errors: string[] = [];
  const warnings: string[] = [];
  const files = filesIn(skills);
  const made = generated(root);

  for (const [path, text] of made) if (!existsSync(join(skills, path)) || read(join(skills, path)) !== text) errors.push(`${path}: out of date, so run \`bun run skills sync\``);
  for (const file of files) {
    const path = at(skills, file);
    if (/\.(?:md|tsx?)$/.test(path) && /^(?:<!--|\/\/) generated-from: shared\//.test(read(file)) && !made.has(path)) errors.push(`${path}: its source in shared/ is gone`);
  }

  for (const door of readdirSync(skills)) {
    const file = join(skills, door, "SKILL.md");
    if (!existsSync(file)) { errors.push(`${door}: has no SKILL.md`); continue; }
    const front = frontmatter(read(file));
    if (!front) { errors.push(`${door}/SKILL.md: has no frontmatter that parses`); continue; }
    if (front.name !== door) errors.push(`${door}/SKILL.md: its name is ${String(front.name)}, not ${door}`);
    const description = typeof front.description === "string" ? front.description : "";
    if (!description.includes("Use when ")) errors.push(`${door}/SKILL.md: its description does not say "Use when …"`);
    if (description.length > 1024) errors.push(`${door}/SKILL.md: its description has ${description.length} characters, and agents take at most 1024`);
    for (const key of Object.keys(front)) if (!KEYS.includes(key)) errors.push(`${door}/SKILL.md: the key ${key} is not one that every agent reads`);
  }

  const linked = new Set<string>();
  for (const file of files.filter((one) => one.endsWith(".md"))) {
    const path = at(skills, file);
    const text = read(file);
    text.split("\n").forEach((line, i) => {
      const found = VENDOR.exec(line);
      if (found) errors.push(`${path}:${i + 1}: "${found[0]}" means something to one agent only`);
    });
    if (/^Skill Brief\.$/m.test(text) && !text.includes("```")) warnings.push(`${path}: is still a Skill Brief`);
    for (const [, target] of text.replace(/```[\s\S]*?```/g, "").matchAll(/\]\(([^)\s#]+)[^)]*\)/g)) {
      if (/^[a-z]+:/i.test(target!)) continue;
      const to = join(dirname(file), target!);
      if (!existsSync(to)) errors.push(`${path}: links to ${target}, which does not exist`);
      else if (at(skills, to).startsWith("..")) errors.push(`${path}: links to ${target}, which is not installed with the skills`);
      linked.add(at(skills, to));
    }
  }
  for (const file of files) {
    const path = at(skills, file);
    if (path.includes("/references/") && !linked.has(path)) errors.push(`${path}: no skill links to it, so no agent reads it`);
  }
  return { errors, warnings };
}

if (import.meta.main) {
  const [command] = process.argv.slice(2);
  if (command === "sync") {
    const written = sync();
    console.log(written.length ? written.map((path) => `written: ${path}`).join("\n") : "Everything is up to date.");
  } else if (command === "check") {
    const { errors, warnings } = check();
    for (const one of warnings) console.warn(`warning: ${one}`);
    for (const one of errors) console.error(`error: ${one}`);
    console.log(`${errors.length} error(s), ${warnings.length} warning(s).`);
    process.exit(errors.length ? 1 : 0);
  } else {
    console.error(`usage: bun ${basename(import.meta.path)} sync|check`);
    process.exit(2);
  }
}
