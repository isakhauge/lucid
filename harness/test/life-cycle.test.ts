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

test("a stop in an exploration is a pause, and an older expedition can go on, be handed over or be given up", () => {
  expect(skill("exploring-pursue-goal")).toContain("If the user says to stop, that is a pause: leave the log `open`");
  const older = skill("exploring-pursue-goal", "references/older-logs.md");
  for (const choice of ["Hand over to planning", "Go on", "Give up"]) expect(older).toContain(`- **${choice}**`);
  expect(older).toContain("take Hand over with what the log holds, and start no round");
  expect(older.indexOf("the finish line comes first")).toBeLessThan(older.indexOf("ask what comes next"));
});

test("an exploration has at most three rounds, chooses no way and names planning", () => {
  const text = skill("exploring-pursue-goal");
  expect(text).toContain("- At most three rounds. Choose none of the ways and recommend none.");
  expect(text.match(/^- \*\*Hand over\*\*.*$/m)?.[0]).toContain("`/lucid:planning exploration-<topic>.md`");
  expect(text).toContain("Stop when no question is open, after round 3, or when the user says that it is enough.");
  expect(text.match(/^- \*\*Hand over\*\*.*$/m)?.[0]).toContain("Turn each open question into a `Decision:` when the user has to choose, or into an `Assumed:` line.");
  expect(text).toContain("set the log `dropped`, with the reason");
  // Helpers that work side by side would overwrite each other's lines in mission.md.
  expect(text).toContain("saves nothing in the Mission but its trial, also not through `lucid:inquiry`");
  expect(text).toContain("Let it in only when it blocks a check and these answers lead to different or additional work.");
});

test("a dream takes a goal that the user has, and the finish line waits for a yes", () => {
  const text = skill("dream-elicit-goal");
  expect(text).toContain("For a goal that the user brings, go from Resume straight to Draw the finish line: write no other goals.");
  expect(text).toContain('One starts with "Never:"');
  expect(text).toContain("only the finish line stays a draft");
  expect(text).toContain("two real cases that are unlike each other, with everyday examples and not only printed ones");
});

test("the old command says the new name and leads there", () => {
  const old = skill("expedition");
  expect(old).toContain("has a new name, `/lucid:exploring`");
  expect(old).toMatch(/^  successor: exploring$/m);
});

test("going on until the user is needed still stops before what is hard to take back", () => {
  const rule = shared("phases.md").split("## Go on until you need me")[1]!;
  expect(rule).toContain("Always stop and ask before a merge, publishing, deleting, a cost or a new finish line.");
  expect(rule).toContain('"yes to all"');
});

test("each of the four phases follows the one phase rule, and opens with its status line", () => {
  for (const [door, phase] of [["dream", "Dream"], ["exploring", "Explore"], ["planning", "Plan"], ["building", "Build"]] as const)
    expect(skill(door)).toContain(`- Follow [the phase rule](references/phases.md) as ${phase}, and open each reply with its status line.`);
  expect(shared("phases.md")).toContain("a script counts it, and you count and guess nothing");
});

test("a small, clear job goes straight to building, from building itself and from ask", () => {
  expect(skill("building")).toContain("A small, clear job is built at once: one sentence says what will be different and how to check it, with nothing left to decide.");
  expect(skill("ask-suggest-skills")).toContain("A small, clear job goes straight to `lucid:building`");
});

test("a plan takes an exploration as its input, and its approval shows the finish line and the Later list", () => {
  const text = skill("planning-grill-plan");
  expect(text).toContain("each `Decision:` is an open question with the `Way:` lines as its options, and each `Assumed:` is an assumption to show");
  expect(text.match(/^- \*\*Confirm the summary\*\*.*$/m)?.[0]).toContain("the finish line and the whole Later list");
  for (const last of ["building-deliver-tickets", "building-implement-change", "tracking-move-ticket"]) expect(skill(last)).toContain("Later list");
});

test("a question of a plan is open and waits for the user until it is answered, so that the status line counts it right", () => {
  const text = skill("planning-grill-plan");
  expect(text).toContain("each saved before as an `Open:` entry, with `waits-for: you` for the file");
  expect(text).toContain("mark the `Open:` entry of a question that is answered or deferred as superseded");
});

test("a grilling has no limit, challenges an answer once, and ends when nothing is left or at 'enough'", () => {
  const text = skill("planning-grill-plan");
  expect(text).toContain('- No limit on rounds or on questions. The questions end when none is left, or at "enough".');
  expect(text).not.toContain("at most four questions");
  expect(text).toContain("Challenge an answer once. If the user keeps it, it stands");
  expect(text.match(/^- \*\*Stop at "enough"\*\*.*$/m)?.[0]).toContain("go to Confirm the summary");
  // The phase rule allows the one search of that check, and tells "enough" from "go on until you need me".
  expect(shared("phases.md")).toContain("looks for new facts itself, beyond one quick search to check an answer, or writes code");
  expect(shared("phases.md").split('## "Enough" in a plan\n')[1]?.split("\n## ")[0]).toContain("the user still confirms the summary");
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
  for (const name of ["tracking-move-ticket", "exploring-pursue-goal"]) expect(skill(name)).toMatch(/have `lucid:workspace` offer to close /);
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
  const exploring = skill("exploring-pursue-goal");
  expect(exploring).toContain("`Given: <the user's words>` for each limit or address that they gave");
  expect(exploring.match(/^- \*\*Answer them\*\*.*$/m)?.[0]).toContain("each `Given:` line word for word");
  expect(skill("workspace-save-result", "references/ending.md")).toContain("quote no line of the file");
});

test("a source gets its name when it is complete, and an empty one is read again", () => {
  const rule = shared("research-files.md");
  expect(rule).toContain("Make it in `scratch/` of the Mission");
  expect(rule).toContain("An empty or cut one is not saved");
});

test("a saved file and mission.md get their next step together, through the script", () => {
  expect(skill("workspace-save-result")).toContain("sets the opening lines of the file and of `mission.md`");
});
