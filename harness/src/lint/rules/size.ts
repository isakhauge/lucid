import { locate } from "../corpus";
import { defineRule } from "../registry";
import type { Skill } from "../skill";
import { charsPerToken, estimateTokens } from "../tokens";
import { files, skillMd, VALID, VALID_METADATA, withFm } from "./fixture";
import { violation } from "./util";

export const BODY_WARN_TOKENS = 2000;
export const BODY_MAX_TOKENS = 5000;
export const REFERENCE_TOC_LINES = 100;
export const REFERENCE_WARN_TOKENS = 10000;
/** The smallest context window Lucid supports. A larger one gives the skill listing more room. */
export const SUPPORTED_CONTEXT_TOKENS = 200_000;
/** Claude Code gives the skill listing 1% of the context window, at 4 characters per token: 8,000 characters for 200,000 tokens. */
export const SKILL_LISTING_CHARS = SUPPORTED_CONTEXT_TOKENS * 0.01 * 4;
export const FRONT_DOOR_MAX_TOKENS = 1000;

/** A text of exactly this many estimated tokens; fixtures sit on both sides of each limit. */
const ofTokens = (tokens: number) => "x".repeat(tokens * charsPerToken());

/** Exactly `lines` lines of text, the table of contents first when given. */
const ofLines = (lines: number, toc = "") => {
  const head = toc === "" ? [] : toc.trimEnd().split("\n");
  return [...head, ...Array.from({ length: lines - head.length }, (_, i) => `Line ${i + 1}.`)].join("\n") + "\n";
};
const TOC = "## Contents\n\n- [Setup](#setup)\n- [Usage](#usage)\n\n";

const tokensOf = (s: Skill) => estimateTokens(s.body);
const references = (s: Skill) => [...s.files].filter(([p]) => p.startsWith("references/") && p.endsWith(".md"));

/** A Front Door is named with the bare Domain id: no hyphen (NAME-001 checks the id). */
export const isFrontDoor = (s: Skill) => !s.name.includes("-");

export const SIZE_001 = defineRule({
  id: "SIZE-001",
  severity: "warning",
  profiles: ["claude-code"],
  statement: `The SKILL.md body is at most ${BODY_WARN_TOKENS.toLocaleString("en-US")} tokens; above that, move detail into references/.`,
  rationale: "The body loads on every invocation; detail that only some runs need belongs in a reference the skill reads on demand (spec section 4).",
  fixtures: {
    pass: [{ note: `exactly ${BODY_WARN_TOKENS} tokens`, files: files(undefined, ofTokens(BODY_WARN_TOKENS)) }],
    fail: [{ note: `${BODY_WARN_TOKENS + 1} tokens`, files: files(undefined, ofTokens(BODY_WARN_TOKENS + 1)) }],
  },
  check(skill) {
    const t = tokensOf(skill);
    return t > BODY_WARN_TOKENS && t <= BODY_MAX_TOKENS ? [violation(`body is about ${t} tokens; move detail into references/ (limit ${BODY_WARN_TOKENS})`)] : [];
  },
});

export const SIZE_002 = defineRule({
  id: "SIZE-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: `The SKILL.md body is at most ${BODY_MAX_TOKENS.toLocaleString("en-US")} tokens.`,
  rationale: "A body this large crowds the context on every run; disclose detail into references, or split the skill (spec section 4).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [{ note: `exactly ${BODY_MAX_TOKENS} tokens`, files: files(undefined, ofTokens(BODY_MAX_TOKENS)) }],
    fail: [{ note: `${BODY_MAX_TOKENS + 1} tokens`, files: files(undefined, ofTokens(BODY_MAX_TOKENS + 1)) }],
  },
  check(skill) {
    const t = tokensOf(skill);
    return t > BODY_MAX_TOKENS ? [violation(`body is about ${t} tokens; disclose detail into references/ or split the skill (limit ${BODY_MAX_TOKENS})`)] : [];
  },
});

/** A table of contents: a "Contents" heading, or two or more anchor links, in the first 30 lines. */
export function hasToc(text: string): boolean {
  const head = text.split(/\r?\n/).slice(0, 30).join("\n");
  return /^#{1,6}\s+(table of )?contents\s*$/im.test(head) || (head.match(/\[[^\]]+\]\(#[^)\s]+\)/g) ?? []).length >= 2;
}

const lineCount = (text: string) => text.replace(/\r?\n$/, "").split(/\r?\n/).length;

export const SIZE_003 = defineRule({
  id: "SIZE-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: `A reference file over ${REFERENCE_TOC_LINES} lines opens with a table of contents.`,
  rationale: "The agent often previews a long reference partially; a table of contents up top shows what the file holds (spec section 4).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [
      { note: `${REFERENCE_TOC_LINES} lines, no table of contents`, files: files(undefined, undefined, { "references/guide.md": ofLines(REFERENCE_TOC_LINES) }) },
      { note: "long, with a Contents heading", files: files(undefined, undefined, { "references/guide.md": ofLines(REFERENCE_TOC_LINES + 1, TOC) }) },
      { note: "long, with anchor links", files: files(undefined, undefined, { "references/guide.md": ofLines(REFERENCE_TOC_LINES + 1, "- [A](#a)\n- [B](#b)\n") }) },
    ],
    fail: [{ note: `${REFERENCE_TOC_LINES + 1} lines, no table of contents`, files: files(undefined, undefined, { "references/guide.md": ofLines(REFERENCE_TOC_LINES + 1) }) }],
  },
  check(skill) {
    return references(skill)
      .filter(([, text]) => lineCount(text) > REFERENCE_TOC_LINES && !hasToc(text))
      .map(([path, text]) => violation(`${lineCount(text)} lines and no table of contents in the first 30 lines`, path));
  },
});

export const SIZE_004 = defineRule({
  id: "SIZE-004",
  severity: "warning",
  profiles: ["claude-code"],
  statement: `A reference file is at most ${REFERENCE_WARN_TOKENS.toLocaleString("en-US")} tokens.`,
  rationale: "A reference that large costs as much as several bodies when read; split it by concept (spec section 4).",
  fixtures: {
    pass: [{ note: `exactly ${REFERENCE_WARN_TOKENS} tokens`, files: files(undefined, undefined, { "references/guide.md": ofTokens(REFERENCE_WARN_TOKENS) }) }],
    fail: [{ note: `${REFERENCE_WARN_TOKENS + 1} tokens`, files: files(undefined, undefined, { "references/guide.md": ofTokens(REFERENCE_WARN_TOKENS + 1) }) }],
  },
  check(skill) {
    return references(skill)
      .map(([path, text]) => [path, estimateTokens(text)] as const)
      .filter(([, t]) => t > REFERENCE_WARN_TOKENS)
      .map(([path, t]) => violation(`about ${t} tokens; split it by concept (limit ${REFERENCE_WARN_TOKENS})`, path));
  },
});

/** One skill's entry in Claude Code's skill listing, with its line break. */
const listingEntry = (name: string, description: string) => `- lucid:${name}: ${description}\n`;

const describedSkills = (skills: Skill[]) => skills.filter((s) => typeof s.frontmatter?.description === "string");

/** The characters that these skills take in the skill listing: names and formatting included. */
export const listingChars = (skills: Skill[]) =>
  describedSkills(skills).reduce((n, s) => n + listingEntry(s.name, s.frontmatter!.description as string).length, 0);

/** A fixture skill at skills/<name>/ whose entry in the skill listing has the given length. */
function listed(name: string, chars: number) {
  const head = "Drafts a fixture. Use when testing a rule, or when writing an example. ";
  const description = head.padEnd(chars - listingEntry(name, "").length, "x");
  return { [`skills/${name}/SKILL.md`]: skillMd({ ...VALID, name, description, metadata: VALID_METADATA }) };
}

export const SIZE_005 = defineRule({
  id: "SIZE-005",
  severity: "error",
  profiles: ["claude-code"],
  statement: `All skills together take at most ${SKILL_LISTING_CHARS.toLocaleString("en-US")} characters in the skill listing, each as \`- lucid:<name>: <description>\` and a line break.`,
  rationale: `Claude Code lists every skill in every session, Internal Skills included, and gives the listing 1% of the context window. Lucid supports windows from ${SUPPORTED_CONTEXT_TOKENS.toLocaleString("en-US")} tokens, which gives ${SKILL_LISTING_CHARS.toLocaleString("en-US")} characters; past that, descriptions are dropped. The user's other skills share this room, so leave as much of it as you can: shorten a description, or merge or retire a skill, and do not raise the limit (spec section 4, ADR 0007).`,
  wholePlugin: true,
  fixtures: {
    pass: [{ note: `exactly ${SKILL_LISTING_CHARS} characters`, files: { ...listed("a-skill", SKILL_LISTING_CHARS / 2), ...listed("b-skill", SKILL_LISTING_CHARS / 2) } }],
    fail: [{ note: `${SKILL_LISTING_CHARS + 1} characters`, files: { ...listed("a-skill", SKILL_LISTING_CHARS / 2), ...listed("b-skill", SKILL_LISTING_CHARS / 2 + 1) } }],
  },
  checkCorpus(c) {
    const total = listingChars(c.skills);
    if (total <= SKILL_LISTING_CHARS) return [];
    // Report on the largest description, the first place to cut.
    const sized = describedSkills(c.skills)
      .map((s) => ({ skill: s.name, chars: (s.frontmatter!.description as string).length }))
      .sort((a, b) => b.chars - a.chars);
    const largest = sized.slice(0, 3).map((x) => `${x.skill} ${x.chars}`).join(", ");
    return [{ ...locate(c, `${c.skillPrefix}${sized[0]!.skill}/SKILL.md`), message: `the skill listing takes ${total} characters, over the limit of ${SKILL_LISTING_CHARS}; shorten a description, or merge or retire a skill (longest descriptions: ${largest})` }];
  },
});

export const SIZE_006 = defineRule({
  id: "SIZE-006",
  severity: "error",
  profiles: ["claude-code"],
  statement: `A Front Door's body is under ${FRONT_DOOR_MAX_TOKENS.toLocaleString("en-US")} tokens.`,
  rationale: "A Front Door only routes: it names the Skill Domain's skills and when to use each, and holds no procedure (spec sections 4 and 5.1).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [
      { note: `${FRONT_DOOR_MAX_TOKENS - 1} tokens`, name: "authoring", files: files(withFm({ name: "authoring" }), ofTokens(FRONT_DOOR_MAX_TOKENS - 1)) },
      { note: "not a Front Door", files: files(undefined, ofTokens(FRONT_DOOR_MAX_TOKENS)) },
    ],
    fail: [{ note: `${FRONT_DOOR_MAX_TOKENS} tokens`, name: "authoring", files: files(withFm({ name: "authoring" }), ofTokens(FRONT_DOOR_MAX_TOKENS)) }],
  },
  check(skill) {
    if (!isFrontDoor(skill)) return [];
    const t = tokensOf(skill);
    return t >= FRONT_DOOR_MAX_TOKENS ? [violation(`Front Door body is about ${t} tokens; it routes only (limit: under ${FRONT_DOOR_MAX_TOKENS})`)] : [];
  },
});
