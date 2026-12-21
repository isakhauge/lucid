---
name: building
description: Master builder that implements, tests, prototypes and reviews code, with proof for every claim. Use when asked to implement a change or tickets, add tests, build a throwaway prototype, review a diff or the changes on a branch, or find weak architecture.
argument-hint: "[what you want to build or review]"
metadata:
  task-type: judgment
  deliverable: the result of the building skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:building-implement-change lucid:building-cover-code lucid:building-deliver-tickets lucid:building-prototype-design lucid:building-inspect-changes lucid:building-survey-architecture lucid:inquiry
---
## North star

The user gets the one building result their request calls for, from the skill that owns it, with proof that it works.

## Moves

Input: code to build, test, prototype, review or restructure. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| one change, one ticket or one fix with a known cause to build | `lucid:building-implement-change` | the change, with the tests that failed before it and pass after it |
| a bug to fix whose cause is not known | `lucid:inquiry`, then `lucid:building-implement-change` | the root cause with its evidence, then the fix, with a test that failed before it |
| code that already works and has too few tests | `lucid:building-cover-code` | the new tests, each shown to fail when the code breaks, and any bug found, not fixed |
| a set of tickets to build together | `lucid:building-deliver-tickets` | one integration branch with every ticket on it, and the state of each ticket |
| a design question that nobody can judge without something to try or look at | `lucid:building-prototype-design` | a throwaway prototype to run, and the verdict once the user gave it |
| a diff, a branch or a pull request to review | `lucid:building-inspect-changes` | two separate lists of findings: against the standards and against the spec |
| a codebase whose structure makes changes hard | `lucid:building-survey-architecture` | ranked candidates to restructure, with no code changed |

1. Match the request to one row. If two rows fit, ask the user which result they want, or which comes first, in the words of the two rows. If what to build is still undecided, say that this must be settled first, and stop. If no row fits, say that this Skill Domain builds, tests and reviews code and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. For a row with two skills, give the result of the first to the second. If the first finds no root cause, stop there and report it. Done when each skill reaches its own end.
3. Compose: check that the result is what the row expects back, then give it to the user. If the skill stopped because the request fits another row, go back to step 1 with that row. If that row has already stopped once, ask the user which result they want. If it stopped because the request is outside this Skill Domain, decline as in step 1. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the building skill that does the work, and composes its result. It writes no code itself.

## Definition of done

The user holds the result of the building skill that fits the request, in the shape its row expects back, with any missing part named. Stop when the result is given or the request is declined.

## Boundaries

- Deciding what to build is not building: its output is decisions.
- Finding a cause with no fix wanted is not building: its output is knowledge.
- Decline either as in Match: this Front Door Delegates only to its own rows.
