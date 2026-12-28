# A Mission lists its sessions, and a new one opens only for a new goal

Work that starts outside an expedition was often lost. A critique, a pre-mortem, a broken-down problem and a comparison of options were never saved and never offered, and neither was the check of a skill. A result that was saved could land in a second Mission for a goal that had one already, because a session chose the name from its own words for the goal.

It stays one Mission for each goal ([ADR 0012](0012-missions-hold-all-saved-work.md)). Three things now lead work there:

- **One rule for saving.** Each skill whose result is complete in its reply saves it only for a reason, by the same line, word for word. The reasons are those that a diagnosis, a code map, a concept list and a review had already. Without a reason, the reply ends with "Say 'save this' to keep it", and no save instructions are loaded.
- **A look at the other Missions first.** Before `scripts/mission.ts` opens a Mission, it lists the open ones of the same repo with their goals, and refuses. It also lists those that ended, at most five and the most alike first, and each `mission.md` that is damaged, because a second Mission for one of these goals would open without a word. One that names a worktree of the repo or a folder in it counts too, but not one that names another repo inside it. The model then joins the one with the same goal, or repeats the request with the line `new-goal: yes`. When the repo has no Mission, the script opens the new one at once. This changes the first run of the script in [ADR 0025](0025-one-script-opens-a-mission.md), and it still asks the user nothing.
- **A list of sessions.** The script writes the ID of the session, from `CLAUDE_CODE_SESSION_ID`, with the date in `mission.md`, once for each session that opens, joins or resumes the Mission. The date is that of its latest work, so that a session can hear which others are on the Mission on the same day. It writes no text from the chat, as in the Store ([ADR 0004](0004-content-free-store-fed-by-transcript-import.md)). In a tool without that variable, it writes nothing.

The module of the Mission pane uses the list: after a resume or a compaction, it tells Claude which open Mission the session works in, and shows it in the pane. After `/clear` it says which one the pane still shows. A new session in a folder that open Missions name gets one line with their number and the latest goal, so that "continue" finds them. It is about 50 tokens, only for Claude, and a folder without an open Mission gets none. Old flat Missions get the list too, and nothing else in them changes.

## Considered Options

- **A folder for each session**: rejected by the owner. ADR 0012 rejected it before, because a goal of five days would lie in five folders.
- **A search for the right Mission at the start of each thinking request**: rejected. A small question would load the save instructions for nothing.
- **Compare the goals in the script**: rejected. Whether two sentences name the same goal needs judgment. The script only shows them.
- **Ask the user which Mission**: rejected. The goals beside each other are enough for the model to decide, and the user can move work with one sentence.
- **A hook at the end of a turn that asks about saving**: rejected by the owner. It would ask after every small question.
- **A command hook with Bun for the reminder**: rejected. The module runs in every session already, and needs no Bun and no process of its own.

## Consequences

- To open a second Mission in a repo takes one more run of the script, also when the first has ended.
- Two open Missions with the same goal can still arise, when the model takes the goal for a new one or writes the files by hand.
- `mission.md` holds session IDs. An ID opens a session only where its transcript lies, but it stands in each copy of the file.
- A session that goes on with a Mission through `workspace-resume-work` is listed, also when it saves nothing. One that only opens the files is not.
- The texts for Claude come only from Missions in `~/.lucid/missions/`, because another home stands in a `CLAUDE.md` that the module does not read.
