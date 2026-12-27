import type { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { internalTo, isInternalDescription } from "../lint/skill";

/** The Plugin's plugin name: its skills are the only ones whose aggregates may leave the Store. */
export const OWN_PLUGIN = "lucid";

export const isOwnSkill = (name: string) => name.startsWith(`${OWN_PLUGIN}:`);

export { internalTo, isInternalDescription };

/** The Plugin's Front Doors: its own registered skills whose description lacks the Internal Skill form. */
export function frontDoors(db: Database): Set<string> {
  const rows = db.query("SELECT skill_name, description FROM skill_registry").all() as { skill_name: string; description: string }[];
  return new Set(rows.filter((r) => isOwnSkill(r.skill_name) && !isInternalDescription(r.description)).map((r) => r.skill_name));
}

/**
 * The skills that suggest Front Doors: an Internal Skill that declares more than half of the other Front Doors in
 * `metadata.requires`, and its own Front Door. The Linter keeps that list complete (FD-003), and every other skill
 * declares a few at most. Not all of them, because an older installed version can leave a Front Door here that no skill declares any more.
 */
export function suggesters(db: Database): Set<string> {
  const doors = frontDoors(db);
  const rows = db.query("SELECT skill_name AS skill, description, requires FROM skill_registry WHERE requires IS NOT NULL").all() as { skill: string; description: string; requires: string }[];
  const out = new Set<string>();
  for (const r of rows) {
    const door = internalTo(r.description);
    if (!door || !doors.has(door)) continue;
    const named = new Set(r.requires.split(" ").filter((s) => s !== door && doors.has(s)));
    if (named.size * 2 > doors.size - 1) out.add(r.skill).add(door);
  }
  return out;
}

export interface SkillSource {
  /** The plugin name, or "user" for ~/.claude/skills. */
  source: string;
  /** The namespace for skill names, or undefined for bare names. */
  namespace?: string;
  /** A folder that holds <skill>/SKILL.md. */
  skillsDir: string;
}

/** Installed plugins, the user's own skills, and this repo's plugin. CLAUDE_CONFIG_DIR moves ~/.claude. */
export function skillSources(ownPluginRoot?: string): SkillSource[] {
  const claude = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
  const out: SkillSource[] = [{ source: "user", skillsDir: join(claude, "skills") }];
  const installed = join(claude, "plugins", "installed_plugins.json");
  if (existsSync(installed)) {
    try {
      const plugins = (JSON.parse(readFileSync(installed, "utf8")) as { plugins?: Record<string, { installPath?: string }[]> }).plugins ?? {};
      for (const [id, installs] of Object.entries(plugins)) {
        const name = id.split("@")[0]!;
        for (const i of installs) if (i.installPath) out.push({ source: name, namespace: name, skillsDir: join(i.installPath, "skills") });
      }
    } catch {
      // An unreadable plugin list leaves only the other sources.
    }
  }
  if (ownPluginRoot) out.push({ source: OWN_PLUGIN, namespace: OWN_PLUGIN, skillsDir: join(ownPluginRoot, "skills") });
  return out;
}

/** The description, and `metadata.requires` as single-spaced names. */
function frontmatter(skillMd: string): { description: string; requires: string } | undefined {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skillMd);
  try {
    const fm = m ? (Bun.YAML.parse(m[1]!) as { description?: unknown; metadata?: { requires?: unknown } | null } | null) : undefined;
    const d = fm?.description;
    const r = fm?.metadata?.requires;
    return typeof d === "string" && d.trim() ? { description: d.trim(), requires: typeof r === "string" ? r.trim().split(/\s+/).join(" ") : "" } : undefined;
  } catch {
    return undefined;
  }
}

/** Replaces the registry with the skills found now. Descriptions are public, so the Store may keep them. */
export function syncRegistry(db: Database, sources: SkillSource[]): number {
  const rows = new Map<string, { description: string; requires: string | null; source: string }>();
  for (const s of sources) {
    if (!existsSync(s.skillsDir)) continue;
    for (const dir of readdirSync(s.skillsDir)) {
      const file = join(s.skillsDir, dir, "SKILL.md");
      if (!existsSync(file)) continue;
      const fm = frontmatter(readFileSync(file, "utf8"));
      // Only the Plugin's Linter makes sure that `requires` is complete (REQ-003), so another source's is not known.
      if (fm) rows.set(s.namespace ? `${s.namespace}:${dir}` : dir, { description: fm.description, requires: s.source === OWN_PLUGIN ? fm.requires : null, source: s.source });
    }
  }
  db.transaction(() => {
    db.run("DELETE FROM skill_registry");
    const ins = db.query("INSERT INTO skill_registry (skill_name, description, requires, source, registered_at) VALUES (?, ?, ?, ?, ?)");
    const now = Date.now();
    for (const [name, r] of rows) ins.run(name, r.description, r.requires, r.source, now);
  })();
  return rows.size;
}
