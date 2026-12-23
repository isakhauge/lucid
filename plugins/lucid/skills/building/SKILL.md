---
name: building
description: Master builder that implements, tests, prototypes and reviews code, with proof for every claim. Use when the user wants to fix a bug, implement a change or tickets, add tests, build a mockup or a throwaway prototype, review a diff or the changes on a branch, or find weak architecture.
argument-hint: "[what you want to build or review]"
metadata:
  task-type: judgment
  deliverable: the result of the building skill that fits the request
  version: 0.2.2
  status: active
  requires: lucid:building-implement-change lucid:building-cover-code lucid:building-deliver-tickets lucid:building-prototype-design lucid:building-inspect-changes lucid:building-survey-architecture lucid:inquiry
---
## North star

The user gets the one building result their request calls for, with proof that it works.

## Moves

Input: code to build, test, prototype, review or restructure. If it is none of these, no row fits.

| Situation | Delegate to | Expect back |
|---|---|---|
| one change, ticket, fix with a known cause, or chosen mockup to build | `lucid:building-implement-change` | the change, with the tests that failed before it and pass after it |
| a bug to fix whose cause is not known | `lucid:inquiry`, then `lucid:building-implement-change` | the root cause with its evidence, then the fix, with a test that failed before it |
| code that already works and has too few tests | `lucid:building-cover-code` | the new tests, each shown to fail when the code breaks, and any bug found, not fixed |
| a set of tickets to build together | `lucid:building-deliver-tickets` | one integration branch with every ticket on it, and the state of each ticket |
| a mockup, a demo, another way to do one, or a verdict on one | `lucid:building-prototype-design` | versions to look at or try, and the verdict once given |
| a diff, a branch or a pull request to review | `lucid:building-inspect-changes` | two separate lists of findings: against the standards and against the spec |
| a codebase whose structure makes changes hard | `lucid:building-survey-architecture` | ranked candidates to restructure, with no code changed |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. While what to build is undecided, no row fits: say that this comes first. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the user's request as its input. For a row with two skills, give the result of the first to the second. If the first finds no root cause, stop there and report it. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row or none, go back to step 1, once; after that, ask the user which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- This Front Door only routes and composes. It writes no code itself.

## Definition of done

The user holds the result that the row expects back. Stop when the result is given or the request is settled.

## Boundaries

- Deciding what to build, or finding a cause with no fix wanted, is not building: no row fits.
