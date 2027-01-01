---
name: building
description: "Master builder that implements, tests, prototypes and reviews code, every claim proven. Use when the user wants to fix a bug, implement a change or any ticket, add tests, make a mockup or prototype, review a diff or branch, or find weak architecture. Other small changes they spell out need no Lucid."
compatibility: Some steps run a script that needs Bun 1.3.8 or newer.
---

## North star

The user gets the one result they asked for, proven.

## Moves

Input: code to build, test, prototype, review or restructure. Otherwise no row fits. With no words, take this session's work if one row clearly fits it. Otherwise ask, with up to four choices. Before that work changes, publishes or deletes anything, say what and ask.

| Situation | Delegate to | Expect back |
|---|---|---|
| one change, ticket, fix with a known cause, or chosen version to build | [building-implement-change](references/building-implement-change.md) | the change, with tests that failed before it |
| a bug with an unknown cause | [inquiry](../inquiry/SKILL.md), then [building-implement-change](references/building-implement-change.md) | the root cause, its evidence and a tested fix |
| working code with too few tests | [building-cover-code](references/building-cover-code.md) | tests that fail when the code breaks, and bugs found |
| tickets to build together, or a final check | [building-deliver-tickets](references/building-deliver-tickets.md) | each ticket merged alone, or why not |
| a mockup, demo or prototype: new, another way, start, stop or verdict; a technical question to try | [building-prototype-design](references/building-prototype-design.md) | versions to try, a verdict or an answer |
| a diff, branch or pull request to review | [building-inspect-changes](references/building-inspect-changes.md) | findings on standards and spec |
| code whose structure makes changes hard | [building-survey-architecture](references/building-survey-architecture.md) | ranked candidates, no code changed |

1. Match the request to one row. If two rows fit, ask which result they want first. A small, clear job is built at once: one sentence says what will be different and how to check it, with nothing left to decide. While something is undecided, no row fits: say so. If no row fits, say in one line that this skill does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits. Done when one row is chosen, or the request is settled.
2. Delegate: read the file in the row's link and follow it with the request as its input. For a row with two skills, give the first's result to the second. If the first finds no root cause, stop and report it. Done when each skill reaches its own end.
3. Compose: check the result against what the row expects, then give it to the user. If the skill stopped because another row or none fits, go back to step 1, once; then ask which result they want. If a part is missing, say which. Done when the user has the result.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Follow [the phase rule](references/phases.md) as Build, and open each reply with its status line.
- This Front Door only routes and composes. It writes no code itself.

## Definition of done

The user holds the row's result, or the request is settled. Stop then.

## Boundaries

- Deciding what to build, or finding a cause with no fix wanted, is not building: no row fits.
