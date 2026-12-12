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
