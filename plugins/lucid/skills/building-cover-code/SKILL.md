---
name: building-cover-code
description: Covers code with tests. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: tests for code that already works, each shown to fail when that code breaks, with no behavior changed
  version: 0.1.1
  status: active
---
## North star

If someone breaks this code tomorrow, a test says so, and nothing about the code changed to get there.

## Principles

- A test that has never failed proves nothing, because it may check nothing.

## Moves

Input: code that already works and has no tests, or too few.

1. Check the input. If the behavior should change, if a bug is to be fixed, or if a diff is to be reviewed, say so and stop: the Front Door routes the request. Done when the input is existing code whose behavior should stay.
2. Read the code, its callers, its existing tests and the project's rules for tests. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Run the existing tests. Done when you know what the code promises its callers, how the project runs tests, and what passes today.
3. Choose what to cover. List the behaviors that a caller relies on: the normal case, each branch, the edges of each range, empty and wrong input, and errors. Put first what would hurt most if it broke, and what changes often. Skip what the tests already cover and what cannot break. Test at the highest public interface that shows the behavior. If the list is long, show it and ask where to stop. Done when each behavior on the list has its place in a test.
4. Write the tests as [the test reference](references/tests.md) says, in the project's own test tool and style. Take each expected value from what the code is meant to do: its docs, its name, its callers or a value worked out by hand. If the project has no test tool, use the one that comes with the language. Done when each listed behavior has a test.
5. Run them. When a test fails, find out which side is wrong. If the test is wrong, correct it. If the code is wrong, you found a bug. Keep the test with the right value, marked as a known failure in the test tool's own way. Done when every test passes or marks a bug.
6. Prove each test. Break the line it guards, see the test fail, and put the line back at once. Choose the break from the kinds in [the test reference](references/tests.md): flip a comparison or its boundary, swap and/or, or delete a statement. Use another kind only where none of these fits the line. One break may prove several tests. When a test still passes, it checks nothing: fix or remove it. Done when each test has failed once for the right reason, and the code is as it was before.
7. If the code cannot be tested without changing it, such as a clock or a network call built into it, say what stands in the way and the smallest change that would open it. Make that change only when the user agrees. Done when nothing stands in the way, or the user knows what does.
8. Run the full checks, and read every change you made: only tests, or also the change that the user agreed to. Done when the checks pass and nothing else has changed.
9. Report the behaviors covered, each break with its kind, its line and the test that failed, each bug found with an input and its wrong result, and what is still not covered. Say what stays unproven: a break shows that a test guards a line, and not that the algorithm is right or that no case is missing. Name the cases of this code that this leaves open. Offer to fix the bugs as a separate change. Done when the report is given.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Take each expected value from what the code is meant to do. Do not copy it from a run of the code.
- Leave a bug that you find as it is, and do not write a test that calls the wrong result right.
- Keep a copy of each file before you break it, and compare afterwards, so that nothing of the break stays.
- Change the code to make it testable only when the user agrees. A line that you broke to prove a test goes back at once.
- Ask before you add a dependency.

## Definition of done

Tests for code that already works, each shown to fail when that code breaks, with no behavior changed, and a report of the behaviors covered, the breaks, the bugs found and what stays unproven. Stop when the report is given.
