# When a Mission ends, opens again or gets another goal

Nothing ends while something in it is open, unless the user knows and says so. One that is old or replaced by another stays `open` until they do.

## Close it or give it up

1. Find what is still open in the Mission: each file with `status: open`, such as the log of an exploration, a plan, a map or a Ticket, each claim, and each worktree in "Repos" without "Removed on". Read only opening lines, in the folders of its layout. To close it as `done`, compare what was found and made with the goal too.
2. If something is open, the goal is not reached, or a skill wants the end and the user has not said yes to it, ask, all in one question. Name each open part in one line, with what is left of it and the full path of a worktree, and say what the goal still lacks. Leave out a part that the sender's question named already. The choices:
   - end the Mission, and leave these parts as they are;
   - settle them first, or only the ones that the user names;
   - not now: it stays open.

   If the user asked for the end, nothing is open and the goal is reached or given up, ask nothing.
3. Settle what the user chose. The log of an exploration is ended by the skill that keeps it, and a Ticket is moved by the skill that moves Tickets: hand each to the Front Door whose description fits. [git](../../git/SKILL.md) removes a worktree. Change nothing that the user left.
4. In `mission.md`, set `status`, `updated` and `next: none`, remove `waits-for`, and add one line to the log: `- <YYYY-MM-DD>: Done, because <what shows that the goal is reached>`, or the line for one that was given up from [the workflow file reference](workflow-files.md). Without a reason from the user, write "no reason given". Leave "Repos" as it is.
5. Say that its files, branches and the worktrees that were left stay, that it is no longer among the open ones, and that it can be opened again or deleted. Tell the reason in your own words and quote no line of the file, because there it says "Dropped".

## Open it again

Run the script as step 4 of the skill says, with the lines `open-again: <reason>` and `next: <where the work goes on>`. They can stand in the same request as a new result. The reason is the user's, or else what they want to do in it now. Then name what is still open in it.

## Change its goal

Run the script with `goal: <the new goal>`, `change-goal: <the user's reason>` and `next: <where the work goes on now>`. If the Mission has ended, add `open-again:`. In an open log of an exploration or an expedition, put the new goal in the `Goal:` line, and add an entry with the date and the old one. Ask whether the finish line still holds. Then name each open plan and Ticket that served the old goal, and ask which of them still hold. Leave the others as they are, until the user says what happens with them.

If the script cannot run, write the same lines by hand, in the form of the workflow file reference.
