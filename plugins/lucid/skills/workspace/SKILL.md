---
name: workspace
description: Mission archivist that resumes, saves and deletes earlier work. Use when told to continue or go on in a new chat, or to resume, give up, drop, delete or clear a Mission, save a result in it, or show, set aside or toss its mockups.
argument-hint: "[what to resume, save, show or set aside, the Mission to give up or delete, or all]"
metadata:
  task-type: judgment
  deliverable: the result of the workspace skill that fits the request
  version: 0.6.0
  status: active
  requires: lucid:handoff lucid:workspace-clear-files lucid:workspace-resume-work lucid:workspace-save-result lucid:workspace-show-artifacts lucid:workspace-toss-version
---
## North star

Work that was saved goes on where it stopped, and nothing that is saved is lost by surprise.

## Moves

Input: saved work to resume, save, show, give up or delete, a version to set aside or bring back, or a handoff. Without words, the first row fits. Say "delete" for "clear", "give up" for "drop" and "set aside" for "toss", in each reply, also when nothing was found.

| Situation | Delegate to | Expect back |
|---|---|---|
| work on a goal that may have saved files, at its start or to go on, only "continue", or a session to list | `lucid:workspace-resume-work` | the user's answer, or the Mission's path, what is settled and what comes next |
| a result that a later step or session needs, a repo that needs a worktree to edit in, or a worktree made or removed for a Mission | `lucid:workspace-save-result` | the path of the Workflow File, and of the worktree |
| a Mission to give up, close or open again, or a goal to change | `lucid:workspace-save-result` | its new `status` or goal |
| the Artifacts of a Mission, such as mockups, to look at | `lucid:workspace-show-artifacts` | the path of the gallery, and what it could not show |
| one version of an Artifact to set aside, or one to bring back | `lucid:workspace-toss-version` | its new state, its branch if any, and what stayed and why |
| saved Missions to delete, one or all | `lucid:workspace-clear-files` | what was deleted and what is left |
| the work of this session to pass to another session, agent, tool or person, or a saved handoff to pick up or delete | `lucid:handoff` | the path of the handoff, or the picked one with its next step, or what was deleted |

1. Match the request to one row. If no row fits, say in one line that this command does not cover the request. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, such as branches or ADRs, delete nothing and name the command that fits. Done when one row fits, or none does and the request is settled.
2. Delegate: load the row's skill with the Skill tool and follow it with the request as its input. A skill loaded already in this session needs no second load. Done when that skill reaches its own end.
3. Compose: if another skill sent the request, give it the result and go on with that skill. Otherwise give the user what the skill reported. Done when the result is given.

## Invariants

- Every saved state of a Mission but the text of its Tickets goes through here, from a user or a skill.
- This Front Door only routes and composes. It reads, writes and deletes nothing.

## Definition of done

The user, or the skill that sent the request, holds the result that the row expects back. Stop when the result is given or the request is settled.

## Boundaries

- What needs a git command, such as a commit or removing a branch, is not workspace work.
- Deleting what is not Lucid's, such as build output or ADRs, is not either.
- These fit no row: do as Match says.
