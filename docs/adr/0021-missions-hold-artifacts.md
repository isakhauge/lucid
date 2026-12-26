# A Mission holds Artifacts, and a version that loses is tossed, not deleted

[ADR 0024](0024-a-mission-can-be-dropped-and-a-merge-is-proven.md) also lets the worktree of a dropped Mission go while its branch is not merged.

A mockup of a page needed a worktree, an edit of the project's own page and a switch between three looks. When the user had seen it, Lucid asked whether to delete it or to park it on a branch, so the versions that lost were gone, and the reason with them. Most of these questions need nothing of the project but its look.

A Mission now has a folder `artifacts/`. Each version of an answer is an **Artifact**: one page that opens with a double click, and a note beside it. The note is a Workflow File with a few more lines: the question, the verdict, the commit and files that it was made from, and what it can reach. Versions with the same question are rivals. A page changes no file of the repo, so it gets no worktree. Only a version that must run the project's own code still gets one, and it has a note and no page.

A version ends with a verdict: chosen, rejected or still open. To **toss** a version is to reject it and set it aside. Its files stay, with the reason, and it can come back. A version that is running code is stopped, its last work is committed on its branch, its worktree is removed and the branch is kept. Git deletes ignored files such as `.env` with the worktree, so Lucid names them and asks first.

Four rules protect work in a toss:

- Only a version that the user names is tossed. When the user chooses one version, the notes of its rivals change, and no worktree goes.
- A yes to toss is no yes to delete an ignored file. That takes a yes for the file by name.
- A commit check that refuses the unfinished work is never skipped. The version is then rejected, its worktree stays, and Lucid says why.
- The branch stays until the user deletes it. `git-arrange-checkouts` removes a worktree with an unmerged branch only for a version that was tossed by name. It also leaves a worktree that holds something git would delete without a warning: a commit on no branch, a repo of its own, or a change in a file that git was told to overlook.

`harness/test/toss.test.ts` tries on real repos what these rules rely on.

When two ways differ in code, each version gets a worktree and a branch of its own from the same commit, and a port of its own when it runs. Two versions of a question can have a worktree at a time, because each costs an install and a server, and a third is hard to compare. The user tosses one first.

The Artifacts of a Mission are shown on one page, the gallery. A script writes it from the notes, as a plain file.

## How a page is held back

A model wrote the page, so the gallery does not trust it. The script does four things before the user sees it:

1. It puts a rule for the browser (a Content Security Policy) first in the page: load nothing from any address. A rule that comes after a script holds too late.
2. The gallery shows a copy of the page in a sandboxed frame. The frame takes over the rule of the gallery too, so a page that is edited later, or that lost its rule, is still held there.
3. It takes out tags that call out by themselves, such as `<link rel="preconnect">` for a web font.
4. It shows the text of a note as text, takes only plain files, and follows no link out of the folder.

Tried in Chrome with hostile pages, ordinary requests stay in: pictures, fonts, styles, scripts, `fetch`, sockets, forms, and moving the frame or the tab to an address. A page cannot read the gallery, a file or the browser's storage. **It is not a wall.** A page that is written to get out still can, because the rule does not cover these:

| Way out of the gallery | What leaves |
|---|---|
| a script adds `<link rel="prerender">` | a whole request, with an address that the page chose |
| WebRTC | packets to an address that the page chose |
| a script adds `<link rel="preconnect">` or `dns-prefetch`, or the page tries to move its frame | the name of a computer is looked up, or a connection to it is opened and closed |

A page that is opened by itself, and not in the gallery, can also move its tab to any address. So the label on a version says "Internet requests blocked", and the last line of the gallery says that a page made to get around the block could still reach the internet. No label says that a page is safe or isolated. `harness/test/gallery-browser.test.ts` holds the list of known ways out, and fails when there is another one. The hostile pages are tried only in Chrome. In WebKit, the engine of Safari, only the look of the gallery is tried.

## A version in code in the gallery

The gallery never shows a running app in a frame, because the rule for pages does not hold there. It shows the note, what the version can reach, and how to start it. If Lucid started the version and it answers while the script writes the page, there is a link too. The page runs no script, so it cannot notice when the version stops later. It says when the link was true, and Lucid writes it again after each start and stop.

## A chosen version in code

"Use this in my project" builds a version in code new, as it does with a mockup. Its code was written fast to answer a question, without tests, and a program that ran can have changed the files in its folder. So its branch is never merged, and no commit or file of it is copied. Lucid reads the change from git, at the commit in the note. It may take over a part that the change needs only after it has read each line, with a test that failed before, and names each such part in its report. The user sees the whole change before the question about the merge.

## What it changes

This adds `artifacts/` to the contents of a Mission in [ADR 0012](0012-missions-hold-all-saved-work.md). It replaces the end of a prototype that came with [ADR 0019](0019-lucid-edits-in-worktrees.md), which was to delete it or to keep it on a branch. The core of ADR 0019 stands: every edit of a repo's file goes in a worktree. `workspace` owns the notes and the gallery ([ADR 0011](0011-each-concern-has-one-owner.md)), and `building` makes the versions ([ADR 0009](0009-building-writes-code.md)).

## Considered Options

- **Mockups in the project's own page, in a worktree, as before**: rejected as the default. They use the real components, but each look costs a worktree and an install, and two of them are hard to see side by side. It stays for a question that needs the real code.
- **Delete a version that lost**: rejected. The reason that it lost is worth keeping, and people change their mind.
- **Merge or delete the branch of a tossed version**: rejected. A merge brings in code that lost, and without its branch the version cannot come back.
- **Commit unfinished work past a failing check**: rejected. The check is the project's own rule, and the worktree can wait.
- **Merge the branch of a chosen version, or clean it up first**: rejected. It is faster, but everything that nobody took out ends up in the project: made-up data, shortcuts, and whatever a run left in a later commit. To build it new shows each line that comes in.
- **A local server for the gallery, as `/lucid:inventory` has**: not now. A plain file opens tomorrow with no program running. A server is the right step once the user can react on the page.
- **The gallery in the Mission pane**: rejected. The pane shows text beside the chat, not pages.
- **Artifacts in the repo**: rejected. They would need a worktree and a commit, and would end up on the main line.
- **The model writes the gallery**: rejected. A page made by a script looks the same each time, and what it says about a version does not depend on the model.

- **Take out the known ways by a script in the page**: rejected. A hostile page can make a new frame with fresh copies of whatever was taken away, so the label could claim no more than now.
- **Pages without scripts**: rejected. That would close these ways, but no button in a mockup would work.
- **Frames that load the page's own file**: rejected. A page that is edited after the gallery was written would run without the rule. The gallery holds copies instead, so it has to be written again after a change.

## Consequences

- A mockup copies the look of the project from its styles, so small details can differ from the real components.
- A chosen page is a picture of the goal, not code to copy. "Use this in my project" builds it new in a worktree, with the project's own components, data and tests, and asks before a merge.
- An Artifact shows the project as it was at one commit. When its source files change, it is marked as outdated, and not updated.
- The gallery needs Bun. Without it, the user gets the plain page, and is told that it was not prepared.
- Artifacts go when the user clears their Mission, and cannot be restored.
- Verdicts from before are in `prototype-<question>.md`. These files stay where they are and are still read.
- Tossed versions add up in the folder, and their branches in the repo's list of branches, until the user deletes them.
- A repo that is itself called `artifacts` gets the longer worktree name `artifacts-<branch>`.
