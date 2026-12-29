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

test("a worktree that is there already goes through the script, which looks for damage", () => {
  const settle = skill("workspace-save-result").match(/^3\. For a worktree.*$/m)?.[0] ?? "";
  expect(settle).toContain("give its branch as `branch:` in step 4");
  expect(settle).not.toContain("go to step 6");
});

test("one continue gets one question, also for a claimed Ticket, a handoff and a goal that is reached", () => {
  const resume = skill("workspace-resume-work");
  expect(resume).toContain("Ask only once: ");
  expect(resume).toContain("a yes means that no other window has it");
  expect(skill("tracking-move-ticket")).toContain("in their yes to go on with it");
  expect(resume).toContain("or asks itself");
  expect(skill("handoff-resume-session")).toContain("say that you ask the question yourself");
  // The skill that offers the end names the open parts in the same question.
  for (const name of ["tracking-move-ticket", "expedition-pursue-goal"]) expect(skill(name)).toMatch(/have `lucid:workspace` offer to close /);
});

test("the plain words and the older ones both start the right Front Door", () => {
  const description = (name: string) => skill(name).match(/^description: (.*)$/m)?.[1] ?? "";
  for (const word of ["give up", "drop", "delete", "clear", "set aside", "toss"]) expect(description("workspace")).toMatch(new RegExp(`\\b${word}\\b`));
  for (const word of ["given back", "released", "given up", "dropped"]) expect(description("tracking")).toContain(word);
  // Which older word means which plain one.
  const always = ", in each reply, also when nothing was found.";
  expect(skill("workspace")).toContain(`Say "delete" for "clear", "give up" for "drop" and "set aside" for "toss"${always}`);
  expect(skill("tracking")).toContain(`Say "give back" for "release" and "give up" for "drop"${always}`);
  expect(skill("handoff")).toContain(`Say "delete" for "clear"${always}`);
  expect(skill("tracking")).toContain('give back ("release"), update, close, give up ("drop")');
  expect(skill("handoff")).toContain('saved handoffs to delete ("clear")');
});

test("a deletion says that it is for good, and waits for a yes also when the request said to delete", () => {
  for (const name of ["workspace-clear-files", "handoff-clear-files"]) {
    const ask = skill(name).match(/^5\. Ask the user to confirm, even when the request already said to delete\..*$/m)?.[0] ?? "";
    expect(ask).toContain("for good");
    expect(ask).toContain("If the user says no, stop.");
    expect(skill(name)).toContain("- Delete nothing before the user says yes to the list of full paths");
  }
});

test("a skill that talks about a claim asks in plain words", () => {
  for (const text of [shared("ticket-files.md"), skill("tracking-move-ticket"), skill("tracking-list-tickets")]) {
    expect(text).toContain("in another window");
    expect(text).not.toMatch(/\bquiet\b|session is gone/);
  }
});

test("what the user said about the sources is in the file from the start, and goes to each helper", () => {
  const start = skill("inquiry-research-question").match(/^3\. .*$/m)?.[0] ?? "";
  expect(start).toContain("before you search or open anything");
  expect(start).toContain("`Given: ");
  expect(start).toContain("Otherwise save nothing yet");
  const symptom = skill("inquiry-diagnose-bug").match(/^- \*\*State the symptom\*\*.*$/m)?.[0] ?? "";
  expect(symptom).toContain("before you run anything, save `diagnosis-<symptom>.md` as `open`");
  const expedition = skill("expedition-pursue-goal");
  expect(expedition.match(/^- \*\*Open the log\*\*.*$/m)?.[0]).toContain("`Given: ");
  expect(expedition.match(/^- \*\*Run the stage\*\*.*$/m)?.[0]).toContain("each `Given:` line word for word");
  expect(skill("expedition-pursue-goal", "references/stage.md").match(/^- \*\*Send the question\*\*.*$/m)?.[0]).toContain("each `Given:` line");
  expect(skill("expedition-pursue-goal", "references/stage.md")).toContain("Open no source yourself before that");
  expect(skill("workspace-save-result", "references/ending.md")).toContain("quote no line of the file");
});

test("a source gets its name when it is complete, and an empty one is read again", () => {
  const rule = shared("research-files.md");
  expect(rule).toContain("Make it in `scratch/` of the Mission");
  expect(rule).toContain("An empty or cut one is not saved");
});

test("a stage ends through the script, which sets the log and mission.md together", () => {
  const recommend = skill("expedition-pursue-goal", "references/stage.md").match(/^- \*\*Recommend\*\*.*$/m)?.[0] ?? "";
  // The script knows a stage in `next` by its number.
  expect(recommend).toContain("`next: pick the question of stage <the next number>`");
  expect(skill("expedition-pursue-goal")).toContain("`next: run stage <number>: <the pick>`");
  expect(skill("workspace-save-result")).toContain("sets the opening lines of the file and of `mission.md`");
});
