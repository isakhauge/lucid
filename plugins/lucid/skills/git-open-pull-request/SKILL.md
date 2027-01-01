---
name: git-open-pull-request
description: Opens a pull request. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a pull request whose text says what changed, why, and how it was checked
  version: 0.2.0
  status: active
---
## North star

A reviewer who was not there knows what the change does, why, and how far it was checked, and can start on the part that matters.

## Moves

Input: a branch with commits to share, a pull request whose text or commits are out of date, one to merge, or findings to post on one. The same steps hold for a host that calls it a merge request.

1. Check the input. If the work is not committed yet, say so and stop: the Front Door routes the request. The same holds when the commits sit on the main branch and need a branch of their own. To post findings on a pull request, show the text, post it when the user agrees, and go to step 8. To merge one, check that the user said yes to this one, that the host's checks pass and that nothing conflicts. Then merge it as the project's history shows, and go to step 8. Otherwise say what stands in the way. If other uncommitted work is in the checkout, say that it will not be part of the pull request. Done when the input is a branch with commits.
2. Find the remote, the base branch and the tool for the host, such as `gh` or `glab`. Take the base that the user named, otherwise the one the branch started from. Check whether the branch already has a pull request: then update that one. Done when you know the base, and whether the pull request is new.
3. Read every commit and the whole diff from the base. Find the reason for the change in the ticket, the issue or the conversation. If the diff holds a secret, or work that does not belong to this change, say so and ask before you push. Done when you can say what changes for a user, an operator or another system, and why.
4. Write the title and the text. Use the project's pull request template if it has one. Otherwise give, in this order:
   - what changes in behavior, and why;
   - how it was checked: only commands that ran, with their result, and what was not checked;
   - what a reviewer should look at first, and any risk or step for the release;
   - the issues it closes, in the host's own form.

   Write for a reviewer who was not there, in full, plain sentences. Do not list files, which the diff shows. When you update a text, keep what a person wrote and still holds. Done when every claim matches the diff or the output of a command.
5. If the user wants only the text, give it and stop. If there is no remote, no tool or no access, say which one is missing, give the title and the text, and stop. Done when you may go on, or the user has the text.
6. Push the branch, and no other. The request to push or to open a pull request is the agreement to this. If the host refuses because the branch there has other commits, show them and ask. If the user asked only for the push, stop after it and report. Done when the host has every commit.
7. Open the pull request, or update its text. Open it as a draft when the user asks, or when a check fails or a part is missing, and say which. Done when the host gives its link.
8. Report the link, the base, the state of the host's checks if they have started, and what is still open. Done when the report is given.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Report as checked only commands that ran, with their result.
- If the diff holds a secret, as [the secrets rule](references/secrets.md) defines it, say so and ask before you push.
- Push the branch, and no other. Never force a push unasked.
- Do not merge the pull request, and ask no one for a review, unless the user says so.
- Do not link to files in a Mission, which no one else can open.

## Definition of done

A pull request whose text says what changed, why, and how it was checked, with every claim matching the diff or the output of a command; and a report with the link, the base, the host's checks and what is still open. When the user wants only the text, or the host cannot be reached, the title and the text instead. When the user asked only for the push, the pushed branch and a report instead. Stop when the report or the text is given.
