---
name: handoff
description: Relay runner that passes a session's work to the next session, agent, tool or person, and picks it up there with nothing lost. Use when work needs handing off or packing up for elsewhere, or a saved handoff, the latest or an earlier one, needs picking up or deleting.
argument-hint: "[nothing, who goes on with the work, or the handoff to pick up or delete]"
metadata:
  task-type: judgment
  deliverable: the result of the handoff skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:handoff-clear-files lucid:handoff-pack-session lucid:handoff-resume-session
---
## North star

Work crosses from one session to the next with nothing lost, and the user explains it once.

## Moves

Input: work to pass on, a saved handoff to pick up, saved handoffs to delete, or nothing. If it is something else, decline as in Match.

| Situation | Delegate to | Expect back | Next step |
|---|---|---|---|
| the work of this session, for a later session or another agent, tool, computer or person | `lucid:handoff-pack-session` | the path of one saved handoff file, and how to go on from it | `/lucid:handoff` in the new session |
| a saved handoff to go on from, the latest or an earlier one | `lucid:handoff-resume-session` | the picked handoff, what changed since, and its next step | the handoff's own next step |
| saved handoffs to delete, one or more or all | `lucid:handoff-clear-files` | what was deleted and what is left, or that there was nothing to clear | none |

1. Match the request to one row. If it says nothing more, let the session decide. A session that has done work before this request, such as a changed file, a finding or a decision, takes the first row. A fresh session takes the second. If no row fits, say that this Skill Domain passes work between sessions and does not cover the request, and stop. Done when one row is chosen.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the request as its input. Done when that skill reaches its own end.
3. Compose: give the user what the skill reported. After a handoff was written, add that `/lucid:handoff` in a new session on this computer offers it. If the skill stopped because the request fits another row, go back to step 1 with that row, once. If a part is missing, say which. Done when the user has the result.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- This Front Door routes each request to the handoff skill that does the work, and composes its result. It reads, writes and deletes no handoff itself.
- Say whether it writes a handoff or picks one up when the request did not say.

## Definition of done

The user holds the path of a saved handoff and how to go on from it, the handoff they picked with its next step, or the report of what was deleted. Stop when the result is given or the request is declined.

## Boundaries

- Going on with a goal from its saved Mission, or saving one result for later, is not a handoff: that state is kept while the work goes on.
- Deleting any other saved file, such as a Mission, is not either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
