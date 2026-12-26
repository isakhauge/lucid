---
name: git-commit-changes
description: Commits changes. Internal to lucid:git.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: git commits that each have one purpose, with a message that explains the reason
  version: 0.1.3
  status: active
---
## North star

Someone who reads the history in a year can tell from each commit what changed and why, and can undo it alone.

## Moves

Input: uncommitted work in a git repo.

1. Check the input. If there is no git repo, nothing to commit, or the user wants work shared that is already committed, say so and stop: the Front Door routes the request. If a merge or a rebase is unfinished, or files hold conflict markers, say which and stop. Done when there is work to commit and the repo is in a normal state.
2. Read the whole change: `git status`, the staged and the unstaged diff, and each new file. Read the last commits too, for the form of their messages, and any rule on commits in files such as `CONTRIBUTING.md`, `AGENTS.md` or `CLAUDE.md`. Done when you can say what each change is for.
3. Leave out what does not belong in git: files that can hold a secret, such as `.env` or a key, build output, debug leftovers, and large files made by a tool. Name each one to the user with the reason. Done when every changed file is in or out.
4. Group what is left by purpose. A fix and a rename are two commits, also within one file. If the user staged a part, that part is a commit of its own. Order the commits so that each one works on top of those before it. Done when each change is in one group.
5. Check the branch. If it is the main branch and the project takes changes through pull requests, propose a branch name and ask before you commit. If the user or the skill that sent the request named the branch or the commits, do as they said. Done when the branch is settled.
6. Commit each group. Stage its files by name, and for a part of a file stage a patch with `git apply --cached`. Read `git diff --cached` before each commit. Write the message in the project's own form: a first line that says what the commit does, and a body that says why whenever the diff does not show it. Done when every group is a commit.
7. If a hook fails, read why. Fix what your commit caused and commit again, or stop and show the output. Done when each commit passed its hooks, or the user knows what stopped it.
8. Report each commit with its hash and first line, what was left out and why, and what `git status` still shows. Done when the report is given.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- One commit holds one reason to change, with its tests and docs, and can be undone without undoing another.
- Treat a secret as [the secrets rule](references/secrets.md) says, also one that git already tracks.
- Never skip a hook with `--no-verify`, and never rewrite a commit that existed before unless the user asks.
- Write each message in full, plain sentences, without terse fragments.
- Push nothing.

## Definition of done

Git commits that each have one purpose, with a message that explains the reason, and a report of each commit, what was left out and why, and what `git status` still shows. Stop when the report is given.
