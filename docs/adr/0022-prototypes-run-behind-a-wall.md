# A prototype runs behind a wall, or after a yes

A worktree keeps the files and the branch of a version apart from the user's checkout, and nothing else. A program that starts there can do everything that the user can: write in the home folder, read keys, use the local database, send data out, and change the git data of the repo. Lucid said nothing about that.

A version in code now starts only through a script, `run.ts` of `building-prototype-design`. If the optional program `srt` is installed, the script has it build a **wall**: the operating system refuses what the settings do not allow. A prototype may write only in its own folder. It has no internet, gets a new home folder and a few harmless environment variables, and cannot read a list of places where keys usually are. An install may reach the package registry. On macOS, a server may use the ports of the computer.

**The label is measured.** Before each start, a probe runs behind the same wall and tries to get out. The script writes what it found to `reach` in the note, and the label comes from there:

| `reach` | Label |
|---|---|
| `folder` | Can change only its own folder. No internet. Can read most of your files. |
| `ports` | Can change only its own folder. No internet. Can read most of your files. Can reach databases and servers on this computer. Other computers in your network may be able to reach it. |
| `open` | No wall. Can do anything you can do on this computer. |
| `unknown` | Not checked. |

**Without a wall that holds, nothing starts.** The script prints a question that names what the prototype can reach and what could happen. It starts without a wall only with a code that it prints together with that question. The code counts for one version with one command. It shows that the question was printed, and not that the user said yes: that part stays a rule in the skill. For this reason the skill does not allow the script in advance, so the platform's own permission question still comes.

No label and no question says that a prototype is safe or isolated.

## What was tried

`harness/test/prototype-wall.test.ts` runs a hostile prototype three times: without a wall, which shows that the test would notice, as a script, and as a server. It uses made-up keys and its own servers. A way out that the test does not know fails it. It runs on macOS and on Linux in CI. `srt` alone, with only the folder allowed, left these open, and the script closes them:

| Left open by the settings of `srt` | What the script does |
|---|---|
| writes to `/tmp/claude`, `~/.npm/_logs` and `~/.claude/debug` | denies the first, and gives the prototype a home of its own |
| on macOS, a change of the file `.git` of the worktree, after which `git status` runs a program that the prototype chose, outside the wall | denies it, and the folder of the commit checks if it is in the worktree. For Husky that is the folder above the one that git names |
| on Linux, a submodule that becomes a repo of the prototype's own, or a folder around one of these paths that is renamed and made anew | denies the submodules, and gives each folder around such a path a mount of its own, which cannot be renamed |
| the `.env` of the user's own checkout, and a password in the address of a remote | hides them |
| passwords in the macOS keychain | hides the files of the keychain |
| a key that a folder such as `~/.ssh` only links to | hides the file where it is |
| `srt` itself starts `node` by its name, and with a relative entry in `PATH`, or one in the worktree, that is a program of the prototype, outside the wall | leaves such entries out of `PATH` for `srt` and git |
| every environment variable | passes on a short list |
| processes that outlive the prototype | finds them by the wall itself, which a process cannot leave, and ends them |
| processes without end, until no program on the computer can start | sets a limit behind the wall, and pauses all of them before it ends the first |

**Names.** Looking up a name can carry data out. The system answers a name in `/etc/hosts` itself, also behind the wall, so finding a name proves nothing, and neither does not finding one: `getaddrinfo` gives the same error when the wall refuses. So the probe and the test ask the name service directly for `made-up.invalid`. Outside the wall it answers "No Such Record", and behind it `dns-sd` ends with "Service Not Running", because it cannot reach the service. If the service answers, the wall does not hold, and nothing starts. In CI on macOS, the test also has a name server of its own, which must see the names that are looked up without the wall, and none from behind it.

## What still gets through

- **Reading.** Most files of the user can be read, and a key in a place that is not on the list too. Without internet there is no direct way to send them out.
- **Local servers.** A server on macOS can use every program that listens on a port of this computer, also one that passes requests on to the internet, such as a proxy.
- **The network around the computer.** `srt` cannot limit where a server listens. A server on macOS can open a port that other computers in the same network can reach, and give them what it read. Lucid says so when the port that it knows is open to them, and does not look for others. The firewall of macOS may ask first, or refuse.
- **What it leaves behind.** A file in its folder is an ordinary file once someone runs it. A commit check that runs the project's own code runs it outside the wall. So Lucid commits a version before it first runs. A commit after a run can still run code that the version changed, so if the repo has commit checks, Lucid shows the user the changed files and asks first. It runs nothing from the folder itself.
- **A folder that becomes a repo.** A folder inside the worktree can be made into a bare repo, whose settings name a program. No file in it is called `.git`, so the wall cannot tell. A `git status` in that folder runs the program, and one in the top folder does not. So after a run, git runs only from the top folder of the worktree.
- **The registry.** An install can read files, and can put what it read in a request to the package registry.
- **Load.** Behind the wall the number of processes is limited, but not processor time, memory or disk. A prototype that copies itself can make the computer slow until it is stopped.
- **Without a wall**, nothing is limited, and `stop` finds only what kept its parent or its environment. A process that hides both goes on running, and `stop` says that this can happen. On macOS, `stop` leaves an app open that the prototype opened outside its folder, and names it. It can still end a program that was started inside such an app. On Linux and Windows it cannot tell the app itself from a part of the prototype, and ends it. So `building-prototype-design`, `workspace-toss-version` and `workspace-clear-files` first ask the user, on every system, to save what they have open there.
- **A flaw in `srt` or in the operating system.** Nothing here looks for one.

## Considered Options

- **Only rules in the skill**: rejected. A rule stops no program.
- **The sandbox of Claude Code**: not enough alone. A plugin cannot switch it on, and it covers the session, not one version. Another wall cannot be built inside it on macOS, so with it on, the script asks.
- **A container**: later. It is stronger, and needs Docker installed and running.
- **Install `srt` for the user**: rejected. It is a beta, and a program for the whole computer. Lucid offers it, in the one version that it is tested with. With any other version, there is no wall.
- **Trust the settings, without the probe**: rejected. A test with a program that only calls itself `srt` shows why.
- **Hide the whole home folder**: rejected. Many tools, such as Bun and version managers of Node, live there.
- **A hook that forces the wall**: deferred, for the reason that [ADR 0019](0019-lucid-edits-in-worktrees.md) gives for its own hook.

## Consequences

- This adds the running part to [ADR 0021](0021-missions-hold-artifacts.md). A page still has its own label there.
- On Linux, a browser cannot reach a server behind the wall, so a server gets the question. On Windows there is no wall, so everything does.
- A program that must read a `.env` file fails behind the wall. Bun ends without a word, so the script names the hidden files.
- A new version of `srt` needs a run of the test and a change of the version in `run.ts` and in the workflow.
- `stop` is a Shared File, because `workspace` tosses and clears versions, and may not call `building` ([ADR 0008](0008-domain-layering.md)).
- A system call of macOS that Apple does not document tells which process is behind the wall. The probe checks it before each start, and nothing starts when it gives no answer.
