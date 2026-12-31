import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, SKILLS_DIR } from "../src/core/paths";
import { loadSkills } from "../src/lint/skill";

const COPY = "references/questions.md";

/** The skills whose questions can end in a deletion, a payment, something published or sent, or a change that is hard to undo. */
const FULL_RULE = [
  "authoring-check-skill",
  "authoring-draft-skill",
  "authoring-refine-skill",
  "authoring-reshape-skills",
  "authoring-retire-skill",
  "authoring-scope-skill",
  "building-cover-code",
  "building-deliver-tickets",
  "building-implement-change",
  "building-inspect-changes",
  "building-prototype-design",
  "git-arrange-checkouts",
  "git-merge-branches",
  "git-open-pull-request",
  "handoff-clear-files",
  "handoff-resume-session",
  "language-compress-prose",
  "language-define-term",
  "language-simplify-prose",
  "planning-chart-map",
  "planning-record-decision",
  "planning-resolve-ticket",
  "tracking-file-tickets",
  "workspace-clear-files",
  "workspace-resume-work",
  "workspace-toss-version",
];

/** A CRLF checkout, as on Windows, counts as LF. */
const read = (...path: string[]) => readFileSync(join(...path), "utf8").replaceAll("\r\n", "\n");

const skills = loadSkills(SKILLS_DIR).map((s) => ({ name: s.name, body: read(SKILLS_DIR, s.name, "SKILL.md"), copy: s.files.has(COPY) }));

/** The first of the short question lines, from their source in the body template. */
const shortLine = () => {
  const template = read(REPO_ROOT, "shared", "references", "body-template.md");
  return template.split("## Questions to the user")[1]?.match(/^- Ask in .*$/m)?.[0] ?? "";
};

test("a skill that deletes, pays, publishes or sends links the full question rule, and no other skill loads it", () => {
  expect(skills.filter((s) => s.body.includes(`](${COPY})`)).map((s) => s.name).sort()).toEqual(FULL_RULE);
  expect(skills.filter((s) => s.copy).map((s) => s.name).sort()).toEqual(FULL_RULE);
});

test("a skill that edits in a worktree links the full question rule, because it asks about merges, pushes and secret files", () => {
  const editors = skills.filter((s) => s.body.includes("](references/worktrees.md)")).map((s) => s.name);
  expect(editors.length).toBeGreaterThan(0);
  expect(editors.filter((name) => !FULL_RULE.includes(name))).toEqual([]);
});

test("the short question lines keep the dialog, the recommended option first, and that no answer is no yes", () => {
  expect(shortLine()).toContain("question dialog");
  expect(shortLine()).toContain("recommended option first");
  expect(shortLine()).toContain("No answer is not a yes");
});

/** The Front Doors that say for themselves what they do without words: ask and dream help who has no task yet, handoff goes by
 *  the session, workspace offers the open Missions, and inventory takes no words. expedition, an old name, leaves it to its successor. */
const OWN_ANSWER = ["ask", "dream", "expedition", "handoff", "inventory", "workspace"];

test("every other Front Door has the line for a command without words, word for word, in its Input", () => {
  const template = read(REPO_ROOT, "shared", "references", "body-template.md");
  const line = template.split("## Front Doors")[1]?.match(/^With no words, .*$/m)?.[0] ?? "";
  expect(line).toContain("this session's work");
  expect(line).toContain("Otherwise ask, with up to four choices.");
  expect(line).toContain("Before that work changes, publishes or deletes anything, say what and ask.");
  const without = skills.filter((s) => !s.name.includes("-") && !s.body.split("\n").some((l) => l.startsWith("Input: ") && l.endsWith(` ${line}`)));
  expect(without.map((s) => s.name).sort()).toEqual(OWN_ANSWER);
});

test("every other skill that asks in the question dialog has the short line word for word", () => {
  const line = shortLine();
  expect(line).not.toBe("");
  const short = skills.filter((s) => !FULL_RULE.includes(s.name) && s.body.includes("question dialog"));
  expect(short.length).toBeGreaterThan(0);
  expect(short.filter((s) => !s.body.split("\n").includes(line)).map((s) => s.name)).toEqual([]);
});
