# A Mission sorts its files by concern, and keeps its handoffs

Every file of a Mission lay directly in its folder, beside the worktrees of the repos. After a long expedition, nobody could see where to start. Handoffs lay in one home for all goals, so a goal and the handoffs of its sessions were in two places.

One rule now places every file in `~/.lucid`: first its scope, which is one goal or Lucid itself, and then its concern. In a Mission, `mission.md` is the only loose file. What was found out goes into `research/`, what was decided into `planning/`, together with what a decision rests on, such as a critique or compared options, and what is built into `building/`. Handoffs go into `handoffs/` and checkouts into `worktrees/`, and `artifacts/` and `scratch/` stay as they were. The names of the files do not change, so a search by name finds them in both layouts.

Only new Missions get this layout, with the line `layout: 2` in the opening lines of `mission.md`. A Mission without the line is flat, and stays flat for its whole life. Lucid reads both, writes each in its own way, and moves nothing. `shared/references/workflow-files.md` holds the rule for both. `scripts/mission.ts` of `workspace-save-result` knows the folder of each file name, so a skill gives only the name.

A handoff is saved in the Mission of its work, also in a flat one, and in `~/.lucid/handoffs/` when the work has none. Listing, resuming and clearing look in both places. Handoffs from before this change stay where they are.

This changes where files lie in [ADR 0012](0012-missions-hold-all-saved-work.md), the path of a worktree in [ADR 0019](0019-lucid-edits-in-worktrees.md), and what [ADR 0025](0025-one-script-opens-a-mission.md) has the script do. It also changes [ADR 0018](0018-handoffs-have-their-own-skill-domain.md), which rejected two homes for handoffs. That was about two skills that each write handoffs. One skill still writes all of them, by one rule. What changed since is that a goal has one folder for all its work, and its handoffs were the one part outside it.

## Considered Options

- **Move the old Missions**: rejected. `mission.md`, git and the notes of Artifacts hold full paths of worktrees, and a session can be at work in a Mission while it is moved.
- **Sort old Missions from their next file on**: rejected. One Mission would have two layouts, and a reader would have to look in both places for each file.
- **Tell the layout from the folders that exist**: rejected. A folder is made only when something goes into it, so a new Mission has none, and a flat one can hold a worktree of a repo named `research`. Only a folder that has no `mission.md` yet is judged this way.
- **Keep the handoffs of a flat Mission in the common home**: rejected. The place would then depend on the layout and not only on the work. `handoffs/` is new in both layouts, so no kind of file has two places in one Mission.
- **All handoffs in the common home, with the Mission named in each**: rejected by the owner. A goal keeps its own handoffs, and they go when it is cleared.

## Consequences

- Clearing a Mission deletes its handoffs, so the question before it names each one.
- To list handoffs, Lucid looks in every Mission.
- The script refuses a result whose name has no folder, a wrong folder, a link that leads out of the Mission, and a layout that it does not know.
- An older version of Lucid takes a new Mission for a flat one and does not find the files in its folders. Update Lucid on every computer or tool that shares `~/.lucid`.
- `research`, `planning` and the names of the other folders are no names for a new Mission.
