import { defineRule } from "../registry";

/** FM-001: the seed rule; the rest of the FM area lands with the frontmatter ticket. */
export const FM_001 = defineRule({
  id: "FM-001",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "Every skill folder has a SKILL.md that opens with YAML frontmatter that parses to a mapping.",
  rationale:
    "The Agent Skills standard identifies a skill by SKILL.md and reads its name and description from the frontmatter; every other rule depends on it.",
  fixtures: {
    pass: [{ note: "frontmatter parses", files: { "SKILL.md": "---\nname: fixture-skill\ndescription: Does a thing.\n---\nBody.\n" } }],
    fail: [
      { note: "no SKILL.md", files: { "README.md": "# Not a skill\n" } },
      { note: "no frontmatter", files: { "SKILL.md": "# Just a heading\n" } },
      { note: "frontmatter is not YAML", files: { "SKILL.md": "---\nname: [unclosed\n---\nBody.\n" } },
      { note: "frontmatter is a list", files: { "SKILL.md": "---\n- a\n- b\n---\nBody.\n" } },
    ],
  },
  check(skill) {
    if (skill.skillMd === undefined) return [{ file: "SKILL.md", message: "SKILL.md is missing" }];
    if (skill.frontmatter === undefined) return [{ file: "SKILL.md", message: "SKILL.md has no frontmatter" }];
    if (skill.frontmatter === null)
      return [{ file: "SKILL.md", message: `frontmatter does not parse: ${skill.frontmatterError}` }];
    return [];
  },
});
