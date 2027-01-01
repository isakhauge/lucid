# A prototype runs behind a wall, or after a yes

A worktree keeps the files of a prototype apart, and nothing else. A program that starts there can do everything that the user can: read keys, change the home folder, use local databases and send data out. So a version in code starts only through the script `run.ts` of `building`. With the optional program `srt`, the operating system refuses what the script does not allow: the prototype writes only in its own folder, has no internet, and cannot read the places where keys usually are.

**The label is measured.** Before each start, a probe runs behind the same wall and tries to get out. What it finds decides what Lucid says about the version:

| `reach` | Label |
|---|---|
| `folder` | Can change only its own folder. No internet. Can read most of your files. |
| `ports` | The same, and: Can reach databases and servers on this computer. Other computers in your network may be able to reach it. |
| `open` | No wall. Can do anything you can do on this computer. |
| `unknown` | Not checked. |

**Without a wall that holds, nothing starts.** The script prints a question that names what could happen, and starts only with a code that it printed with that question. The code proves that the question was printed, and not that the user said yes: that part stays a rule in the skill. No label says that a prototype is safe or isolated.

## What still gets through

`tests/prototype-wall.test.ts` runs a hostile prototype without a wall and behind it, and fails on a way out that it does not know. These are known:

- **Reading.** Most files can be read, and a key in a place that is not on the list too. Without internet there is no direct way to send them out.
- **Local servers.** A server on macOS can use every program that listens on this computer, also one that passes requests on to the internet.
- **The network.** A server on macOS can open a port that other computers in the same network reach. Lucid says so for the port that it knows, and looks for no others.
- **What it leaves behind.** A file in its folder is an ordinary file once someone runs it, such as a commit check. So Lucid commits before the first run, asks before a commit after one when the repo has such checks, and runs nothing from the folder itself.
- **A folder that becomes a repo.** Its settings can name a program that `git status` starts there. So after a run, git runs only from the top folder of the worktree.
- **The registry.** An install can read files, and can put what it read in a request to the package registry.
- **Load.** The number of processes is limited, but not processor time, memory or disk.
- **Without a wall**, nothing is limited. `stop` can miss a process that hides, and can end an app that the prototype opened, so Lucid first asks the user to save what they have open there.
- **A flaw in `srt` or in the operating system.** Nothing here looks for one.

## Considered Options

- **Only rules in the skill**: rejected. A rule stops no program.
- **The sandbox of an agent**: not enough alone. It covers a session and not one version, and not every agent has one.
- **A container**: later. It is stronger, and needs Docker installed and running.
- **Install `srt` unasked**: rejected. It is a beta, and a program for the whole computer.
- **Trust the settings, without the probe**: rejected. A program that only calls itself `srt` would pass.
- **Hide the whole home folder**: rejected. Many tools, such as Bun and version managers of Node, live there.

## Consequences

- Only one version of `srt` counts as a wall. A new one needs a run of the test, and a change in `run.ts` and in the workflow.
- On Windows there is no wall, and on Linux a browser cannot reach a server behind it, so both get the question.
- A program that has to read a `.env` file fails behind the wall. The script names the hidden files.
