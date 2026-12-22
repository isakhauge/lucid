---
name: workspace
description: Mission archivist that resumes, saves, clears and hands off the state of long-running work. Use when asked to resume or save a session or Mission, to clear workflow files, temporary files or .lucid, or for a handoff.
argument-hint: "[what to resume or save, the Mission to clear, all, or handoff]"
metadata:
  task-type: judgment
  deliverable: the result of the workspace skill that fits the request
  version: 0.2.0
  status: active
  requires: lucid:workspace-clear-files lucid:workspace-pack-session lucid:workspace-resume-work lucid:workspace-save-result
---
## North star

Work that was saved goes on where it stopped, and nothing that is saved is lost by surprise.

## Moves

Input: saved work to resume, save, clear or hand off. If it is none of these, decline as in Match.

| Situation | Delegate to | Expect back |
|---|---|---|
| work on a goal that may have saved files, at its start or to go on | `lucid:workspace-resume-work` | the Mission's path, its files, what is settled and what is open |
| a result that a later step or session needs, or a worktree made or removed for a Mission | `lucid:workspace-save-result` | the path of the Workflow File |
| saved Missions to clear, one or all | `lucid:workspace-clear-files` | what was deleted and what is left, or that there was nothing to clear |
| work that goes on in another tool, folder, computer or person | `lucid:workspace-pack-session` | the path of one handoff file |

1. Match the request to one row. If it asks to delete anything that is not Lucid's, such as build output, branches or ADRs, say that this Skill Domain only clears Missions, and stop. If no row fits, say that this Skill Domain keeps the state of Lucid's work and does not cover the request, and stop. Done when one row fits, or the request is declined.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the request as its input. A skill that is loaded already in this session needs no second load. Done when that skill reaches its own end.
3. Compose: if another skill sent the request, give it the result and go on with that skill. Otherwise give the user what the skill reported. Done when the result is where it belongs.

## Invariants

- Every saved state of the Plugin goes through here, from a user or from another skill.
- This Front Door routes each request to the workspace skill that does the work, and composes its result. It reads, writes and deletes nothing itself.

## Definition of done

The user, or the skill that sent the request, holds the result that the row expects back. Stop when the result is given or the request is declined.

## Boundaries

- Anything that needs a git command, such as committing files or removing a branch, is not workspace work.
- Deleting what is not Lucid's, such as build output or ADRs, is not either.
- Decline either as in Match: this Front Door Delegates only to its own rows.
