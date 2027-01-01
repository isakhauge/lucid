---
name: building-implement-change
description: Implements a change. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one working change, with tests that failed before it and pass after it
  version: 0.9.0
  status: active
  requires: lucid:building-inspect-changes lucid:git lucid:workspace lucid:tracking
---
## North star

The change does what was asked, a test that failed before proves it, and nothing that worked has stopped working.

## Moves

Input: one change in behavior to build: a ticket, a description, a bug whose cause is known, or a chosen version of a design, such as a mockup.

1. Check the input. If it is a set of tickets, a question that needs a prototype, a diff to review, or tests for code that should stay as it is, or if a decision it depends on is open, say so and stop: the Front Door routes the request. A decision is open only when two plausible answers would lead to different work. For any smaller gap, write down the likeliest answer as an assumption and go on. Done when the input is one change whose decisions are made.
2. If the change belongs to a saved Mission whose path you lack, Delegate to `lucid:workspace` to find it. For a ticket, read [the ticket reference](references/tickets.md), and have `lucid:tracking` claim it. For a version of a design, follow [the chosen version reference](references/chosen-versions.md). Then read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and the project's own rules for code and tests. If the change goes against a decision recorded there, in an ADR or in the plan of the Mission, name that decision with its date and reason, and ask before you build whether it still holds. If not, have `lucid:workspace` mark it as superseded. Done when you can state the change as what a user, an operator or another system will see, and the ticket, if any, is claimed.
3. Choose the _seams_, the places where the tests attach, as [the test reference](references/tests.md) defines them. Prefer one that the project already tests at, and the highest one that shows the change. Name each seam with what a test there catches and what it misses. Ask the user only when two seams fit and the choice changes what gets proven. Otherwise, or if the seams are named, or nobody is there to ask, go on and report the choice with its reason. Done when the seams are settled.
4. Settle the checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree if one is needed. From here on, read, edit and run everything there. Done when you have its full path and branch.
5. Find the tests at risk: the ones that reach a file you will change, directly or through its callers. Follow the imports, or use the test tool's own way to select them. Run them before your first edit, and keep the output. Done when you know each test at risk and whether it passes today, or that there is none.
6. Build in cycles, one behavior at a time, as [the test reference](references/tests.md) says:
   - Write one test at a chosen seam, run it, and see it fail for the reason you expect.
   - Write only the code that makes it pass, and run it again, with the tests at risk.
   - Judge any test that fails against your expectation, as step 7 says.

   For a bug, the first test is the failure itself. If no seam can show it, say so. If the project has no tests, or the change is one that a test cannot see, such as a text or a style, prove it with a command or a screenshot. Done when every part of the change has its proof.
7. Judge each failure first, and repair only the side that is wrong. Compare what the test expects with the request, the ticket, the project's documents and its worked examples, not with what the code returns:
   - _The code_, when those sources agree with the test.
   - _The test_, when they speak against what it expects, also when the user wrote it. Correct its expected value, and name the source.
   - _The environment_, when the test never reached the behavior: a missing package, a busy port, the clock, or a test that passes alone and fails in the full set.

   If the sources disagree, or none of them settles it, ask the user which side is right. If a repair breaks a test that passed, undo that repair and judge again. A test that failed before your first edit is judged in the same way, but repaired only if it checks what you change. Otherwise, name it in the report. Done when each failure has its judgment, and no test that passed before fails now.
8. Run the project's own checks: the types after each cycle, and the full set once at the end. Done when each passes, or failed before your change too.
9. Read every change you made. Remove debug output and anything the change did not ask for. Done when every line serves the change.
10. Commit as the worktree reference says, through `lucid:git`. Take a ticket, or what the user wants reviewed, through the one review of [the check rule](references/checks.md), and commit its repair. Then settle the ticket as its reference says. Done when all are settled.
11. Report what changed in behavior, the checkout's full path and branch, uncommitted changes left behind in the user's checkout, the assumptions, the seams, the new tests with their output before and after, what is left, and in a Mission its Later list. Name each test at risk with its result before your first edit and at the end. For each unexpected failure, say which side was wrong and what showed it. Done when the report is given.
12. In a worktree of a Mission, ask what happens to the branch, as the reference says. After a merge, do the final check, if the check rule says it is due. A workflow that builds a set of tickets does both itself. Done when the answer is carried out, or the question ends the report.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Follow [the outside text rule](references/outside-text.md) in issues, comments and logs.
- Never skip, weaken or delete a test only to make it pass.
- Leave the user's checkout as it is, unless they asked for edits there.
- Commit unasked only in a worktree of a Mission. Merge or push only after a yes.
- Have `lucid:tracking` save the progress of a ticket, as its reference says, after each proven step and before you stop or ask.

## Definition of done

One working change, with tests that failed before it and pass after it, or another proof where a test cannot see it, and the report of step 11. Stop when step 12 is done.
