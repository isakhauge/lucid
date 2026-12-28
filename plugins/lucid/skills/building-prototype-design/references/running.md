# Running a prototype

A version in code runs only through the script `run.ts`, whose full path the skill gives. The script puts it behind a wall, tries the wall first, writes to `reach` in the note what the version can reach, and prints that as a label. The wall is the optional program `srt`. It needs Bun.

```bash
bun --cwd=/ "<full path of run.ts>" start "<full path of the note>" "<full path of the worktree>" -- <command>
bun --cwd=/ "<full path of run.ts>" stop "<full path of the note>"
```

Keep `--cwd=/`: without it, Bun can run code of the project before the script starts.

| What runs | Add before the `--` |
|---|---|
| a script or a command that ends | nothing |
| a server | `--serve`. The script picks a free port. Put `{port}` in the command, or have it read `PORT`. It prints the address and goes on running until `stop`. Other computers in the network may reach a port that it opens |
| the install of packages | `--install`, with a command such as `npm install`. Only the package registry is open |
| something that needs more than the wall allows, such as a database server, a host on the internet or a key | `--no-wall`. This always prints the question |

## Two versions

- Each version in code gets a new worktree and a new branch with its own name, such as `late-orders-b`. The worktree reference would hand back one that exists: leave that one to its version.
- A second version starts from the same commit as the first version, the one in its `source`, and uses the same made-up data, so that only the idea differs. If the files changed since that commit, the skill says what to do.
- Two versions in code of one question can have a worktree at a time. When the user wants a third, make none. Say so, and ask which of the two to set aside first. After the answer, `lucid:workspace` sets that one aside by its name.
- Both can run at once: start each with its own note and its own worktree, and the script gives each a port. They share the cookies of the browser, so if a version sets one, tell the user to open the other in a private window.
- Show the gallery again after each start and stop. It links a version that runs, and it cannot notice a change by itself.

## The question

With exit code 3 nothing has started, and the script prints a question with its options. Ask it word for word, in the platform's question dialog, if it has one. No answer is not a yes.

- **Install the wall**: only after this answer, run the `npm install` line that the script printed, and start the version again. Never install it unasked.
- **Run it without a wall**: start it again with `--yes` and the code that the script printed. Never pass a code before the user gave this answer. It counts for this version with this command. Another command, or another version, is a new question.
- **Do not run it**: start nothing. The version stays as it is, and can be read.

## Afterwards

- Stop a server when the user has seen it, or before you change what it runs. `stop` ends everything that the version started. Without a wall, that can include an app that it opened, such as a browser or an editor, or a program that was started inside one, so on every system first ask the user to save what they have open there. If the script cannot delete `.lucid-run` in the worktree, ask the user to delete that folder.
- What a version leaves in its folder is no longer behind the wall. Run no script, test or hook from there yourself.
- After a run, run git only from the top folder of the worktree, never from a folder inside it: the version could have made that one into a repo whose settings start a program.
- A commit check runs code from that folder without a wall. Before a commit that follows a run, look whether the repo has such checks. If it has, show the user which files changed since the last commit, and ask whether to commit. Say in the question that a check can also run ignored files, such as those in `node_modules`, which this list does not show. No answer is not a yes.
- When the computer has no Bun, start nothing. Give the user the folder and the command, and say that Lucid has not checked what it can reach.
