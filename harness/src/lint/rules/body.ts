import { defineRule } from "../registry";
import { files, withMeta } from "./fixture";
import { status, violation } from "./util";

const normalize = (s: string) => s.toLowerCase().replace(/[-_\s]+/g, " ").trim();

export const BODY_001 = defineRule({
  id: "BODY-001",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "The body does not open with an H1 that restates the skill's name.",
  rationale: "The name is already in the frontmatter; a restating heading spends tokens and says nothing (spec section 3.7).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [{ note: "opens with a step", files: files() }],
    fail: [{ note: "H1 restates the name", files: files(undefined, "# Fixture skill\n\n1. Write it.\n") }],
  },
  check(skill) {
    const first = skill.body.split(/\r?\n/).find((l) => l.trim() !== "");
    const m = first && /^#\s+(.+)$/.exec(first.trim());
    return m && normalize(m[1]!) === normalize(skill.name) ? [violation("the body opens with an H1 that restates the name")] : [];
  },
});

const LINK = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

/** Local link targets in a markdown text: no scheme, no anchor-only links. */
export function localLinks(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(LINK)) {
    const target = m[1]!;
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue;
    out.push(target.split("#")[0]!);
  }
  return out;
}

export const BODY_002 = defineRule({
  id: "BODY-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Local links are relative forward-slash paths to a file in the skill, at most one folder deep.",
  rationale: "Skills load one level of references on demand; absolute, backslash or deep paths break on other machines and surfaces (spec section 3.7).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [{ note: "link to a reference", files: files(undefined, "Read [the guide](references/guide.md) first.\n", { "references/guide.md": "# Guide\n" }) }],
    fail: [
      { note: "absolute path", files: files(undefined, "Read [x](/etc/guide.md).\n") },
      { note: "backslash path", files: files(undefined, "Read [x](references\\guide.md).\n", { "references/guide.md": "x" }) },
      { note: "parent path", files: files(undefined, "Read [x](../other/SKILL.md).\n") },
      { note: "two folders deep", files: files(undefined, "Read [x](references/a/b.md).\n", { "references/a/b.md": "x" }) },
      { note: "missing target", files: files(undefined, "Read [x](references/none.md).\n") },
    ],
  },
  check(skill) {
    const out = [];
    for (const target of localLinks(skill.body)) {
      if (target.includes("\\")) out.push(violation(`link \`${target}\` uses a backslash`));
      else if (target.startsWith("/") || /^[a-z]:/i.test(target)) out.push(violation(`link \`${target}\` is absolute`));
      else if (target.split("/").includes("..")) out.push(violation(`link \`${target}\` leaves the skill folder`));
      else if (target.split("/").length > 2) out.push(violation(`link \`${target}\` is more than one folder deep`));
      else if (!skill.files.has(target.replace(/^\.\//, ""))) out.push(violation(`link \`${target}\` points at a missing file`));
    }
    return out;
  },
});

export const BODY_003 = defineRule({
  id: "BODY-003",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A `scoped` skill is a Skill Brief: its body is not written yet.",
  rationale: "A Skill Brief may sit in the repo, but it must not ship; the warning keeps it visible until draft (spec section 12.3).",
  fixtures: {
    pass: [{ note: "active skill", files: files() }],
    fail: [{ note: "scoped skill", files: files(withMeta({ status: "scoped" }), "A fixture.\n") }],
  },
  check(skill) {
    return status(skill) === "scoped" ? [violation("skill is scoped: run authoring-draft-skill to write its body")] : [];
  },
});

/** The body template's H2 sections, in order (ADR 0017). */
export const TEMPLATE_SECTIONS = ["North star", "Terms", "Principles", "Moves", "Invariants", "Definition of done", "Failure modes", "Boundaries"];
const REQUIRED_SECTIONS = ["North star", "Moves", "Invariants", "Definition of done"];

/** The H2 headings of a markdown body, outside fenced code. */
export function h2Headings(body: string): string[] {
  const out: string[] = [];
  let fenced = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
      if (m) out.push(m[1]!);
    }
  }
  return out;
}

const templateBody = (sections: string[]) => sections.map((s) => `## ${s}\n\nText.\n`).join("\n");

export const BODY_004 = defineRule({
  id: "BODY-004",
  severity: "warning",
  profiles: ["claude-code"],
  statement: `The body's H2 headings are drawn from ${TEMPLATE_SECTIONS.map((s) => `\`${s}\``).join(", ").replace(/, (`[^`]+`)$/, " and $1")}, in that order, and include ${REQUIRED_SECTIONS.map((s) => `\`${s}\``).join(", ").replace(/, (`[^`]+`)$/, " and $1")}.`,
  rationale:
    "One template puts intent first and keeps hard constraints in one place, so every body is read the same way (spec section 3.7, ADR 0017). A `scoped` skill is exempt: its body is one line (BODY-003). It stays a warning while pre-template bodies exist.",
  fixtures: {
    pass: [
      { note: "the four required sections", files: files(undefined, templateBody(REQUIRED_SECTIONS)) },
      { note: "all eight sections", files: files(undefined, templateBody(TEMPLATE_SECTIONS)) },
      { note: "scoped skill is exempt", files: files(withMeta({ status: "scoped" }), "A fixture.\n") },
    ],
    fail: [
      { note: "missing Moves", files: files(undefined, templateBody(["North star", "Invariants", "Definition of done"])) },
      { note: "Invariants before Moves", files: files(undefined, templateBody(["North star", "Invariants", "Moves", "Definition of done"])) },
      { note: "## Identity", files: files(undefined, templateBody(["Identity", ...REQUIRED_SECTIONS])) },
      { note: "## Concepts, an unknown heading", files: files(undefined, templateBody(["North star", "Concepts", "Moves", "Invariants", "Definition of done"])) },
    ],
  },
  check(skill) {
    // Without frontmatter the skill may be a Skill Brief; FM-001 reports it first.
    if (!skill.frontmatter || status(skill) === "scoped") return [];
    const headings = h2Headings(skill.body);
    const out = [];
    let last = -1;
    for (const h of headings) {
      const at = TEMPLATE_SECTIONS.indexOf(h);
      if (at < 0) out.push(violation(`\`## ${h}\` is not a section of the body template`));
      else if (at <= last) out.push(violation(`\`## ${h}\` is out of the template's order`));
      else last = at;
    }
    const missing = REQUIRED_SECTIONS.filter((s) => !headings.includes(s));
    if (missing.length > 0) out.push(violation(`the body lacks ${missing.map((s) => `\`## ${s}\``).join(", ")}`));
    return out;
  },
});
