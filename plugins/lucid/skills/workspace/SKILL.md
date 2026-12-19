---
name: workspace
description: Clears saved workflow files. Use when asked to clean up, empty or delete Lucid's temporary files or the .lucid folder.
argument-hint: "[the workflow to clear, or all]"
metadata:
  task-type: judgment
  deliverable: the result of the workspace skill that fits the request
  version: 0.1.0
  status: active
  requires: lucid:workspace-clear-files
---
This Front Door routes each request to the workspace skill that does the work, and composes its result. It deletes nothing itself.

| Situation | Delegate to | Expect back |
|---|---|---|
| Workflow Files in `.lucid/` to clear, for one workflow or all | `lucid:workspace-clear-files` | what was deleted and what is left, or that there was nothing to clear |

1. Match the request to the row. If it asks to delete anything outside `.lucid/`, such as build output, branches or ADRs, say that this Skill Domain only clears Lucid's Workflow Files, and stop. Done when the row fits, or the user is told.
2. Delegate: load the row's skill with the Skill tool, by the name in the row, and follow it with the user's request as its input. Done when that skill reaches its own end.
3. Compose: give the user what the skill reported. Done when the user has the result.
