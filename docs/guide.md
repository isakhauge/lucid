# Guide to Lucid

The details behind the [README](../README.md): look things up here when you need them. Lucid is in beta, so what stands here may change between versions.

- [Install](#install)
- [Update](#update)
- [Uninstall](#uninstall)
- [What an agent needs](#what-an-agent-needs)
- [What some requests need](#what-some-requests-need)
- [Prototypes with real code](#prototypes-with-real-code)
- [From an idea to finished work](#from-an-idea-to-finished-work)
- [Missions](#missions)

## Install

**In any agent.** Copy every folder in `plugins/lucid/skills/` to the folder that your agent reads skills from, side by side, as the [README](../README.md#install) shows. The npm package [`lucid-skills`](https://www.npmjs.com/package/lucid-skills) holds the same folders in `skills/`.

**As a plugin of Claude Code.** The two small files in `.claude-plugin/` are only there for this, and no skill depends on them:

```
/plugin marketplace add isakhauge/lucid
/plugin install lucid@lucid
```

There, you can also start a skill as a command, such as `/lucid:thinking`.

## Update

Delete Lucid's fourteen folders from your agent's skills folder, and copy the new ones there. Do not copy over the old ones, because files that are gone in the new version would stay. In Claude Code, run `claude plugin marketplace update lucid` and then `claude plugin update lucid@lucid`.

## Uninstall

Delete Lucid's fourteen folders from your agent's skills folder. In Claude Code, run `claude plugin uninstall lucid@lucid`.

This removes the skills and keeps your work: `~/.lucid` stays, with your [Missions](#missions), your handoffs and the worktrees inside the Missions. To delete that too, start before you uninstall: "Use the workspace skill: delete all Missions" deletes the Missions with their worktrees, after you confirm, and refuses while one holds work that you would lose. If Lucid is already gone, do not start with the folder, because a worktree in it can hold work that exists nowhere else. In each repo, run `git worktree list`, and then `git worktree remove <path>` for each path in `~/.lucid`. Git refuses while a worktree has uncommitted changes, and it keeps the branch. It deletes ignored files such as `.env` without a warning, so copy those first. When no worktree is left, read what else is in `~/.lucid`, and delete the folder.

## What an agent needs

Lucid asks for abilities and not for a certain agent or model. The agent has to read skills, read and write files, and run shell commands. The rest is optional:

| Ability | Without it |
|---|---|
| a question dialog | Lucid asks in plain text at the end of the reply |
| subagents | the same agent does the parts one after another, and a check by fresh eyes is missing |
| a web search | research covers only the sources that you give |
| an ID for each session, in the variable `LUCID_SESSION_ID` or one that the agent sets and Lucid knows | a Mission does not list its sessions |

How well a skill works depends on the model. This version is not measured on any.

## What some requests need

Some requests need more than the skills:

- `inventory` runs a Bun script, so it needs [Bun](https://bun.sh) 1.3.8 or newer.
- With Bun, Lucid opens a Mission, makes its worktree and saves a result in one step. Without it, Lucid says so and takes the steps one by one, which takes longer.
- The gallery of mockups needs Bun too. Without it, you get the mockups one by one, and nothing blocks their internet requests.
- A prototype that runs your project's code needs Bun, and [`srt`](https://github.com/anthropics/sandbox-runtime) 0.0.84 to run behind a wall. `srt` is an optional beta for macOS and Linux. Without it, Lucid asks before it starts one, because the prototype can then do anything that you can do.
- `authoring` changes skills only inside a checkout of this repo, with Bun installed. Anywhere else, tell it what a skill of Lucid did wrong and what you wanted: after your yes, it keeps a short note in `~/.lucid/mistakes.md`, on your computer only.

## Prototypes with real code

You get a version in a worktree, and Lucid says what it can reach when it runs. With the optional program `srt` installed, it runs behind a wall: it can change only its own folder and has no internet, but it can read most of your files, and on macOS a server can use the other servers on your computer, and other computers in your network may be able to reach it. Without that wall, nothing starts until you say yes.

To compare two ways, ask for both: "try both with real code". Each version gets its own folder and branch, and both can run at once. The gallery links the ones that run, and says how to start the others:

| You want | You say |
|---|---|
| to start or stop one | "Use the building skill: start version A", "Use the building skill: stop version A" |
| a third one | set one of the two aside first: "Use the workspace skill: set version A aside" |
| the real thing | "Use the building skill: use version B in my project" |

The last one builds the chosen version new, with tests. The prototype's branch is never merged. Lucid names each part that it took over, and asks before it merges.

To settle a technical question, such as whether a database is fast enough, ask for a trial. It gets a database of its own with made-up data, never yours, and follows the same rules about the wall. Lucid keeps the answer and deletes the copy.

## From an idea to finished work

Four skills lead there. Each one ends by naming the next, and a phase with nothing to do is skipped.

| Skill | Start here when | You end up with |
|---|---|---|
| `dream` | you have no goal, or cannot say yet when it is reached | a goal with a finish line |
| `exploring` | facts are missing | what is true and which ways are possible, with none chosen |
| `planning` | the facts are known and choices are open | decisions, and the work in order |
| `building` | nothing is left to decide | finished work, checked |

**Small jobs go straight to `building`.** If you can say in one sentence what will be different and how you will check it, with nothing left to decide, you need none of the others.

**The finish line** is three to five checks that say when the goal is reached, and what is not part of it. One of them says what must never go wrong. If you bring a goal, `dream` settles only this. Nobody but you changes it, and a good time to do so is when you approve the plan.

**Exploring** takes three rounds at most. Lucid chooses the questions and answers several at the same time. It lets one in only when a check depends on it. Its reply at the end lists them, with why it chose each. It changes nothing in your project: what it tries out, it tries on a copy. What is still open at the end becomes a decision for you, or an assumption that you can see.

**Planning** asks you everything that it can ask now in one round, and then asks what your answers opened. There is no limit on rounds or questions. It asks only where you would notice or mind a wrong guess, and shows the rest as assumptions that you can correct. When an answer has a bad consequence, it says so once, and you decide. Say "enough" at any time: Lucid then takes its own recommendations for what is still open, and shows you the summary to confirm. "Go on until you need me" differs: it still asks what only you can answer.

**Building** goes ticket by ticket. Each one is a small change on a branch of its own, with a pull request if your repo has a host. Lucid builds at most two at a time, reviews each one once, repairs once and looks once more at the repair. If something serious is left, it stops and asks you. Then it asks about the merge of this one ticket, and goes on with work that does not depend on your answer. When the last ticket is merged, a helper that built none of it tries each check of the finish line, and you see what it ran. A check that fails becomes one new ticket or a question to you.

**The Later list** holds good ideas that no check needs, each with what goes wrong if it waits. You see it when you approve the plan and again at the end.

**The first line of each reply** says where you are. A script counts it from the saved files:

> Explore · round 1 of at most 3 · 4 questions open · finish line: 0 of 4 checks pass · waiting for you: nothing

**"Go on until you need me"** makes Lucid take the answers that it recommends, and tell you which. It still stops before a merge, publishing, deleting, a cost or a new finish line. That is also so after "yes to all".

**You have an expedition from before?** Use `exploring`: it took its place. A finished one stays as it is. For an open one, Lucid first settles the finish line with you, and then you hand it over to planning, go on or give it up.

This workflow is new, and no comparison shows yet that it works better than going without it.

## Missions

**What it is.** A Mission is the folder for one goal, big or small, such as a bug to fix, an idea to test or a skill to write. Skills whose result feeds a later step save it there, in `~/.lucid/missions/<goal>/`. The way from an idea to finished work has four phases, and you can start with any of them: see [From an idea to finished work](#from-an-idea-to-finished-work). A Mission can span several repos, and its `mission.md` names each one with its path and branch.

```
~/.lucid/
├── missions/
│   └── <goal>/
│       ├── mission.md      start here: the goal, its finish line, its repos, its sessions, what happened, the next step
│       ├── research/       findings, exploration logs, code maps, causes of bugs, explanations, facts from git
│       │   ├── sources/    the text of each source
│       │   └── reports/    the report on each source
│       ├── planning/       the plan, the decision map, the chosen goal, critiques, compared options, names
│       │   └── decisions/  one file for each decision
│       ├── building/       reviews, surveys of the architecture, checks of skills
│       │   └── tickets/    one file for each ticket
│       ├── artifacts/      mockups, with a gallery page
│       ├── handoffs/       the handoffs of this goal
│       ├── worktrees/      the code while Lucid works on it, one folder for each repo
│       └── scratch/        scripts, logs and raw output
└── handoffs/               only the handoffs of sessions without a Mission
```

A folder is there only when something is in it. Missions from before this layout keep all their files directly in `<goal>/`. Lucid goes on with them as they are and moves nothing.

**What is saved only for a reason.** These come in full in the reply: the cause of a bug, a map of some code, a list of concepts, a review of changes, a critique, a pre-mortem, a broken-down problem, a comparison of options and the check of a skill. Lucid saves them too when a Mission for the work is open or you name one, when you ask or say that the work goes on later or goes to someone else, when the work stops halfway, when another skill needs the file, or when helper agents did part of the work. A search for a bug is also saved from the moment that its first suspect proves innocent. Otherwise Lucid writes no file, and you can say "save this" to keep the result. It then keeps the reply as it stood. When the chat no longer holds that reply and Lucid cannot find it, it says that it saves a retold version. That also works after an explanation, a search for a name or a question about git history, which Lucid does not save by itself.

**One goal, one Mission.** You can start in any way, such as with a question about an idea or a review, and need no dream or exploration first. Before Lucid opens a new Mission, it looks at the others of the same repo. If an open one has the same goal, also in other words, the result goes there. If one that has ended has it, Lucid asks whether to go on with that one.

**Sessions.** Each `mission.md` lists the sessions that worked on the Mission, each with its ID and the date of its latest work. If you go on in a second window on the same day, Lucid says that another session is on it too. It holds no text from the chat. If your agent gives its sessions no ID that Lucid knows, nothing is listed.

**What stays.** What was found, decided or tried stays on record, so a later session can go on from the files alone, from any folder. Say "continue", or name the `workspace` skill with nothing after it, and you get the same short answer each time:

> You were working on: **halve our food waste**. Last worked on: 7 December.
> Done: round 1. Most waste is bread.
> Next: finish round 2, "Why is bread left over?" It stopped halfway, with two sources saved.
> **Go on?** Yes / Something else / Not now (it stays open) / Give up this goal

Nothing starts before you answer. If you name the step yourself, such as "do ticket 3", Lucid does it without the question. If several Missions are open, you get a numbered list, those of the current repo first. If none is open, Lucid names the last one that ended. The next step is what waits for you, then what stopped halfway, then the next ready ticket.

**Saved while you work.** You can close the window at any time. Research keeps each source as soon as it is read, unless the first one settles your question. If you say that you go on later, it saves the question before it reads anything, with each limit that you gave, such as where the sources are. It saves a bug before its first test in the same way. A source that was only half saved is read again. An exploration writes its log as it goes, and a dream keeps its four goals and the draft of the finish line from the moment you see them. The next session goes on from there and does not read or test the same things again.

**Tickets.** Each ticket has its own file. A session claims it before it starts, and saves its progress there after each proven step, so several worktrees can share the work, and a new session can go on with a half-built ticket. If you come back to your own ticket in the same session, Lucid just goes on. In another one, it asks whether the ticket is still open in another window, and takes it over only when you say that it is not. You can give a ticket back when you stop halfway. Before you give up a ticket that others wait for, Lucid names them and asks what happens with each. A closed ticket can be opened again.

When `planning` splits a plan into tickets, it gives each one a branch of its own, and says which can be built at the same time. It creates no worktree itself. `building` creates them inside the Mission when you ask it to build the whole set, and it asks you first. With several decisions open on a decision map, `planning` asks up to four at once, each with its recommendation, when none depends on another.

When a decision or a term should outlive the plan, `planning` offers to record it as an ADR or in your Glossary.

### Your checkout

When Lucid edits files in a git repo, such as code, tests, an ADR or your Glossary, it leaves your checkout alone and works in a worktree inside the Mission, on a branch of its own. It commits there, then asks whether to merge the branch, open a pull request or leave it. To look at the work, open the worktree's folder. After the first merge of a Mission, Lucid asks once whether to remove the worktree and its local branch, now and after each later merge. It keeps both while they hold anything that is not saved or not merged.

Some things do happen in your own checkout:

- what you ask git to do there, such as a commit, a rebase or a switch to another branch;
- a merge that you agreed to, when the branch it goes into is checked out there;
- log lines that help to find a bug, if you agreed to them. Lucid takes them out again;
- edits, if you want them there: say so in the request or in your agent's instruction file, such as `AGENTS.md`.

If you start your agent in a worktree that you made yourself, Lucid edits right there. In a folder without git, or in a repo without a commit, it asks whether to edit in place or to set up git first.

If your agent runs commands in a sandbox, it can refuse to make the worktree. Lucid then asks to run that one command outside it.

### Let the agent write to Missions

Missions are outside your project, so your agent may ask before it reads or writes there. To stop that, allow it to read and edit `~/.lucid/missions/` in its own settings.

It may still ask before it runs the script that opens a Mission, makes its worktree and saves a new result. A yes for that one command is enough. The script writes to the path that the skill gives it, which is in the home of Missions, and makes a branch in your repo. Git can run a hook of the repo when it makes the worktree.

To keep Missions somewhere else, name the place in your agent's instruction file, such as "The home of Missions is `~/work/missions/`", and allow that folder instead.

### Pause, finish or change the goal

You need no skill for a pause: say "stop", or close the window. The work stays open, with its next step. An exploration ends by itself, after three rounds at most.

When the last open part is done, Lucid compares the result with your goal and with each check of its finish line. If you are there, it offers to close the Mission. If not, it notes what is missing as the next step.

Before a Mission ends, Lucid names what is still open in it, such as an exploration, a plan, a ticket or a worktree, and asks what to do. It changes nothing that you leave. A Mission that has ended can be opened again: "Use the workspace skill: open the Mission offline-sync again, because the sync still fails on trains".

If your goal changes, say so: "Use the workspace skill: the goal of offline-sync is now that notes sync without a server". The Mission goes on with the new goal, and its log keeps the old one with your reason.

When a change goes against something that you decided earlier, Lucid names the decision and asks before it builds.

### When something is damaged

- **A `mission.md` that is empty or cut**: Lucid names it and offers to repair it from the other files of the Mission. The damaged file is kept in `scratch/`.
- **A repo that you moved, or a worktree that you deleted**: Lucid says so, and repairs the link or makes the worktree again. Changes that you had not committed in a deleted worktree are lost, and its commits are not.
- **A worktree that was cut off while git made it**: Lucid does not work in it, because the next commit could delete files. It offers to complete it first.

### Close, give up or delete a Mission

When you pick up your work, `workspace` also looks whether the branches of your open Missions are merged, such as by a pull request on GitHub. If they are, it offers to close the Mission and remove its worktree, and does nothing without your yes. For a squash or a rebase merge it asks GitHub through [`gh`](https://cli.github.com), and the last commit of your branch must be in the merged pull request. A commit that you made later keeps the worktree. Without `gh` or a connection, Lucid says that it could not check, and keeps everything. This check needs Bun.

If you give up a goal, say so: "Use the workspace skill: give up the Mission offline-sync, because we buy a tool instead". Lucid notes the reason, and that Mission is no longer among the open ones. Its files stay until you delete it, and you can have it opened again. The file says `status: dropped`.

To delete Missions for good, say "Use the workspace skill: delete a Mission". Lucid lists the saved ones and deletes those you choose, after you confirm. Emptying the chat in your agent deletes none of them. It refuses while a checkout inside one holds uncommitted or unmerged work. In a Mission that you gave up, commits do not stop it, because their branch stays in your repo. The handoffs in a Mission go with it, so Lucid names each one before you confirm.

The older words still work: "clear" for delete, "drop" for give up, "toss" for set aside, and "release" for giving a ticket back.
