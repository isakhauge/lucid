<!-- generated-from: shared/references/tests.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Tests worth keeping

## A good test

- It states one behavior in the project's own terms, such as "a customer with an expired card cannot check out".
- It attaches at a _seam_: a public interface where the test uses the code as any caller would, and sees the result there. So it survives a rewrite of the code behind it.
- Its expected value comes from somewhere other than the code: a worked example, the spec, or a value checked by hand.

## Warning signs

| Sign | Why it fails | Do instead |
|---|---|---|
| The test breaks when the code is rearranged and the behavior stays | it tests how, not what | move it to a seam |
| The expected value is computed the way the code computes it | it can never disagree with the code | write the value out |
| It checks the database or a private field after a call | it goes around the interface | read the result the way a caller would |
| All tests are written first, then all the code | they test an imagined design | one test, then its code, then the next |
| It passes on its first run | it may not test the change at all | break the code on purpose, and see it fail |

## Breaks that prove a test

Break the code on purpose, see the test fail, and put the code back. These small breaks resemble real faults most often:

| Break | Example |
|---|---|
| flip a comparison or move its boundary | `>=` becomes `>`, or `<` |
| swap and/or | `a && b` becomes `a \|\| b` |
| delete a statement | remove a guard, a call or an assignment |

A break shows that a test guards a line. It does not show that the algorithm is right, or that no case is missing: code that was never written cannot be broken.

## Stand-ins

Replace only what you do not control: an outside service, the clock, chance, and sometimes the disk or the database. Use your own code as it is. Pass such a dependency in from outside, so that a test can hand over its own version, and give each outside operation its own function, so that a stand-in returns one known shape.

Copy the answers of a stand-in, and its failures, from the real thing: from a saved reply, the documentation or the type definitions. When they are invented, the test can pass while the program fails in use.

## Cleanup

Reshape code only while every test passes, and in a step of its own.
