import { expect, test } from "bun:test";
import { shared, skill } from "./texts";

/** How building and planning run in small pieces (ADR 0030): the sentences that several skills rely on. */

/** The numbered step of a skill, with the lines indented under it. */
const step = (text: string, number: number) => text.match(new RegExp(`^${number}\\. .*(?:\\n(?: {3}.*)?(?=\\n|$))*`, "m"))?.[0] ?? "";

const deliver = skill("building-deliver-tickets");

test("each ticket has a branch of its own, and no branch collects them all", () => {
  expect(step(deliver, 4)).toContain("on a branch and in a worktree of its own, from the newest main branch");
  expect(deliver).not.toContain("integration branch");
  expect(skill("planning-slice-plan")).toContain("Give each ticket a branch of its own, in the line \"Checkout: worktree, branch `<branch>`\".");
});

test("at most two tickets are built at once, and only on different files", () => {
  expect(deliver).toContain("- Build at most two tickets at a time. Start one only when it changes no file that a ticket in work, or one that waits for its merge, changes too.");
});

test("a merge is asked alone, and a yes to everything is no yes to it", () => {
  expect(step(deliver, 6)).toContain("ask for this one merge, in a question of its own");
  expect(deliver).toContain("- Each merge needs a yes of its own. One given before the ticket was finished, or to everything, is none.");
  expect(step(deliver, 7)).toContain("go on only with tickets that do not depend on it");
  expect(step(deliver, 6)).toContain("run the checks, and only if they pass, have a pull request's branch pushed and merge.");
  // The next ticket starts before the question, because a dialog holds the session up.
  expect(step(deliver, 6).indexOf("start it first")).toBeGreaterThan(0);
  expect(step(deliver, 6).indexOf("start it first")).toBeLessThan(step(deliver, 6).indexOf("ask for this one merge"));
});

test("one review, one repair and one second look stand in one place, and the building skills point there", () => {
  const rule = shared("checks.md");
  expect(rule).toContain("No second repair follows. If something serious is left after step 4, the change is neither merged nor offered, also on an earlier request. Say what it is, and ask the user");
  expect(step(rule, 1)).toContain("full checks of the project once, before the review");
  expect(step(rule, 3)).toContain("run only the tests that it concerns. Then run the full checks once more.");
  for (const name of ["building-deliver-tickets", "building-implement-change"]) expect(skill(name)).toContain("[the check rule](checks.md)");
  // The reviewer takes a repair alone, or the second look would be a second review.
  expect(skill("building-inspect-changes")).toContain("Or a repair, with the findings that it answers: then read only its diff");
});

test("the final check is done by a helper that did not build, and a failed check starts no new search", () => {
  const rule = shared("checks.md").split("## The final check\n")[1]!;
  expect(rule).toContain("one fresh helper that built and reviewed nothing");
  expect(rule).toContain("looks for nothing else and repairs nothing");
  expect(rule).toContain("A check that fails becomes one new ticket, or a question");
  expect(rule).toContain("the whole Later list");
  // Whoever built it does not mark the check.
  expect(skill("building-implement-change")).not.toContain("marks each one that passes");
  for (const [name, number] of [["building-deliver-tickets", 8], ["building-implement-change", 12]] as const) expect(step(skill(name), number)).toContain("do the final check");
});

test("the clean-up after a merge is asked once in a Mission, and the line in the log is the same everywhere", () => {
  const line = "Clean up after each merge: yes";
  expect(shared("worktrees.md")).toContain(`look in the log of the Mission for "${line}" or "no". If neither is there, ask once`);
  expect(skill("workspace-resume-work", "references/merged.md")).toContain(`"${line}"`);
  expect(shared("worktrees.md")).toContain("remove the worktree and its local branch, now and after every later merge");
  // phases.md asks before each deletion, and names this one exception.
  expect(shared("phases.md")).toContain("Only the clean-up after merges is asked once for the whole Mission.");
  expect(step(deliver, 9)).toContain("Clean up each merged worktree that is still there.");
});

test("a branch that git calls unmerged goes only when the script proves the merge", () => {
  const text = skill("git-arrange-checkouts");
  expect(step(text, 5)).toContain("use `-D` only when `merged.ts`, run again, says `merged` or `no work`");
  expect(text).toContain("- Delete a branch only when the request names it and its work is merged");
});

test("a pull request is merged only after a yes to that one, with its checks passed", () => {
  expect(step(skill("git-open-pull-request"), 1)).toContain("To merge one, check that the user said yes to this one, that the host's checks pass and that nothing conflicts.");
});

test("a trial uses a data store of its own, runs through the script, and leaves only its answer", () => {
  const trial = skill("building-prototype-design", "references/running.md").split("## A trial\n")[1]?.split("\n## ")[0] ?? "";
  expect(trial).toContain("Use a real data store, made for this trial and filled with made-up data. Never open one of the user");
  expect(trial).toContain("Start it with the script");
  expect(trial.indexOf("save the answer")).toBeGreaterThan(0);
  expect(trial.indexOf("save the answer")).toBeLessThan(trial.indexOf("delete its folder"));
  // The rule that nothing runs outside the script stays as it was.
  expect(skill("building-prototype-design")).toContain("- Never run a prototype's code yourself, copy a `.env` file for it, or say that it is safe.");
});

test("up to four decisions are settled in one go, after the missing facts were looked up", () => {
  const text = skill("planning-resolve-ticket");
  expect(text).toContain("- Settle at most four tickets in one go, and none whose answer could change the question or the options of another.");
  const settle = text.match(/^- \*\*Settle them\*\*.*$/m)?.[0] ?? "";
  expect(settle).toContain("one question for each ticket, on one subject, with your recommendation");
  expect(settle.indexOf("look up each fact")).toBeGreaterThan(0);
  expect(settle.indexOf("look up each fact")).toBeLessThan(settle.indexOf("in one dialog"));
});

test("a decision ticket closes after 'enough' only when the user confirmed the recommendation, and the plan and the ticket give the same reason", () => {
  const text = skill("planning-resolve-ticket");
  expect(text).toContain("the ticket stays open until the user confirms the summary");
  const reason = '"user stopped: <why this answer>"';
  expect(text.match(/^ *- `grilling`: .*$/m)?.[0]).toContain(reason);
  expect(text.match(/^- \*\*Close them\*\*.*$/m)?.[0]).toContain(reason);
  expect(skill("planning-grill-plan").match(/^- \*\*Stop at "enough"\*\*.*$/m)?.[0]).toContain(reason);
});

test("an exploration links its sources from where the reader stands", () => {
  expect(skill("exploring").match(/^- \*\*Hand over\*\*.*$/m)?.[0]).toContain("a web address or a full path, never a path from the log's folder");
});

test("a ticket that was offered and not answered is offered again in the next run", () => {
  expect(step(deliver, 2)).toContain("A ticket whose next step is the merge was reviewed: take it back, also when nobody holds it, and after step 3 go to step 6 with it.");
});

test("a ticket with something serious left is not offered, and one built alone closes only after its merge", () => {
  expect(step(deliver, 5)).toContain("With something serious left, it is not offered");
  const alone = skill("building-implement-change", "references/tickets.md").match(/^- _You build it alone_: .*$/m)?.[0] ?? "";
  expect(alone).toContain("close it once its branch is merged, or at once where no merge follows");
  const text = skill("building-implement-change");
  expect(step(text, 10)).not.toContain("settle the ticket");
  expect(step(text, 12)).toContain("With something serious left, do not merge or offer to, even if asked.");
});

test("the next ticket starts from what was merged on the host", () => {
  expect(step(skill("git-arrange-checkouts"), 3)).toContain("run `git fetch` first, and start from the host's when it is ahead");
});

test("a Mission with a finish line is done only when each check is marked", () => {
  expect(shared("worktrees.md")).toContain("With a finish line, the goal is reached only when each check there is marked as passed.");
  expect(skill("workspace-resume-work", "references/merged.md")).toContain("If no Ticket and no check of the finish line is open either");
});

test("a ticket is settled and the final check done in every checkout, not only in a worktree of a Mission", () => {
  expect(step(skill("building-implement-change"), 12)).toContain("In every case, do the final check if the check rule says so");
  expect(skill("building-implement-change", "references/tickets.md")).toContain("at once where no merge follows, such as in the user's own checkout or without a git repo");
});

test("a Mission of one ticket that was merged on the host still gets its final check", () => {
  // Step 7 closes what was merged on the host, and leads to the final check in step 8.
  expect(step(deliver, 1)).toContain("Built work that waits for its final check goes to step 7, also when it is one ticket or none.");
  expect(step(deliver, 1)).toContain("If it is one ticket to build,");
});

test("the final check removes its worktree before anything is asked, because a question ends the turn", () => {
  const rule = shared("checks.md").split("## The final check\n")[1]!;
  expect(step(rule, 3)).toContain("Once the helper has answered, have `git` remove that worktree with its branch.");
  expect(rule.match(/worktree made for this removed/g)).toBeNull();
});

test("a trial whose script refuses says so, keeps nothing and asks", () => {
  const trial = skill("building-prototype-design", "references/running.md").split("## A trial\n")[1]?.split("\n## ")[0] ?? "";
  expect(step(trial, 3)).toContain("If the script stops with an error, nothing ran: say what it printed, delete what step 5 names, and ask how to go on");
});

test("a ticket is given back before the question on it, because a question ends the turn", () => {
  const before = (text: string, first: string, then: string) => {
    expect(text).toContain(first);
    expect(text).toContain(then);
    expect(text.indexOf(first)).toBeLessThan(text.indexOf(then));
  };
  before(step(deliver, 5), "give it back with your question, as in step 6", "or the user was asked");
  before(step(deliver, 6), "have `tracking` give the ticket back, with the merge as its `next` and `waits-for: you`, before you ask, because a question can end the turn.", "ask for this one merge");
  // Nobody works on a ticket without a claim, so it is taken again for the merge.
  before(step(deliver, 6), "After the yes, have `tracking` claim it again", "`git` merge it");
  expect(step(deliver, 7)).toContain("give it back with what went wrong, as in step 6");
  expect(deliver).not.toContain("leave it open and claimed");
  before(step(deliver, 9), "give back each ticket that this run still holds", "ask what happens to that branch");
  before(step(deliver, 9), "Report each ticket", "Only then ask what the clean-up left open");
  // A ticket that waits for the user is not ready, so no run builds it again.
  expect(shared("ticket-files.md")).toContain("it waits for no person, such as with the line `waits-for: you`");
  before(step(skill("building-implement-change"), 12), "Settle the ticket as its reference says, before you ask anything.", "ask what happens to the branch");
  expect(skill("building-implement-change", "references/tickets.md")).toContain("Do that before you ask, because a question can end the turn.");
  const resolve = skill("planning-resolve-ticket").match(/^- \*\*Settle them\*\*.*$/m)?.[0] ?? "";
  before(resolve, "have `tracking` give each of those tickets back, with its question as its `next` and `waits-for: you`", "in one dialog");
});

test("a merged worktree is removed only through the skill that looks for what git deletes without a warning", () => {
  // Another Skill Domain names only the Front Door (DL-001), and the Front Door names the skill.
  for (const text of [step(deliver, 6), shared("worktrees.md")]) {
    expect(text).toContain("read `git` again");
    expect(text).toContain("never remove a worktree yourself");
  }
  expect(skill("git")).toContain("Before a worktree is removed, read `git-arrange-checkouts` for its checks: git deletes an ignored `.env` without a warning.");
  expect(shared("worktrees.md")).toContain("such as an ignored `.env`");
  expect(step(skill("git-arrange-checkouts"), 5)).toContain("once every other worktree is handled, ask whether to delete it");
  // Its question waits for the report, so that it stops neither the next ticket nor the final check.
  expect(step(deliver, 6)).toContain("A question from the clean-up waits for the end of step 9.");
});
