import type { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** The Plugin's plugin name: its skills are the only ones whose aggregates may leave the Store. */
export const OWN_PLUGIN = "lucid";

export const isOwnSkill = (name: string) => name.startsWith(`${OWN_PLUGIN}:`);

/** True when a description has the Internal Skill form (`Internal to lucid:<sd>.`): such a skill is Delegated to, never started from a prompt. */
export const isInternalDescription = (description: string) => /\bInternal to [a-z0-9-]+:[a-z0-9-]+\./.test(description);

/** The Plugin's Front Doors: its own registered skills whose description lacks the Internal Skill form. */
export function frontDoors(db: Database): Set<string> {
  const rows = db.query("SELECT skill_name, description FROM skill_registry").all() as { skill_name: string; description: string }[];
  return new Set(rows.filter((r) => isOwnSkill(r.skill_name) && !isInternalDescription(r.description)).map((r) => r.skill_name));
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

function description(skillMd: string): string | undefined {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skillMd);
  try {
    const d = m ? (Bun.YAML.parse(m[1]!) as { description?: unknown } | null)?.description : undefined;
    return typeof d === "string" && d.trim() ? d.trim() : undefined;
  } catch {
    return undefined;
  }
}

/** Replaces the registry with the skills found now. Descriptions are public, so the Store may keep them. */
export function syncRegistry(db: Database, sources: SkillSource[]): number {
  const rows = new Map<string, { description: string; source: string }>();
  for (const s of sources) {
    if (!existsSync(s.skillsDir)) continue;
    for (const dir of readdirSync(s.skillsDir)) {
      const file = join(s.skillsDir, dir, "SKILL.md");
      if (!existsSync(file)) continue;
      const d = description(readFileSync(file, "utf8"));
      if (d) rows.set(s.namespace ? `${s.namespace}:${dir}` : dir, { description: d, source: s.source });
    }
  }
  db.transaction(() => {
    db.run("DELETE FROM skill_registry");
    const ins = db.query("INSERT INTO skill_registry (skill_name, description, source, registered_at) VALUES (?, ?, ?, ?)");
    const now = Date.now();
    for (const [name, r] of rows) ins.run(name, r.description, r.source, now);
  })();
  return rows.size;
}
