# The map form

A map is one document, usually a tracking issue, with one ticket for each open decision. It ends when nothing is left to decide. Building is a separate effort.

## The map

```markdown
## Destination

One paragraph: what exists when the map ends, in the terms of the project's Glossary.

## Notes

Constraints, conventions and sources that every ticket must respect, one per line.

## Decisions so far

- [<ticket title>](<link>): the decision in one line.

## Not yet specified

What cannot be seen yet: areas that need a decision, but whose question cannot be asked until earlier tickets close.

## Out of scope

What the map does not cover, one item per line.
```

## A decision ticket

```markdown
## Question

The one question this ticket answers.

Decide: the parts the answer must settle, as a list in one sentence.
```

- A research ticket has the title "Research: <topic>" and asks for findings instead of a decision.
- A ticket that waits for another says so: "Blocked by <ticket>".
- When a ticket closes, its resolution comment holds the full decision, and the map gets one line under "Decisions so far".
