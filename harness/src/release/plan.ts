import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { EvalReport } from "../eval/run";
import { CATALOG_SKILL } from "../lint/catalog";

/** The release plan (spec section 13): bumps from diffs and Conventional Commits, blocks, removals. */

export type Level = "none" | "patch" | "minor" | "major";
const ORDER: Level[] = ["none", "patch", "minor", "major"];
export const maxLevel = (...ls: Level[]): Level => ls.reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a), "none");

export function bump(version: string, level: Level): string {
  const [ma, mi, pa] = version.split(".").map(Number) as [number, number, number];
  if (level === "major") return `${ma + 1}.0.0`;
  if (level === "minor") return `${ma}.${mi + 1}.0`;
  if (level === "patch") return `${ma}.${mi}.${pa + 1}`;
  return version;
}

export interface SkillPlan {
  skill: string;
  status: string;
  old?: string;
  next: string;
  level: Level;
  reasons: string[];
  isNew: boolean;
  /** Deprecated before the last Release: this Release deletes the folder. */
  remove: boolean;
  successor?: string;
  /** "judged" when the report's run records the judged Baseline: its Verdict is "no regression", or it is the first one and every case passed. */
  baseline: "judged" | "static";
}

export interface ReleasePlan {
  since?: string;
  pluginOld: string;
  pluginNext: string;
  level: Level;
  skills: SkillPlan[];
  blocked: string[];
  /** Lines of the `## Unreleased` section, moved into the new section. */
  unreleased: string[];
  standard: { old?: string; next?: string };
  date: string;
}

export interface PlanOptions {
  repoRoot: string;
  /** e.g. plugins/lucid */
  pluginDir: string;
  report?: EvalReport;
  /** A human may raise a bump, never lower it. */
  raise?: Record<string, Level>;
  now?: Date;
}

export const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().replace(/\s+$/, "") };
};

/** The frontmatter of a SKILL.md, or undefined. */
export function frontmatter(md: string | undefined): Record<string, unknown> | undefined {
  const m = md && /^---\r?\n([\s\S]*?)\r?\n---/.exec(md);
  if (!m) return undefined;
  try {
    return (Bun.YAML.parse(m[1]!) ?? undefined) as Record<string, unknown> | undefined;
  } catch {
    return undefined;
  }
}

const meta = (fm: Record<string, unknown> | undefined) => (fm?.metadata ?? {}) as Record<string, unknown>;
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** The bump a commit subject and body ask for. */
export function commitLevel(subject: string, body: string): Level {
  const m = /^(\w+)(\([^)]*\))?(!)?:/.exec(subject);
  if (m?.[3] || /^BREAKING[ -]CHANGE:/m.test(body)) return "major";
  if (!m) return "patch";
  return m[1] === "feat" ? "minor" : "patch";
}

/** Why a commit asks for its bump, in words a user reads in the changelog. */
export const commitReason = (level: Level): string => ({ none: "", patch: "fix", minor: "feature", major: "breaking change" })[level];

/** The minimum bump the diff of one skill asks for, with the reasons. */
export function diffLevel(oldMd: string, newMd: string, added: string[]): { level: Level; reasons: string[] } {
  const a = frontmatter(oldMd);
  const b = frontmatter(newMd);
  const reasons: string[] = [];
  let level: Level = "none";
  const major = (what: string) => {
    level = "major";
    reasons.push(`${what} changed`);
  };
  if (str(meta(a).deliverable) !== str(meta(b).deliverable)) major("the deliverable");
  if (str(a?.name) !== str(b?.name)) major("the name");
  if (str(a?.["disable-model-invocation"]) !== str(b?.["disable-model-invocation"]) || str(a?.["user-invocable"]) !== str(b?.["user-invocable"])) major("the invocation mode");
  if (str(a?.["argument-hint"]) !== str(b?.["argument-hint"])) major("a required input (argument-hint)");
  const resources = added.filter((f) => /^(references|scripts|assets)\//.test(f));
  if (level === "none" && resources.length) {
    level = "minor";
    reasons.push(`new ${resources.join(", ")}`);
  }
  // Line endings and trailing whitespace are not wording; git() trims the end of what it reads.
  const norm = (t: string) => t.replace(/\r\n/g, "\n").replace(/\s+$/, "");
  if (level === "none" && norm(oldMd) !== norm(newMd)) {
    level = "patch";
    reasons.push("wording");
  }
  return { level, reasons };
}

/** The `## Unreleased` section's lines, without its heading. */
export function unreleasedLines(changelog: string | undefined): string[] {
  if (!changelog) return [];
  const lines = changelog.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => /^## Unreleased\s*$/i.test(l));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter((l) => l.trim());
}

/** The lines grouped by top-level bullet, each with its continuation lines: the notes for users, then the regression overrides. */
function notesAndOverrides(unreleased: string[]): { notes: string[]; overrides: string[] } {
  const out = { notes: [] as string[], overrides: [] as string[] };
  let to = out.notes;
  for (const l of unreleased) {
    if (/^\S/.test(l)) to = /^- Override \S+:/.test(l) ? out.overrides : out.notes;
    to.push(l);
  }
  return out;
}

const standardVersionOf = (text: string | undefined) => (text ? /^Version: (\S+)/m.exec(text)?.[1] : undefined);

export function planRelease(o: PlanOptions): ReleasePlan {
  const root = o.repoRoot;
  const skillsRel = `${o.pluginDir}/skills`;
  const since = git(root, "describe", "--tags", "--abbrev=0", "--match", "v*").out || undefined;
  const at = (path: string) => (since ? git(root, "show", `${since}:${path}`) : { ok: false, out: "" });
  const plugin = JSON.parse(readFileSync(join(root, o.pluginDir, ".claude-plugin", "plugin.json"), "utf8")) as { version: string };
  const changelogPath = join(root, "CHANGELOG.md");
  const changelog = existsSync(changelogPath) ? readFileSync(changelogPath, "utf8") : undefined;
  const unreleased = unreleasedLines(changelog);
  // Only skills/<name>/SKILL.md: an eval case may hold a SKILL.md fixture deeper down.
  const top = new RegExp(`^${skillsRel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/([^/]+)/SKILL\\.md$`);
  const skills = git(root, "ls-files", skillsRel).out.split("\n").flatMap((f) => top.exec(f)?.[1] ?? []);
  const plans: SkillPlan[] = [];
  const blocked: string[] = [];
  // A skill's folder at the last Release: here, or in another plugin folder when the plugin was renamed or merged in.
  const before = since ? git(root, "ls-tree", "-r", "--name-only", since).out.split("\n") : [];
  const oldDirOf = (skill: string, dir: string) =>
    before.includes(`${dir}/SKILL.md`) ? dir : before.find((f) => f.endsWith(`/skills/${skill}/SKILL.md`))?.slice(0, -"/SKILL.md".length);

  for (const skill of skills.sort()) {
    const dir = `${skillsRel}/${skill}`;
    const md = readFileSync(join(root, dir, "SKILL.md"), "utf8");
    const fm = frontmatter(md);
    const status = str(meta(fm).status);
    const version = str(meta(fm).version) || "0.1.0";
    if (status === "scoped" || status === "migrating") blocked.push(`${skill} is ${status}: it does not ship until it is active`);
    const oldDir = oldDirOf(skill, dir);
    const old = oldDir ? at(`${oldDir}/SKILL.md`) : { ok: false, out: "" };
    const oldStatus = old.ok ? str(meta(frontmatter(old.out)).status) : "";
    if (status === "deprecated" && oldStatus === "deprecated") {
      plans.push({ skill, status, old: version, next: version, level: "none", reasons: ["deprecated in an earlier Release"], isNew: false, remove: true, successor: str(meta(fm).successor) || "none", baseline: "static" });
      continue;
    }
    const result = o.report?.skills.find((s) => s.skill === skill);
    // A skill below 1.0.0 reaches it in the first Release after its Evals pass and its first Baseline is recorded.
    const passed = !!result && result.cases.length > 0 && result.cases.every((c) => c.passed);
    const first = passed && version.startsWith("0.");
    // With no judged Baseline there is no drop to look for, so a first report counts when every case passed.
    const firstBaseline = passed && result.verdict === "no baseline";
    const baseline = firstBaseline || result?.verdict === "no regression" ? "judged" : "static";
    if (!old.ok) {
      plans.push({ skill, status, next: first ? "1.0.0" : version, level: first ? "major" : "none", reasons: first ? ["Evals pass: first Baseline"] : ["new"], isNew: true, remove: false, baseline });
      continue;
    }
    // Tree to tree, so a moved folder diffs against itself; paths come relative to the skill folder.
    const names = git(root, "diff", "--name-status", `${since}:${oldDir}`, `HEAD:${dir}`).out.split("\n").filter(Boolean);
    if (names.length === 0 && !first && !firstBaseline) continue;
    const added = names.filter((l) => l.startsWith("A")).map((l) => l.split("\t").at(-1)!);
    const d = diffLevel(old.out, md, added);
    const commits = git(root, "log", `${since}..HEAD`, "--format=%s%x1f%b%x1e", "--", dir, oldDir!).out.split("\x1e").map((c) => c.trim()).filter(Boolean);
    const cLevel = maxLevel(...commits.map((c) => commitLevel(c.split("\x1f")[0]!, c.split("\x1f")[1] ?? "")));
    let level = maxLevel(d.level, cLevel === "none" ? "none" : cLevel);
    const reasons = [...d.reasons];
    if (first && level !== "major") {
      level = "major";
      reasons.push("Evals pass: first Baseline");
    }
    if (firstBaseline && !first) reasons.push("first Baseline");
    if (cLevel !== "none" && ORDER.indexOf(cLevel) > ORDER.indexOf(d.level)) reasons.push(commitReason(cLevel));
    const raised = o.raise?.[skill];
    if (raised && ORDER.indexOf(raised) > ORDER.indexOf(level)) {
      level = raised;
      reasons.push(`raised to ${raised} by hand`);
    }
    if (result?.verdict === "confirmed" && !unreleased.some((l) => new RegExp(`^- Override ${skill}: \\S`).test(l)))
      blocked.push(`${skill} has a confirmed regression: refine it, or write "- Override ${skill}: <reason>" under ## Unreleased in CHANGELOG.md`);
    // Below 1.0.0 a breaking change bumps MINOR (Semantic Versioning, item 4): a skill reaches 1.0.0 only by its first Baseline.
    const effective: Level = level === "major" && !first && version.startsWith("0.") ? "minor" : level;
    plans.push({
      skill, status, old: version, next: bump(version, effective), level, reasons, isNew: false, remove: false, baseline,
    });
  }
  // A Front Door (a name with no hyphen) that routes to a removed skill drops the route, and the catalog a removed Front Door: a patch.
  const removed = plans.filter((p) => p.remove);
  const routers = skills.filter((s) => (!s.includes("-") || s === CATALOG_SKILL) && !removed.some((p) => p.skill === s));
  for (const gone of removed) {
    for (const fd of routers) {
      if (!new RegExp(`:${gone.skill}(?![\\w-])`).test(readFileSync(join(root, skillsRel, fd, "SKILL.md"), "utf8"))) continue;
      const p = plans.find((x) => x.skill === fd);
      if (p) {
        p.reasons.push(`drops ${gone.skill}`);
        if (p.level === "none" && !p.isNew) Object.assign(p, { level: "patch", next: bump(p.old!, "patch") });
        continue;
      }
      const version = str(meta(frontmatter(readFileSync(join(root, skillsRel, fd, "SKILL.md"), "utf8"))).version) || "0.1.0";
      plans.push({ skill: fd, status: "active", old: version, next: bump(version, "patch"), level: "patch", reasons: [`drops ${gone.skill}`], isNew: false, remove: false, baseline: "static" });
    }
  }
  plans.sort((a, b) => a.skill.localeCompare(b.skill));
  for (const [skill] of Object.entries(o.raise ?? {})) if (!skills.includes(skill)) blocked.push(`--raise names ${skill}, which is not a skill`);

  // A new or removed skill changes what the plugin can do: at least a MINOR bump (spec section 13.1).
  const level = maxLevel(...plans.map((p) => p.level), plans.some((p) => p.remove || p.isNew) ? "minor" : "none");
  // Below 1.0.0 the plugin's public API is not yet stable: a breaking change bumps MINOR (Semantic Versioning, item 4).
  const pluginLevel: Level = level === "major" && plugin.version.startsWith("0.") ? "minor" : level;
  const pluginNext = since ? bump(plugin.version, pluginLevel) : plugin.version;
  if (since && level === "none") blocked.push(`nothing to release since ${since}`);
  else if (!notesAndOverrides(unreleased).notes.some((l) => !l.startsWith("#")))
    blocked.push('the Release has no note: write what changes for users as "- <change>" lines under ## Unreleased in CHANGELOG.md');
  const standardNow = existsSync(join(root, "standard", "README.md")) ? standardVersionOf(readFileSync(join(root, "standard", "README.md"), "utf8")) : undefined;
  return {
    since, pluginOld: plugin.version, pluginNext, level, skills: plans, blocked, unreleased,
    standard: { old: since ? standardVersionOf(at("standard/README.md").out || undefined) : undefined, next: standardNow },
    date: (o.now ?? new Date()).toISOString().slice(0, 10),
  };
}

/** The new CHANGELOG.md section for the plan: what changed for users first, then the versions. */
export function changelogSection(p: ReleasePlan): string {
  const lines = [`## ${p.pluginNext} - ${p.date}`, ""];
  const { notes, overrides } = notesAndOverrides(p.unreleased);
  if (p.unreleased.length) lines.push("### What changed", ...notes, ...overrides, "");
  lines.push("### Skill versions");
  for (const s of p.skills) {
    // Below 1.0.0 a major change bumps MINOR, so "major" beside 0.2.0 → 0.3.0 would look like an error.
    const level = s.level === "major" && s.next.startsWith("0.") ? "breaking" : s.level;
    if (s.remove) lines.push(`- ${s.skill}: removed (deprecated; successor ${s.successor})`);
    else if (s.isNew) lines.push(`- ${s.skill}: new at ${s.next}${s.level !== "none" ? " (Evals pass: first Baseline)" : ""}`);
    else if (s.level === "none") lines.push(`- ${s.skill}: ${s.next} (unchanged; ${s.reasons.join("; ")})`);
    else lines.push(`- ${s.skill}: ${s.old} → ${s.next} (${level}: ${s.reasons.join("; ")})`);
  }
  const std = p.standard;
  lines.push("", "### Standard", !std.old ? `- ${std.next ?? "unknown"}` : std.old !== std.next ? `- ${std.old} → ${std.next}` : `- ${std.next} (unchanged)`);
  return `${lines.join("\n")}\n`;
}
