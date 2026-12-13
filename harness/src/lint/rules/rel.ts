import { defineRule, type CollectionViolation } from "../registry";
import { skillMd, VALID, VALID_METADATA } from "./fixture";

export const PLUGIN_JSON = "plugins/isakhauge-skills/.claude-plugin/plugin.json";
export const MARKETPLACE_JSON = ".claude-plugin/marketplace.json";
export const CHANGELOG = "CHANGELOG.md";

/** The latest Release section of CHANGELOG.md: its version and the version it gives each skill. */
export function latestRelease(changelog: string): { version: string; skills: Map<string, string> } | undefined {
  const lines = changelog.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => /^## \d+\.\d+\.\d+/.test(l));
  if (start < 0) return undefined;
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  const skills = new Map<string, string>();
  for (const l of lines.slice(start + 1, end < 0 ? undefined : end)) {
    const m = /^- ([a-z0-9-]+): (?:\S+ → |new at )(\d+\.\d+\.\d+)/.exec(l);
    if (m) skills.set(m[1]!, m[2]!);
  }
  return { version: /^## (\d+\.\d+\.\d+)/.exec(lines[start]!)![1]!, skills };
}

const json = (text: string | undefined) => {
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
};

const fixture = (plugin: string, market: string | undefined, changelog: string | undefined, skillVersion = "0.1.0") => ({
  [PLUGIN_JSON]: JSON.stringify({ name: "isakhauge-skills", version: plugin }),
  ...(market === undefined ? {} : { [MARKETPLACE_JSON]: JSON.stringify({ plugins: [{ name: "isakhauge-skills", version: market }] }) }),
  ...(changelog === undefined ? {} : { [CHANGELOG]: changelog }),
  "skills/fixture-skill/SKILL.md": skillMd({ ...VALID, metadata: { ...VALID_METADATA, version: skillVersion } }),
});

export const REL_001 = defineRule({
  id: "REL-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "Versions agree: `plugin.json`, the plugin's entry in `marketplace.json` and the latest Release in `CHANGELOG.md` carry one version, and each skill's `metadata.version` equals the version that Release gives it.",
  rationale: "`harness release` writes every version in one change; a hand edit to one of them would ship a plugin whose parts disagree on what they are (spec section 13.2).",
  fixtures: {
    pass: [
      { note: "all agree", files: fixture("0.2.0", "0.2.0", "# Changelog\n\n## 0.2.0 - 2026-12-13\n\n- fixture-skill: 0.1.0 → 0.1.1\n", "0.1.1") },
      { note: "no CHANGELOG yet, no version in the marketplace", files: fixture("0.1.0", undefined, undefined) },
    ],
    fail: [
      { note: "marketplace differs", files: fixture("0.2.0", "0.1.0", undefined) },
      { note: "CHANGELOG release differs", files: fixture("0.2.0", undefined, "## 0.3.0 - 2026-12-13\n") },
      { note: "a skill differs from its Release line", files: fixture("0.2.0", undefined, "## 0.2.0 - 2026-12-13\n\n- fixture-skill: new at 0.1.0\n", "0.1.1") },
    ],
  },
  checkCollection(c) {
    const out: CollectionViolation[] = [];
    const plugin = json(c.files.get(PLUGIN_JSON));
    const version = plugin?.version as string | undefined;
    if (!version) return out;
    const entry = (json(c.files.get(MARKETPLACE_JSON))?.plugins as Record<string, unknown>[] | undefined)?.find((p) => p.name === plugin!.name);
    if (entry?.version !== undefined && entry.version !== version)
      out.push({ skill: "", file: MARKETPLACE_JSON, message: `marketplace.json gives ${String(plugin!.name)} version ${String(entry.version)}; plugin.json has ${version}` });
    const changelog = c.files.get(CHANGELOG);
    const latest = changelog ? latestRelease(changelog) : undefined;
    if (latest && latest.version !== version) out.push({ skill: "", file: CHANGELOG, message: `the latest Release in CHANGELOG.md is ${latest.version}; plugin.json has ${version}` });
    for (const s of c.skills) {
      const want = latest?.skills.get(s.name);
      const have = ((s.frontmatter?.metadata ?? {}) as Record<string, unknown>).version;
      if (want && String(have) !== want) out.push({ skill: s.name, file: "SKILL.md", message: `metadata.version is ${String(have)}; the latest Release in CHANGELOG.md gives ${want}` });
    }
    return out;
  },
});
