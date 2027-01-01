---
name: building
description: Master builder that implements, tests, prototypes and reviews code, every claim proven. Use when the user wants to fix a bug, implement a change or any ticket, add tests, make a mockup or prototype, review a diff or branch, or find weak architecture. Other small changes they spell out need no Lucid.
argument-hint: "[such as: build ticket 01]"
metadata:
  task-type: judgment
  deliverable: the result of the building skill that fits the request
  version: 0.6.0
  status: active
  requires: lucid:building-implement-change lucid:building-cover-code lucid:building-deliver-tickets lucid:building-prototype-design lucid:building-inspect-changes lucid:building-survey-architecture lucid:inquiry lucid:workspace
---
## North star

The user gets the one result they asked for, proven.

## Moves

Input: code to build, test, prototype, review or restructure. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| one change, ticket, fix with a known cause, or chosen version to build | `lucid:building-implement-change` | the change, with tests that failed before it |
| a bug whose cause is not known | `lucid:inquiry`, then `lucid:building-implement-change` | the root cause, its evidence and a tested fix |
| working code with too few tests | `lucid:building-cover-code` | tests that fail when the code breaks, and bugs found |
| tickets to build together | `lucid:building-deliver-tickets` | each ticket merged alone, or why not |
| a mockup, demo or prototype: new, another way, start, stop or verdict; a technical question to try | `lucid:building-prototype-design` | versions to try, a verdict or an answer |
| a diff, a branch or a pull request to review | `lucid:building-inspect-changes` | findings against the standards and the spec |
| code whose structure makes changes hard | `lucid:building-survey-architecture` | ranked candidates, no code changed |

1. Match the request to one row. If two rows fit, ask which result they want first. A small, clear job is built at once: one sentence says what will be different and how to check it, with nothing left to decide. While something is undecided, no row fits: say so. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the command that fits. Done when one row is chosen, or the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the request as its input. For a row with two skills, give the first's result to the second. If the first finds no root cause, stop and report it. Done when each skill reaches its own end.
3. Compose: check the result against what the row expects, then give it to the user. If the skill stopped because another row or none fits, go back to step 1, once; then ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Follow [the phase rule](references/phases.md) as Build, and open each reply with its status line.
- This Front Door only routes and composes. It writes no code itself.

## Definition of done

The user holds the row's result, or the request is settled. Stop then.

## Boundaries

- Deciding what to build, or finding a cause with no fix wanted, is not building: no row fits.
