import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, SKILLS_DIR } from "../src/core/paths";

/** A CRLF checkout, as on Windows, counts as LF. */
const read = (...path: string[]) => readFileSync(join(...path), "utf8").replaceAll("\r\n", "\n");
const shared = (name: string) => read(REPO_ROOT, "shared", "references", name);
const skill = (name: string, file = "SKILL.md") => read(SKILLS_DIR, name, file);

test("the workflow file rule has the three states, the user's turn and the lines that the save script writes", () => {
  const rule = shared("workflow-files.md");
  for (const status of ["open", "done", "dropped"]) expect(rule).toContain(`\n- \`${status}\`: `);
  // The script writes these word for word, and the Mission pane reads the third one.
  for (const line of ["- <YYYY-MM-DD>: Opened again, because <reason>", "- <YYYY-MM-DD>: Goal changed, because <reason>. Before: <the old goal>", "waits-for: you"]) expect(rule).toContain(`\`${line}\``);
});

test("a Mission is opened again or gets another goal through the script, with a next step each time", () => {
  const ending = skill("workspace-save-result", "references/ending.md");
  for (const heading of ["Open it again", "Change its goal"]) expect(ending.split(`## ${heading}\n`)[1]?.split("\n## ")[0]).toContain("`next: ");
  expect(ending).toContain("`open-again: ");
  expect(ending).toContain("`change-goal: ");
});

test("the question after a stage has a pause and an end as two choices, and a plain stop is a pause", () => {
  const text = skill("expedition-pursue-goal");
  expect(text).toContain('"Pause, it stays open" and "Finish, write the summary"');
  expect(text).toContain('a plain "stop" is a pause');
});

test("a claim holds the session, and the skill that claims looks for it before it asks", () => {
  expect(shared("ticket-files.md")).toMatch(/^claimed: .*, session <ID>$/m);
  const claim = skill("tracking-move-ticket").match(/^ *- _Claim_.*$/m)?.[0] ?? "";
  expect(claim.indexOf("ID of this session")).toBeGreaterThan(0);
  expect(claim.indexOf("ID of this session")).toBeLessThan(claim.indexOf("another window"));
});

test("a handoff is marked taken after the yes, and the four goals of a dream are saved before the pick", () => {
  const handoff = skill("handoff-resume-session");
  expect(handoff.indexOf("ask whether to start it")).toBeLessThan(handoff.indexOf("`status: taken`"));
  const offer = skill("dream-elicit-goal").match(/^- \*\*Offer the goals\*\*.*$/m)?.[0] ?? "";
  expect(offer.indexOf("save them")).toBeGreaterThan(0);
  expect(offer.indexOf("save them")).toBeLessThan(offer.indexOf("ask which one"));
});
