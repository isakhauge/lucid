---
name: workspace-save-result
description: Saves a result as a Workflow File. Internal to lucid:workspace.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: one Workflow File that holds a result in full, in a form that a later session can go on from
  version: 0.1.0
  status: active
  requires: lucid:git
---
Input: a result to save, with the name of its file, such as `plan.md`, and whether it is complete.

1. Check the input. If the result is permanent, such as an ADR, a Glossary entry or a document for the repo, say that it does not go here, and stop. Done when the input is a result that a later step needs.
2. Read [the workflow file reference](references/workflow-files.md). Use the folder that this session already resumed or chose. Otherwise find the state root as the reference says, and take the folder of the same goal, or a new name that is not taken. Done when you have the file's full path.
3. If the platform cannot write files, or the user wants no file, save nothing, say so, and go to step 6. If `.lucid/.gitignore` is missing, write it first, with the one line `*`: git then ignores the whole folder, and the project's own `.gitignore` stays as it is. Done when the folder is ready.
4. If the file exists, read it, update it in place, and keep what still holds. Otherwise write it in the reference's form. Write the result in full, not a summary of it. Done when a newcomer could go on from the file alone.
5. Follow [the secrets rule](references/secrets.md) for everything in the file. Done when a search of the file finds no secret and no personal data.
6. Give back the file's path and its `status`. The skill that made the result also gives the result itself in its reply. Done when the path is given.
