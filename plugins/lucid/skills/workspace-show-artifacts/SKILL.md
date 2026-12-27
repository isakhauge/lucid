---
name: workspace-show-artifacts
description: Shows a Mission's gallery. Internal to lucid:workspace.
user-invocable: false
allowed-tools: Bash(bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/gallery.ts" "*/artifacts")
metadata:
  task-type: sequential
  deliverable: the gallery of one Mission, open in the browser, with every Artifact that has a readable note
  version: 0.2.0
  status: active
---
## North star

The user looks at the versions side by side, and what Lucid says about them is true.

## Moves

Input: the Mission whose Artifacts to show, or none.

1. Find the folder `artifacts/`. Take the Mission that the request names, or the one that this session works in. Without either, look in the home of Missions, `~/.lucid/missions/` unless the user names another, for Missions with that folder: take the only one, or ask which one. If there is none, say that nothing has been made yet, and stop. Done when you have the folder's full path.
2. Write and open the gallery with [gallery.ts](scripts/gallery.ts):

   ```bash
   bun --cwd=/ "${CLAUDE_SKILL_DIR}/scripts/gallery.ts" "<full path of the Mission>/artifacts"
   ```

   Keep `--cwd=/`: without it, Bun can run code that a prototype left in the working folder. Keep the rest as it stands too, with the quotes and no `/` at the end: only this form runs without a question.

   If the computer has no Bun, make no gallery yourself: give the full path of each page, and say that it was not prepared, so that nothing blocks its internet requests. If the command fails, show its error and stop. Done when the command printed a path, or the user has the pages or the error.
3. Report the path of the gallery, and the question on top with the name of each of its versions. Repeat what the command printed about the internet and, if a version is a mockup, about mockups, and each "not shown" line with its reason. Done when the reply holds them.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Never write or edit `index.html` or a `reach` line. The script does that.
- Run the script again after a page or a note changed, and after a version in code was started or stopped. The gallery shows everything as it was when it was written.
- Say no more about what a page can reach than the script does, and never that it is safe.
- It runs on Bun 1.3.8 or newer.

## Definition of done

The gallery of one Mission, open in the browser, with its path in the reply; or the paths of the pages, with the word that they were not prepared; or the word that nothing has been made yet; or the command's error. Stop when the reply is given.
