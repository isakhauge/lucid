import { defineRule } from "../registry";
import { delegatedBy, files, frontDoor, VALID, withFm } from "./fixture";
import { fm, homeDoorOf, isFrontDoor, violation } from "./util";

/** FM-001: SKILL.md exists and its frontmatter parses. Every other rule depends on it. */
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
    if (skill.skillMd === undefined) return [violation("SKILL.md is missing")];
    if (skill.frontmatter === undefined) return [violation("SKILL.md has no frontmatter")];
    if (skill.frontmatter === null) return [violation(`frontmatter does not parse: ${skill.frontmatterError}`)];
    return [];
  },
});

export const OPEN_STANDARD_KEYS = ["name", "description", "license", "compatibility", "metadata", "allowed-tools"];
export const CLAUDE_CODE_KEYS = [
  ...OPEN_STANDARD_KEYS,
  "disable-model-invocation", "user-invocable", "argument-hint", "arguments",
  "context", "agent", "background", "model", "effort",
  "disallowed-tools", "paths",
];
const BANNED: Record<string, string> = {
  when_to_use: "repeats the description and spends the listing budget",
  hooks: "skill hooks are banned in the Plugin",
  shell: "skill shell config is banned in the Plugin",
};

export const FM_002 = defineRule({
  id: "FM-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Frontmatter uses only the `claude-code` Profile's allowlisted keys; `when_to_use`, `hooks` and `shell` are banned.",
  rationale: "A closed key set keeps source skills reviewable and exportable (ADR 0001, spec section 3.2).",
  fixtures: {
    pass: [{ note: "allowlisted keys only", files: files(withFm({ "argument-hint": "[topic]", effort: "high" })) }],
    fail: [
      { note: "banned key when_to_use", files: files(withFm({ when_to_use: "When testing." })) },
      { note: "unknown key", files: files(withFm({ tags: "x" })) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f) return [];
    return Object.keys(f)
      .filter((k) => !CLAUDE_CODE_KEYS.includes(k) || k in BANNED)
      .map((k) => violation(k in BANNED ? `banned key \`${k}\`: ${BANNED[k]}` : `key \`${k}\` is not in the claude-code Profile`));
  },
});

export const FM_003 = defineRule({
  id: "FM-003",
  severity: "error",
  profiles: ["portable"],
  statement: "Portable Export frontmatter uses only the six open-standard keys.",
  rationale: "Only `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` survive outside Claude Code (spec section 3.1).",
  fixtures: {
    pass: [{ note: "six keys only", files: files(withFm({ "user-invocable": undefined })) }],
    fail: [{ note: "Claude Code key in an export", files: files(VALID) }],
  },
  check(skill) {
    const f = fm(skill);
    if (!f) return [];
    return Object.keys(f).filter((k) => !OPEN_STANDARD_KEYS.includes(k)).map((k) => violation(`key \`${k}\` is not in the portable Profile`));
  },
});

export const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const FM_004 = defineRule({
  id: "FM-004",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "`name` is 1-64 characters of lowercase kebab-case, without `claude` or `anthropic`, and equals the folder name.",
  rationale: "The strictest intersection of the three Anthropic sources, so a name is valid on every surface (spec section 3.4).",
  fixtures: {
    pass: [{ note: "kebab-case name equal to the folder", files: files() }],
    fail: [
      { note: "missing name", files: files(withFm({ name: undefined })) },
      { note: "uppercase", name: "Fixture-Skill", files: files(withFm({ name: "Fixture-Skill" })) },
      { note: "reserved word", name: "claude-helper", files: files(withFm({ name: "claude-helper" })) },
      { note: "name differs from folder", files: files(withFm({ name: "other-skill" })) },
      { note: "too long", name: "a".repeat(65), files: files(withFm({ name: "a".repeat(65) })) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f) return [];
    const name = f.name;
    if (typeof name !== "string" || name === "") return [violation("`name` is missing")];
    const out = [];
    if (name.length > 64) out.push(violation("`name` is longer than 64 characters"));
    if (!NAME_PATTERN.test(name)) out.push(violation("`name` is not lowercase kebab-case"));
    if (/claude|anthropic/.test(name)) out.push(violation("`name` contains a reserved word (claude, anthropic)"));
    if (name !== skill.name) out.push(violation(`\`name\` "${name}" differs from the folder "${skill.name}"`));
    return out;
  },
});

export const FM_005 = defineRule({
  id: "FM-005",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "Open-standard fields have their standard types: `description` 1-1,024 characters, `compatibility` at most 500, `allowed-tools` a string, `metadata` a map of strings.",
  rationale: "Values outside the Agent Skills specification fail on other surfaces (spec section 3.5, Agent Skills specification).",
  fixtures: {
    pass: [{ note: "standard types", files: files(withFm({ compatibility: "Needs Bun.", "allowed-tools": "Read Grep" })) }],
    fail: [
      { note: "missing description", files: files(withFm({ description: undefined })) },
      { note: "description over 1,024 characters", files: files(withFm({ description: "x".repeat(1025) })) },
      { note: "allowed-tools as a list", files: files(withFm({ "allowed-tools": ["Read"] })) },
      { note: "metadata value not a string", files: files(withFm({ metadata: { deliverable: "A fixture.", version: 1 } })) },
      { note: "compatibility over 500 characters", files: files(withFm({ compatibility: "x".repeat(501) })) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f) return [];
    const out = [];
    const d = f.description;
    if (typeof d !== "string" || d.trim() === "") out.push(violation("`description` is missing"));
    else if (d.length > 1024) out.push(violation(`\`description\` is ${d.length} characters; the limit is 1,024`));
    if (f.compatibility !== undefined && (typeof f.compatibility !== "string" || f.compatibility.length > 500))
      out.push(violation("`compatibility` must be a string of at most 500 characters"));
    if (f["allowed-tools"] !== undefined && typeof f["allowed-tools"] !== "string")
      out.push(violation("`allowed-tools` must be a space-separated string"));
    if (f.license !== undefined && typeof f.license !== "string") out.push(violation("`license` must be a string"));
    const m = f.metadata;
    if (m !== undefined) {
      if (typeof m !== "object" || m === null || Array.isArray(m)) out.push(violation("`metadata` must be a mapping"));
      else for (const [k, v] of Object.entries(m)) if (typeof v !== "string") out.push(violation(`\`metadata.${k}\` must be a string`));
    }
    return out;
  },
});

const USE_WHEN = "Use when";

/** FM-006: the character by which `Use when …` must start, where truncated listings still show it. */
const USE_WHEN_BY = 300;

/** FM-010's warning line for one Front Door's description. */
export const FRONT_DOOR_DESCRIPTION_CHARS = 300;

/** A Front Door description of exactly n characters: a hook, then a Use when clause, padded. */
const sized = (n: number): string => {
  const head = "Fixture workshop. Use when testing";
  return `${head}${"x".repeat(n - head.length - 1)}.`;
};

export const FM_006 = defineRule({
  id: "FM-006",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "A Front Door's description opens with its Identity Hook and a definition of intent, then one `Use when …` clause starting within the first 300 characters that names every branch of its Skill Domain; a `Not for …, see lucid:<sibling>.` sentence may follow.",
  rationale:
    "The agent picks a Front Door from its description alone. The hook frames what the Domain is, and the trigger must sit early, where truncated listings still show it (spec section 3.5, ADR 0016). The Linter checks the clause and its position; review checks that the hook is the Domain's and that every branch is named.",
  fixtures: {
    pass: [
      { note: "a hook, then Use when", files: files(frontDoor("fixture", "Fixture workshop that turns a rule into examples a reader can run. Use when testing a rule, or when writing an example.")) },
      { note: "Internal Skills are exempt", files: files() },
    ],
    fail: [
      { note: "no Use when", files: files(frontDoor("fixture", "Fixture workshop that turns a rule into examples.")) },
      { note: "Use when past 300", files: files(frontDoor("fixture", `Fixture workshop ${"with many words ".repeat(20)}. Use when testing.`)) },
      { note: "opens with Use when", files: files(frontDoor("fixture", "Use when testing. Fixture workshop that turns a rule into examples.")) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f || !isFrontDoor(skill) || typeof f.description !== "string") return [];
    const d = f.description;
    const at = d.indexOf(USE_WHEN);
    if (at < 0) return [violation("description has no `Use when …` clause")];
    if (at === 0) return [violation("description must open with the Identity Hook and a definition of intent before `Use when …`")];
    if (at > USE_WHEN_BY) return [violation(`\`Use when …\` starts at character ${at}; it must start within the first ${USE_WHEN_BY}`)];
    return [];
  },
});

export const FM_007 = defineRule({
  id: "FM-007",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A description is written in the third person, with no `I` or `you`, no angle brackets and no markdown.",
  rationale:
    "Descriptions are injected into the agent's context; first and second person confuse who acts, and angle brackets and markdown render as noise in the listing (spec section 3.5).",
  fixtures: {
    pass: [{ note: "third person, plain text", files: files() }],
    fail: [
      { note: "second person", files: files(withFm({ description: `You can draft a fixture with this. ${delegatedBy("fixture")}` })) },
      { note: "first person", files: files(withFm({ description: `I draft a fixture. ${delegatedBy("fixture")}` })) },
      { note: "angle brackets", files: files(withFm({ description: `Drafts a <x> fixture. ${delegatedBy("fixture")}` })) },
      { note: "markdown", files: files(withFm({ description: `Drafts a **x** fixture. ${delegatedBy("fixture")}` })) },
    ],
  },
  check(skill) {
    const d = fm(skill)?.description;
    if (typeof d !== "string") return [];
    const out = [];
    if (/\b(I|you|your|my|we)\b/i.test(d.replace(/\bUse when\b/, ""))) out.push(violation("description uses the first or second person"));
    if (/[<>]/.test(d)) out.push(violation("description has angle brackets"));
    if (MARKDOWN.test(d)) out.push(violation("description has markdown"));
    return out;
  },
});

/** Markdown that renders as noise in a one-line listing: emphasis, code, links, headings. */
const MARKDOWN = /\*\*|__|`|\[[^\]]*\]\(|^#|(^|\s)[*_][^\s*_][^*_]*[*_](?=\s|[.,;:]|$)/;

export const FM_008 = defineRule({
  id: "FM-008",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A description is one line.",
  rationale: "The skill listing and the slash-command menu show one line; a line break splits what the agent and the user see (spec section 3.5).",
  fixtures: {
    pass: [{ note: "one line", files: files() }],
    fail: [{ note: "two lines", files: files(withFm({ description: "Drafts a fixture.\nUse when testing." })) }],
  },
  check(skill) {
    const d = fm(skill)?.description;
    if (typeof d !== "string") return [];
    return d.trim().includes("\n") ? [violation("description spans more than one line")] : [];
  },
});

export const FM_009 = defineRule({
  id: "FM-009",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An Internal Skill's description is a verb-first what-clause, then `Internal to lucid:<door>.`, where `<door>` is the Front Door its name starts with; it has no `Use when …` clause.",
  rationale:
    "`user-invocable: false` hides a skill from the menu only, so the agent still reads its description and may load it unasked. Naming the one Front Door that Delegates to it, and offering no trigger, keeps it out of direct use (ADR 0007).",
  fixtures: {
    pass: [
      { note: "the Delegation sentence", files: files() },
      { note: "Front Doors are exempt", files: files(frontDoor("fixture")) },
    ],
    fail: [
      { note: "no Delegation sentence", files: files(withFm({ description: "Drafts a fixture." })) },
      { note: "another Front Door", files: files(withFm({ description: `Drafts a fixture. ${delegatedBy("other")}` })) },
      { note: "a Use when clause", files: files(withFm({ description: `Drafts a fixture. Use when testing. ${delegatedBy("fixture")}` })) },
      { note: "no what-clause", files: files(withFm({ description: delegatedBy("fixture") })) },
      { note: "not verb first", files: files(withFm({ description: `This skill drafts a fixture. ${delegatedBy("fixture")}` })) },
    ],
  },
  check(skill) {
    const d = fm(skill)?.description;
    if (isFrontDoor(skill) || typeof d !== "string") return [];
    const sentence = delegatedBy(homeDoorOf(skill));
    const out = [];
    if (!d.trim().endsWith(sentence)) out.push(violation(`description must end with "${sentence}"`));
    else if (d.trim() === sentence) out.push(violation("description must open with what the skill does"));
    const first = d.trim().split(/\s+/)[0] ?? "";
    if (/^(this|the|a|an|it)$/i.test(first)) out.push(violation(`description starts with "${first}"; start with the verb`));
    if (d.includes(USE_WHEN)) out.push(violation("an Internal Skill's description has no `Use when …` clause; its Front Door carries the triggers"));
    return out;
  },

});

export const FM_010 = defineRule({
  id: "FM-010",
  severity: "warning",
  profiles: ["claude-code"],
  statement: `A Front Door's description is at most ${FRONT_DOOR_DESCRIPTION_CHARS} characters.`,
  rationale:
    "About 240 characters per Front Door keeps the skill listing under SIZE-005 (spec sections 3.5 and 4); 300 is the warning line.",
  fixtures: {
    pass: [
      { note: `exactly ${FRONT_DOOR_DESCRIPTION_CHARS} characters`, files: files(frontDoor("fixture", sized(FRONT_DOOR_DESCRIPTION_CHARS))) },
      { note: "Internal Skills are exempt", files: files(withFm({ description: `Drafts ${"a fixture ".repeat(40)}. ${delegatedBy("fixture")}` })) },
    ],
    fail: [{ note: `${FRONT_DOOR_DESCRIPTION_CHARS + 1} characters`, files: files(frontDoor("fixture", sized(FRONT_DOOR_DESCRIPTION_CHARS + 1))) }],
  },
  check(skill) {
    const d = fm(skill)?.description;
    if (!isFrontDoor(skill) || typeof d !== "string" || d.length <= FRONT_DOOR_DESCRIPTION_CHARS) return [];
    return [violation(`description is ${d.length} characters; a Front Door's warning line is ${FRONT_DOOR_DESCRIPTION_CHARS}`)];
  },
});
