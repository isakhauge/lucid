import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Baseline, JudgedEntry, StaticEntry } from "../eval/baseline";
import { BASELINE_FILE } from "../eval/baseline";
import type { EvalReport } from "../eval/run";
import { CATALOG_SKILL, catalogFiles } from "../lint/catalog";
import { loadSkills } from "../lint/skill";
import { LAYERS_PATH } from "../lint/taxonomy";
import { changelogSection, git, type ReleasePlan } from "./plan";

/** Sets `metadata.version` in a SKILL.md's frontmatter, and nothing else. */
export function setSkillVersion(md: string, version: string): string {
  const end = md.indexOf("\n---", 3);
  const head = md.slice(0, end).replace(/^(\s+version:\s*).*$/m, `$1${version}`);
  return head + md.slice(end);
}

/** Puts the new section above the last Release, drops `## Unreleased`, and creates the file when it is missing. */
export function writeChangelog(existing: string | undefined, section: string): string {
  const text = (existing ?? "# Changelog\n").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^## Unreleased\s*$/i.test(l));
  if (start >= 0) {
    const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
    lines.splice(start, (end < 0 ? lines.length : end) - start);
  }
  const first = lines.findIndex((l) => /^## /.test(l));
  const at = first < 0 ? lines.length : first;
  const before = lines.slice(0, at).join("\n").replace(/\n+$/, "");
  const after = lines.slice(at).join("\n").replace(/^\n+/, "");
  return `${before}\n\n${section}${after ? `\n${after}` : ""}`.replace(/\n+$/, "\n");
}

/** Removes the skill from a Front Door: its routing rows, and its entry in `metadata.requires`. */
export function dropFromFrontDoor(md: string, skill: string): string {
  return md
    .split("\n")
    .filter((l) => !(l.startsWith("|") && l.includes(`:${skill}\``)))
    .join("\n")
    .replace(new RegExp(`(requires:.*?)\\s*lucid:${skill}(?=\\s|$)`, "m"), "$1");
}

/** Marks a capability `retired` with its successor in taxonomy.yaml text. */
export function retireCapability(taxonomy: string, skill: string, successor: string): string {
  const lines = taxonomy.replace(/\r\n/g, "\n").split("\n");
  const i = lines.findIndex((l) => l.trim() === `- name: ${skill}`);
  if (i < 0) return taxonomy;
  // The entry's fields line up with its `name`, two characters after the dash.
  const pad = " ".repeat(lines[i]!.indexOf("-") + 2);
  let j = i + 1;
  while (j < lines.length && lines[j]!.startsWith(pad)) {
    if (lines[j]!.startsWith(`${pad}status:`)) lines[j] = `${pad}status: retired`;
    if (lines[j]!.startsWith(`${pad}successor:`)) lines.splice(j--, 1);
    j++;
  }
  lines.splice(j, 0, `${pad}successor: ${successor}`);
  return lines.join("\n");
}

/** Takes an extra Front Door out of the `doors` of its Skill Domain in layers.yaml text, and an empty `doors` with it. */
export function dropDoor(layers: string, door: string): string {
  const lines = layers.replace(/\r\n/g, "\n").split("\n");
  // Only a door starts its entry with `name`; a Skill Domain has an `id`.
  const i = lines.findIndex((l) => l.trim() === `- name: ${door}`);
  if (i < 0) return layers;
  const pad = " ".repeat(lines[i]!.indexOf("-"));
  let end = i + 1;
  while (end < lines.length && lines[end]!.startsWith(`${pad} `)) end++;
  const only = lines[i - 1]?.trim() === "doors:" && !lines[end]?.startsWith(`${pad}- `);
  lines.splice(only ? i - 1 : i, end - i + (only ? 1 : 0));
  return lines.join("\n");
}

/**
 * Starts the Release's branch in a clean checkout. `undo` drops everything the Release did there and goes back to
 * the branch or commit it started from; it returns what git refused, if anything.
 */
export function startBranch(repoRoot: string, branch: string): { undo(): string | undefined } | undefined {
  const from = git(repoRoot, "symbolic-ref", "--short", "-q", "HEAD").out;
  const start = from ? [from, "--"] : ["--detach", git(repoRoot, "rev-parse", "HEAD").out];
  if (!git(repoRoot, "checkout", "-b", branch).ok) return undefined;
  return {
    undo() {
      // Staged first, so the reset also removes the files the Release created.
      for (const args of [["add", "-A"], ["reset", "--hard"], ["checkout", ...start], ["branch", "-D", branch]])
        if (!git(repoRoot, ...args).ok) return `git ${args.join(" ")}`;
      return undefined;
    },
  };
}

export interface ApplyOptions {
  repoRoot: string;
  pluginDir: string;
  report?: EvalReport;
  /** The static Baseline entry for a skill as it is now: its content hash and lint counts. */
  staticEntry(skill: string): StaticEntry;
}

/** Writes the Release into the working tree: versions, CHANGELOG.md, Baselines and removals. Returns the files it changed. */
export function applyRelease(plan: ReleasePlan, o: ApplyOptions): string[] {
  const changed: string[] = [];
  const write = (rel: string, text: string) => {
    mkdirSync(dirname(join(o.repoRoot, rel)), { recursive: true });
    writeFileSync(join(o.repoRoot, rel), text);
    changed.push(rel);
  };
  const skillsRel = `${o.pluginDir}/skills`;
  for (const s of plan.skills) {
    const dir = `${skillsRel}/${s.skill}`;
    if (s.remove) {
      rmSync(join(o.repoRoot, dir), { recursive: true, force: true });
      changed.push(`${dir}/`);
      const tax = join(o.repoRoot, "taxonomy.yaml");
      if (existsSync(tax)) write("taxonomy.yaml", retireCapability(readFileSync(tax, "utf8"), s.skill, s.successor ?? "none"));
      for (const fd of readdirSync(join(o.repoRoot, skillsRel)).filter((d) => !d.includes("-"))) {
        const p = `${skillsRel}/${fd}/SKILL.md`;
        if (!existsSync(join(o.repoRoot, p))) continue;
        const before = readFileSync(join(o.repoRoot, p), "utf8");
        const after = dropFromFrontDoor(before, s.skill);
        if (after !== before) write(p, after);
      }
      // The Plugin ships its own copy of the Layer Registry.
      for (const p of [LAYERS_PATH, `${o.pluginDir}/${LAYERS_PATH}`]) {
        if (!existsSync(join(o.repoRoot, p))) continue;
        const before = readFileSync(join(o.repoRoot, p), "utf8");
        const after = dropDoor(before, s.skill);
        if (after !== before) write(p, after);
      }
      continue;
    }
    if (s.next !== (s.old ?? s.next) || s.isNew) {
      const md = readFileSync(join(o.repoRoot, dir, "SKILL.md"), "utf8");
      const next = setSkillVersion(md, s.next);
      if (next !== md) write(`${dir}/SKILL.md`, next);
    }
  }
  if (plan.skills.some((s) => s.remove && !s.skill.includes("-"))) {
    const skills = loadSkills(join(o.repoRoot, skillsRel));
    if (skills.some((s) => s.name === CATALOG_SKILL)) for (const [path, text] of Object.entries(catalogFiles(skills))) write(`${skillsRel}/${CATALOG_SKILL}/${path}`, text);
  }
  const pluginJson = `${o.pluginDir}/.claude-plugin/plugin.json`;
  const plugin = JSON.parse(readFileSync(join(o.repoRoot, pluginJson), "utf8")) as Record<string, unknown>;
  write(pluginJson, `${JSON.stringify({ ...plugin, version: plan.pluginNext }, null, 2)}\n`);
  const marketplace = ".claude-plugin/marketplace.json";
  if (existsSync(join(o.repoRoot, marketplace))) {
    const m = JSON.parse(readFileSync(join(o.repoRoot, marketplace), "utf8")) as { plugins: Record<string, unknown>[] };
    const name = plugin.name as string;
    m.plugins = m.plugins.map((p) => (p.name === name ? { ...p, version: plan.pluginNext } : p));
    write(marketplace, `${JSON.stringify(m, null, 2)}\n`);
  }
  const cl = join(o.repoRoot, "CHANGELOG.md");
  write("CHANGELOG.md", writeChangelog(existsSync(cl) ? readFileSync(cl, "utf8") : undefined, changelogSection(plan)));
  // Baselines last: the static entry hashes the skill and lints the Plugin as the Release leaves them.
  for (const s of plan.skills.filter((x) => !x.remove)) {
    const rel = `${skillsRel}/${s.skill}/${BASELINE_FILE}`;
    const basePath = join(o.repoRoot, rel);
    const baseline: Baseline = existsSync(basePath) ? (JSON.parse(readFileSync(basePath, "utf8")) as Baseline) : {};
    baseline.static = o.staticEntry(s.skill);
    // A judged entry only from a run whose Verdict allows it.
    const judged: JudgedEntry | undefined = s.baseline === "judged" ? o.report?.skills.find((r) => r.skill === s.skill)?.judged : undefined;
    if (judged) baseline.judged = judged;
    write(rel, `${JSON.stringify(baseline, null, 2)}\n`);
  }
  return changed;
}
