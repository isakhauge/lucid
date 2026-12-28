# The map form

A map is one document with one ticket for each open decision: the Workflow File `map.md` with a file per ticket in `decisions/`, or a tracking issue with its child issues. It ends when nothing is left to decide. Building is a separate effort.

## The map

```markdown
## Destination

One paragraph: what exists when the map ends, in the terms of the project's Glossary.

## Notes

Constraints, conventions and sources that every ticket must respect, one per line.

## Decisions so far

- [<ticket title>](<link>): the decision in one line.

## Findings so far

- [<research ticket title>](<link>): what was found, in one line.

## Not yet specified

What cannot be seen yet: areas that need a decision, but whose question cannot be asked until earlier tickets close.

## Out of scope

What the map does not cover, one item per line.
```

## A decision ticket

```markdown
Type: grilling | weighing | research | prototype | task

## Question

The one question this ticket answers.

Decide: the parts the answer must settle, as a list in one sentence.
```

The type says how the ticket gets settled:

| Type | Use it when | Who |
|---|---|---|
| `grilling` | the answer sits in the user's head; the default | with the user |
| `weighing` | known options compete | with the user |
| `research` | a decision waits on a fact from outside sources or from the code | the agent alone |
| `prototype` | nobody can judge the question without something to look at or try | with the user |
| `task` | a decision waits on work, such as getting access to a service | whoever can do it |

- A research ticket has the title "Research: <topic>" and asks for findings instead of a decision.
- A ticket that waits for another says so: "Blocked by <ticket>" in the reply, and `blocked-by` in its file.
- When a ticket closes, its "Result" holds the full decision, and the map gets one line under "Decisions so far". A research ticket has findings instead of a decision, so its line goes under "Findings so far". A map without that part is fine: it gets one with its next finding.
- A ticket that turns out to lie beyond the destination is given up, and the map gets one line under "Out of scope" with the reason.
