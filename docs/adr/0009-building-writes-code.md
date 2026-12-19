# The building Skill Domain writes code

Lucid used to stop at decisions and Tickets: every Skill Domain produced knowledge, insight, decisions or words, and none changed the user's code. The step after `planning` was left to the agent's defaults, so the plan, its ADRs and its "Done when" lines were easily lost on the way to the code. Lucid now has a `building` Skill Domain at Layer 4 that implements a change, delivers a set of Tickets, prototypes a design, inspects a diff and surveys an architecture. It sits above `planning`, so it can send open decisions there, and `planning` never depends on it. It shares Layer 4 with `authoring`: neither names the other.

## Considered Options

- **Stay out of code, and let users combine Lucid with another skill set**: rejected. Two sets keep their plans and Tickets in different places and in different forms.
- **Put the skills in `planning` and `inquiry`**: rejected. The output of `planning` is decisions and the output of `inquiry` is knowledge, and the boundary between Skill Domains rests on their output.
- **Give `building` a Layer of its own and move `authoring`, `inventory` and `ask` up**: rejected. Nothing needs a link between `building` and `authoring`, so renumbering buys nothing.

## Consequences

- Lucid can now change code, create branches and commit. `building-deliver-tickets` asks before it does, and pushes nothing unasked.
- `planning` cannot name `building` (DL-002). A decision Ticket that needs a prototype says what the prototype must show and waits for the verdict.
- The descriptions of all skills no longer fit in 4,000 characters, so `SIZE-005` allows 5,000. Every session pays for the added text, also one that builds nothing.
- Seven verbs join the closed verb list.
