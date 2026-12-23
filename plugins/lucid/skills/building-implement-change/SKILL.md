---
name: building-implement-change
description: Implements one change test-first. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one working change, with tests that failed before it and pass after it
  version: 0.2.0
  status: active
  requires: lucid:git lucid:workspace lucid:tracking
---
## North star

The change does what was asked, a test that failed before proves it, and nothing that worked has stopped working.

## Terms

- _Seam_: a public interface where a test can watch the behavior without reaching inside.

## Moves

Input: one change in behavior to build: a ticket, a description, or a bug whose cause is known.

1. Check the input. If it is a set of tickets, a question that needs a prototype, a diff to review, or tests for code that should stay as it is, or if a decision it depends on is open, say so and stop: the Front Door routes the request. A decision is open only when two plausible answers would lead to different work. For any smaller gap, write down the likeliest answer as an assumption and go on. Done when the input is one change whose decisions are made.
2. If the change belongs to a saved Mission, Delegate to `lucid:workspace` to find it. If the change is a ticket, read it, and have `lucid:tracking` claim it for the branch and the checkout you will build in, which also checks that it is ready and still fits the code and the plan. If it no longer fits, say what changed, and ask before you build. If the workflow that builds a set of tickets says that its run holds the claim, go on without a new one. If the ticket has "Progress", go on from there, in the checkout that holds the work, and run its checks again before you rely on them. Then read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and the project's own rules for code and tests. Done when you can state the change as what a user, an operator or another system will see, and the ticket, if any, is claimed.
3. Choose the seams. Prefer one that the project already tests at, and the highest one that shows the change. Name each seam with what a test there catches and what it misses. Ask the user only when two seams fit and the choice changes what gets proven, such as a test that would miss a part of the change. Otherwise, or if a ticket or the user already named the seams, or nobody is there to ask, go on and report the choice with its reason. Done when the seams are settled.
4. Settle the checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree now if one is needed. From here on, read, edit and run everything in that checkout. If the ticket's claim names another path or branch, have `lucid:tracking` correct it. Done when you have the full path of the checkout and its branch.
5. Find the tests at risk: the ones that reach a file you will change, directly or through its callers. Follow the imports from the tests, or use the test tool's own way to select them. Run them before your first edit, and keep the output. Done when you know each test at risk and whether it passes today, or that there is none.
6. Build in cycles, one behavior at a time, as [the test reference](references/tests.md) says:
   - Write one test at a chosen seam, run it, and see it fail for the reason you expect.
   - Write only the code that makes it pass, and run it again, with the tests at risk.
   - Judge any test that fails against your expectation, as step 7 says, before you repair anything.
   - For a ticket, have `lucid:tracking` save the progress once the step is proven: what holds now and by which test, the branch, the last commit, what is not committed, and what comes next.

   For a bug, the first test is the failure itself. If no seam can show the real failure, say so: that is a finding about the design. If the project has no tests, or the change is one that a test cannot see, such as a text or a style, prove it with a command or a screenshot instead. Done when every part of the change has its proof.
7. Judge each failure first, and repair only the side that is wrong. Compare what the test expects with the request, the ticket, the project's documents and its worked examples, not with what the code returns:
   - _The code_, when those sources agree with the test.
   - _The test_, when they speak against what it expects, also when the user wrote it. Correct its expected value, and name the source.
   - _The environment_, when the test never reached the behavior: a missing package, a busy port, the clock, or a test that passes alone and fails in the full set.

   If the sources disagree, or none of them settles it, ask the user which side is right. If a repair breaks a test that passed, undo that repair, so that you are back at the last state that passed, and judge again. A test that failed before your first edit is judged in the same way, but repaired only if it checks what you change. Otherwise, name it in the report. Done when each failure has its judgment, and no test that passed before fails now.
8. Run the project's own checks: the types after each cycle, and the full set once at the end. Done when all pass, or each failure is shown to exist without your change.
9. Read every change you made. Remove debug output, leftovers and anything the change did not ask for. Done when every line serves the change.
10. Commit as the worktree reference says for this checkout, through `lucid:git`. Then settle the ticket, if any, through `lucid:tracking`. If you build it alone, close it, with what changed, its evidence and where the change is as the result. If you build it for a set of tickets, leave it open and claimed, and save the merge into the integration branch as its next step: that workflow closes it after the merge. Done when the change is committed where the reference asks for it, and the ticket is closed or stays open with its next step.
11. Report what changed in behavior, the full path of the checkout and its branch, uncommitted changes that stayed behind in the user's checkout, the assumptions, the seams, the new tests with their output before and after, and what is left. Name each test at risk with its result before your first edit and at the end. For each failure that was not expected, say which side was wrong and what showed it. Done when the report is given.
12. In a worktree of a Mission, finish as the reference says: ask what happens to the branch, and do what the user answers. If a workflow that builds a set of tickets sent the request, leave this to it. Done when the answer is carried out, or the question stands at the end of the report.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Never skip, weaken or delete a test only to make it pass.
- Compare what a test expects with the request, the ticket, the project's documents and its worked examples, not with what the code returns.
- Leave the files, the branch and the uncommitted changes of the user's checkout as they are, unless the user asked for edits there.
- Commit without a question only in a worktree of a Mission. Merge or push only after a yes.
- Save the progress of a ticket after each proven step, and before you stop or ask a question.
- Leave wider cleanup for a separate change, and name it in the report.

## Definition of done

One working change, with tests that failed before it and pass after it, or another proof where a test cannot see it, and a report of the behavior, the assumptions, the seams, the tests, the checkout with its branch and what is left. Stop when the report is given and the user's answer on the branch, if there is one, is carried out.
