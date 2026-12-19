---
name: building-implement-change
description: Implements one change test-first. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one working change, with tests that failed before it and pass after it
  version: 0.1.0
  status: active
  requires: lucid:git lucid:workspace
---
Input: one change in behavior to build: a ticket, a description, or a bug whose cause is known.

1. Check the input. If it is a set of tickets, a question that needs a prototype, a diff to review, or tests for code that should stay as it is, or if a decision it depends on is open, say so and stop: the Front Door routes the request. Done when the input is one change whose decisions are made.
2. If the change belongs to a saved workflow, Delegate to `lucid:workspace` to find it. Read [the ticket file reference](references/ticket-files.md). If the change is a ticket, read it, check that it is ready, and claim it. When it is in an issue tracker, Delegate that to `lucid:git`. Then read the project's domain documents as [the domain document reference](references/domain-docs.md) says, and the project's own rules for code and tests. Done when you can state the change as what a user, an operator or another system will see, and the ticket, if any, is claimed.
3. Choose the seams. A _seam_ is a public interface where a test can watch the behavior without reaching inside. Prefer one that the project already tests at, and the highest one that shows the change. Name each seam with what a test there catches and what it misses, and ask the user to confirm them. If a ticket or the user already named the seams, or nobody is there to ask, go on and report the choice. Done when the seams are settled.
4. Build in cycles, one behavior at a time, as [the test reference](references/tests.md) says:
   - Write one test at a chosen seam, run it, and see it fail for the reason you expect.
   - Write only the code that makes it pass, and run it again.

   For a bug, the first test is the failure itself. If no seam can show the real failure, say so: that is a finding about the design. If the project has no tests, or the change is one that a test cannot see, such as a text or a style, prove it with a command or a screenshot instead. Done when every part of the change has its proof.
5. Run the project's own checks: the types and the tests near the change after each cycle, and the full set once at the end. Done when all pass, or each failure is shown to exist without your change.
6. Read every change you made. Remove debug output, leftovers and anything the change did not ask for. Leave wider cleanup for a separate change, and name it in the report. Done when every line serves the change.
7. Commit only when asked. If the user asked for a commit, a push or a pull request, or if the workflow that builds a set of tickets asked for a commit on its branch, Delegate it to `lucid:git`. Close the ticket, if any, as the ticket file reference says, and one in an issue tracker through `lucid:git`. Done when the ticket is closed or stays open with its next step.
8. Report what changed in behavior, the seams, the tests with their output before and after, and what is left. Done when the report is given.
