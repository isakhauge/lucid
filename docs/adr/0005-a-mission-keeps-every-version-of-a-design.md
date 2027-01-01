# A Mission keeps every version of a design, and the gallery does not trust a page

Most questions about a design need only the look of the project, and not its code. So a version is one page that opens with a double click, an **Artifact** in the Mission, with a note that holds the question, the verdict and what it was made from. Only a version that has to run the project's code gets a worktree ([ADR 0006](0006-a-prototype-runs-behind-a-wall-or-after-a-yes.md)).

A version that loses is set aside and not deleted: its files stay with the reason, and it can come back. Only the user sets one aside, by name. A chosen version is built new in the project, with tests. Its branch is never merged, because it was written fast to answer a question.

## How a page is held back

A model wrote the page, so the gallery does not trust it. A script writes the gallery from the notes. It puts a rule for the browser that loads nothing from any address first in the page, shows a copy of it in a sandboxed frame, takes out tags that call out by themselves, shows the text of a note as text, and follows no link out of the folder.

**This is not a wall.** In Chrome, ordinary requests stay in, such as pictures, scripts, `fetch` and forms. A page that is written to get out still can:

| Way out of the gallery | What leaves |
|---|---|
| a script adds `<link rel="prerender">` | a whole request, with an address that the page chose |
| WebRTC | packets to an address that the page chose |
| a script adds `<link rel="preconnect">` or `dns-prefetch`, or the page tries to move its frame | the name of a computer is looked up, or a connection to it is opened and closed |

A page that is opened by itself, and not in the gallery, can also move its tab to any address. So the gallery says that internet requests are blocked and that a page made to get around the block could still reach the internet, and no label says that a page is safe. `tests/gallery-browser.test.ts` holds the known ways out, and fails when there is another one. The hostile pages are tried only in Chrome.

## Considered Options

- **Mockups in the project's own page, in a worktree**: rejected as the default. Each look costs a worktree and an install, and two are hard to see side by side.
- **Delete a version that lost**: rejected. The reason is worth keeping, and people change their mind.
- **Merge the branch of a chosen version**: rejected. Made-up data and shortcuts would end up in the project.
- **A model writes the gallery**: rejected. What a script says about a version does not depend on a model.
- **Pages without scripts**: rejected. That would close these ways out, but no button in a mockup would work.

## Consequences

- A mockup copies the look of the project, so small details can differ from the real components.
- An Artifact shows the project at one commit, and is marked as outdated when its sources change.
- The gallery needs Bun. It shows copies, so it is written again after a change.
- A running version is linked and never shown in a frame, because the rule for pages does not hold there.
