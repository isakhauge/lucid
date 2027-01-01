# Changelog

## 0.22.0 - 2027-01-01

- **Lucid is no longer tied to one agent or model.** It is written for any agent that reads Agent Skills, but so far it has been tested only with Claude models, and in its older form. The skills no longer need keys, variables or tools that only Claude Code has. To install Lucid elsewhere, copy the folders in `plugins/lucid/skills/`.
- **There are 14 skills in place of 68.** The helpers are now text files inside the skill that uses them, and `ask`, `dream`, `exploring` and `inventory` do their one job themselves. `/lucid:<skill>` still works in Claude Code, but a helper can no longer be started by its own name, such as `/lucid:git-commit-changes`.
- **The Mission pane and `/mission` are gone.** The status line at the top of a reply stays. A reply that lacks it no longer gets one from the pane, and a new or resumed session is no longer told which Missions are open: say "continue".
- **More questions about permissions are possible.** Lucid no longer tells Claude Code that the gallery and the skill map may run their own script.
- **A Mission lists its sessions in any agent** that sets `LUCID_SESSION_ID`. In Claude Code, it still works by itself.
- **The server of `inventory`** keeps its port file in `~/.lucid/inventory`.
- **The harness, the Evals and the Skill Standard are gone from the repo.** `bun run skills check` keeps the checks that need no model. Skills have no version of their own any more.
- **Some skills say in one known word what took a phrase**: _red_, _cold reader_, _tracer bullet_ and _atomic_. What they ask for is meant to be the same, and no run has tested it.
- **`authoring` is only for the skills of Lucid**, and its description now says so. It used to be offered for any skill, and then declined.
- **The skill map counts skills and helpers apart.** It called each helper a skill.
- **Each skill says how its links resolve**, and an agent reads a rule that several skills share only once.
- **Planning asks without a limit**: a round holds every question that it can ask now, and not four at most. It asks wherever you would notice or mind a wrong guess. Ideas that your goal does not ask for go to the Later list and are no questions.
- **Planning challenges an answer with a bad consequence**, once, and says what the consequence is. If you keep the answer, the plan notes the risk.
- **Say "enough" to end the questions of a plan.** Lucid then takes its own recommendations for what is still open, and you still confirm the summary.
- The README says who inspired Lucid.
- **The ADRs start afresh**: eight of them say what holds today, in place of 31 that also described what is gone.

## 0.21.0 - 2027-01-01

### What changed
Lucid is still in beta: how it works, and its commands, may change between versions.
- **`/lucid:expedition` is gone.** Use `/lucid:exploring` instead. It can also go on with an open expedition from before.
#### Building goes in small pieces
This is new, and nothing proves yet that it is better than before.
- **Each ticket has a branch and a pull request of its own**, and Lucid asks about each merge alone, also after "yes to all". Before, all tickets went onto one branch that you got at the end. At most two are built at a time.
- **One review, one repair, one second look.** If something serious is left, Lucid stops and asks you.
- **A final check by a helper that did not build.** When the last ticket is merged, it tries each check of your finish line and shows what it ran.
- **Lucid offers to clean up after a merge.** It asks once for each Mission whether to remove the worktree and its local branch, and keeps whatever is not saved or not merged. It asks before an ignored file such as `.env` goes with a worktree.
- **A ticket that waits for your answer is free again**, so another session can take it.
- **A trial can use a real database**, one of its own with made-up data. Lucid keeps the answer and deletes the copy.
- **`/lucid:planning` asks up to four decisions at once**, after it looked up the missing facts.
- **Fixed:** the links to sources at the end of an exploration could lead nowhere.
#### The Mission pane and the replies agree
This is new too, and not proven in daily use.
- **The Mission pane shows the same status as the replies**: the phase and how far it is, each check of the finish line, what waits for you, and the Later list. While Lucid explores, it lists the open questions of the round.
- **A short reply without the status line gets it underneath**, counted from the saved files. This needs the Mission pane.
- **Two files that wait for the same answer from you** now count as one answer.
- **Fixed:** planning no longer counts a decision twice when a ticket and the plan both hold it. If the two are worded differently and name no ticket, it still can.
- **Fixed:** saved work without a `mission.md` no longer gets a status line that says nothing is open. Lucid now says why there is none.
- **Known fault:** the status line does not count a question about the clean-up.

### Skill versions
- ask: 0.5.0 → 0.5.1 (patch: fix)
- ask-suggest-skills: 0.10.0 → 0.10.1 (patch: fix; drops expedition)
- authoring-draft-skill: 0.10.0 → 0.11.0 (minor: feature)
- authoring-refine-skill: 0.12.0 → 0.13.0 (minor: feature)
- authoring-reshape-skills: 0.10.0 → 0.11.0 (minor: feature)
- authoring-retire-skill: 0.7.0 → 0.8.0 (minor: feature)
- authoring-scope-skill: 0.9.0 → 0.10.0 (minor: feature)
- building: 0.6.0 → 0.7.0 (minor: wording; feature)
- building-cover-code: 0.5.0 → 0.6.0 (minor: feature)
- building-deliver-tickets: 0.7.0 → 0.8.0 (breaking: the deliverable changed)
- building-implement-change: 0.9.0 → 0.10.0 (minor: new references/checks.md)
- building-inspect-changes: 0.5.1 → 0.6.0 (minor: wording; feature)
- building-prototype-design: 0.5.0 → 0.6.0 (breaking: the deliverable changed)
- dream: 0.2.0 → 0.2.1 (patch: fix)
- expedition: removed (deprecated; successor exploring)
- exploring: 0.4.0 → 0.4.1 (patch: fix)
- exploring-pursue-goal: 0.11.0 → 0.12.0 (minor: wording; feature)
- git: 0.5.0 → 0.6.0 (minor: wording; feature)
- git-arrange-checkouts: 0.6.1 → 0.7.0 (minor: wording; feature)
- git-open-pull-request: 0.1.3 → 0.2.0 (minor: wording; feature)
- inventory-map-skills: 0.6.0 → 0.6.1 (patch: fix)
- language-compress-prose: 0.7.0 → 0.8.0 (minor: feature)
- language-define-term: 0.7.0 → 0.8.0 (minor: feature)
- language-simplify-prose: 0.8.0 → 0.9.0 (minor: feature)
- planning: 0.6.0 → 0.7.0 (minor: wording; feature)
- planning-grill-plan: 0.6.0 → 0.7.0 (minor: wording; feature)
- planning-record-decision: 0.7.0 → 0.8.0 (minor: feature)
- planning-resolve-ticket: 0.3.1 → 0.4.0 (breaking: the deliverable changed)
- planning-slice-plan: 0.6.0 → 0.7.0 (minor: wording; feature)
- tracking-file-tickets: 0.5.0 → 0.6.0 (minor: feature)
- tracking-list-tickets: 0.5.0 → 0.6.0 (minor: feature)
- tracking-move-ticket: 0.6.0 → 0.7.0 (minor: feature)
- workspace-clear-files: 0.9.0 → 0.10.0 (minor: feature)
- workspace-resume-work: 0.8.0 → 0.9.0 (minor: new scripts/status.ts)
- workspace-save-result: 0.9.0 → 0.10.0 (minor: new scripts/status.ts)
- workspace-toss-version: 0.6.0 → 0.7.0 (minor: feature)

### Standard
- 0.9.0 (unchanged)

## 0.20.0 - 2026-12-31

### What changed
**Lucid is in beta**: how it works, and its commands, may change between versions. New is one way from an idea to finished work. Nothing proves yet that it is better than the old one.
- **`/lucid:dream`** settles your goal and the checks that say when it is reached.
- **`/lucid:exploring`** finds facts and possible ways in at most three rounds, and picks none.
- **`/lucid:planning`** settles what is still open and puts the work in order.
- **`/lucid:building`** does the work and checks it. Small, clear jobs start here.
- **`/lucid:expedition` works in this version only.** Open expeditions go on with `/lucid:exploring`.
- **Known faults:** the first line of a reply says where you are, but may be missing while helpers still work. In planning, it can count a decision twice.

### Skill versions
- ask: 0.4.0 → 0.5.0 (breaking: breaking change)
- ask-suggest-skills: 0.9.0 → 0.10.0 (breaking: wording; breaking change)
- authoring-check-skill: 0.10.0 → 0.11.0 (breaking: breaking change)
- authoring-draft-skill: 0.9.0 → 0.10.0 (breaking: breaking change)
- authoring-refine-skill: 0.11.0 → 0.12.0 (breaking: breaking change)
- authoring-reshape-skills: 0.9.0 → 0.10.0 (breaking: breaking change)
- building: 0.5.0 → 0.6.0 (minor: new references/phases.md)
- building-deliver-tickets: 0.6.0 → 0.7.0 (minor: wording; feature)
- building-implement-change: 0.8.0 → 0.9.0 (minor: wording; feature)
- dream: 0.1.2 → 0.2.0 (breaking: a required input (argument-hint) changed)
- dream-elicit-goal: 0.2.0 → 0.3.0 (breaking: the deliverable changed)
- expedition: 0.3.0 → 0.4.0 (breaking: the deliverable changed; a required input (argument-hint) changed)
- exploring: new at 0.4.0
- exploring-pursue-goal: new at 0.11.0
- inquiry-research-field: 0.4.0 → 0.5.0 (breaking: breaking change)
- inquiry-research-question: 0.6.0 → 0.7.0 (breaking: breaking change)
- inventory-map-skills: 0.5.1 → 0.6.0 (breaking: breaking change)
- planning: 0.5.0 → 0.6.0 (minor: new references/phases.md)
- planning-grill-plan: 0.5.2 → 0.6.0 (minor: wording; feature)
- planning-resolve-ticket: 0.3.0 → 0.3.1 (patch: wording)
- tracking-move-ticket: 0.5.0 → 0.6.0 (minor: wording; feature)
- workspace-clear-files: 0.8.0 → 0.9.0 (minor: feature)
- workspace-resume-work: 0.7.0 → 0.8.0 (breaking: wording; breaking change)
- workspace-save-result: 0.8.1 → 0.9.0 (breaking: wording; breaking change)
- workspace-toss-version: 0.5.0 → 0.6.0 (minor: feature)

### Standard
- 0.9.0 (unchanged)

## 0.19.1 - 2026-12-29

### What changed
- The tags at the top of the README have a rounder look. Two new ones show the version on npm and the downloads per week.
- The feature cards of the README now stand two to a row on npm and in more windows on GitHub. On a phone they still stand one to a row.
- The sentence of the README that says what Lucid is now stands below the tags, in bold and without a box, and opens the description.
- Lucid itself works as before. The two skills below have a new version only because their tests changed.

### Skill versions
- git-arrange-checkouts: 0.6.0 → 0.6.1 (patch: fix)
- workspace-save-result: 0.8.0 → 0.8.1 (patch: fix)

### Standard
- 0.9.0 (unchanged)

## 0.19.0 - 2026-12-29

### What changed
This version is about long work: how you pause it, come back to it and end it. When you return, Lucid says in a few lines where you stand and asks before it goes on. It ends nothing without a word, and less is lost when a session is cut off. Your older Missions still work.
- **"Continue" gets the same short answer each time, also in a new chat.** Lucid says what the goal is, when you last worked on it, what is done and what is next, and asks one question. It starts nothing before you answer, unless you name the step yourself, such as "do ticket 3". With several open Missions, you get a short numbered list. With none, Lucid names the last one that ended. When you start Claude Code in a folder with open Missions, Claude also gets one short line about them, which you do not see.
- **"Stop" means pause.** After each stage of an expedition, you choose between the next questions, "Pause, it stays open" and "Finish, write the summary". Until now, every stop closed the expedition. If you have reached your goal, Lucid says that first.
- **Nothing ends without a word.** Before Lucid closes a Mission or gives it up, it names what is still open in it and asks. Before it gives up a ticket that others wait for, it asks what happens with each of them. When the last ticket is done, it compares the result with your goal, and offers to close the Mission or notes what is missing.
- **What has ended can be opened again**: a Mission, an expedition or a ticket, each with the date and your reason. When a new goal comes up in a repo, Lucid also looks at the Missions there that have ended, so that you can go on with one instead of starting a second. You can change the goal of a Mission too, and its log keeps the old one.
- **Less is lost when a session is cut off.** Research saves each source as soon as it is read, a search for a bug saves each suspect that it ruled out, and a dream saves its four goals when it shows them. If you say that you go on later, Lucid also saves your question before it opens the first source, and a bug before its first test. It keeps what you said about the sources, such as where they are. A source that was only half saved is read again. A question that the first source settles, or a bug whose first suspect is the cause, still leaves no file unless you want to keep it.
- **Lucid uses words that say what happens.** "Delete" removes files for good, and Lucid still asks before it. "Give up" ends a Mission or a ticket and keeps its files, so that you can open it again. "Set aside" does the same with a version of a mockup. A ticket that you stop halfway is "given back". The older words "clear", "drop", "toss" and "release" still work, and Lucid answers with the new ones.
- **Lucid notices when you work in two windows.** It knows the ticket that you took in this session, and asks before it takes over one from another session. A Mission lists a session as soon as it goes on with it, and Lucid says when another one is there on the same day.
- **Lucid asks before it builds against an earlier decision.** Until now, it could build first and name the conflict afterwards.
- **Damaged work is named, and can be repaired.** Lucid no longer works in a worktree that git did not finish making, whose files the next commit would mostly delete, or in which git does not work. It can repair one that was deleted or whose repo was moved, and a `mission.md` that is empty or cut. When a repo was moved, it no longer says that git is not installed.
- **A handoff counts as taken only after you say yes to its next step.** If you only look at it, it stays open.
- **"Save this" keeps the reply as it stood.** After a long chat, Lucid looks for it in the transcript of the session on your computer. If it cannot find it, it says that it saves a retold version.
- **The Mission pane gives the same next step as Lucid**: first what waits for you, shown as "Your turn", then what stopped halfway, then the next ready ticket. After you resume a session, `/mission` shows its Mission at once. After `/clear`, Claude knows which Mission the pane still shows.
- We tried most of these changes with a model, nearly all of them only once, and corrected what went wrong. Three were tested without a model: a changed goal, "save this" after a long chat, and the repair of a worktree that git did not finish making.
- The list below calls six changes "breaking", because the description of the skill or of its input changed. Your commands stay the same.

### Skill versions
- ask-suggest-skills: 0.8.0 → 0.9.0 (minor: feature)
- authoring-check-skill: 0.9.0 → 0.10.0 (minor: feature)
- authoring-draft-skill: 0.8.0 → 0.9.0 (minor: feature)
- authoring-refine-skill: 0.10.0 → 0.11.0 (minor: feature)
- authoring-reshape-skills: 0.8.0 → 0.9.0 (minor: feature)
- authoring-retire-skill: 0.6.1 → 0.7.0 (minor: feature)
- authoring-scope-skill: 0.8.1 → 0.9.0 (minor: feature)
- building-cover-code: 0.4.1 → 0.5.0 (minor: feature)
- building-deliver-tickets: 0.5.0 → 0.6.0 (minor: wording; feature)
- building-implement-change: 0.7.0 → 0.8.0 (minor: wording; feature)
- building-prototype-design: 0.4.4 → 0.5.0 (minor: feature)
- dream-elicit-goal: 0.1.2 → 0.2.0 (minor: wording; feature)
- expedition: 0.2.0 → 0.3.0 (minor: wording; feature)
- expedition-pursue-goal: 0.9.0 → 0.10.0 (minor: wording; feature)
- git: 0.4.0 → 0.5.0 (minor: wording; feature)
- git-arrange-checkouts: 0.5.0 → 0.6.0 (minor: new references/repair.md)
- git-trace-history: 0.2.0 → 0.2.1 (patch: fix)
- handoff: 0.1.1 → 0.1.2 (patch: wording)
- handoff-clear-files: 0.2.0 → 0.3.0 (breaking: the deliverable changed)
- handoff-pack-session: 0.4.0 → 0.5.0 (minor: feature)
- handoff-resume-session: 0.3.0 → 0.4.0 (minor: wording; feature)
- inquiry-diagnose-bug: 0.6.1 → 0.7.0 (minor: wording; feature)
- inquiry-elicit-concepts: 0.2.2 → 0.2.3 (patch: wording)
- inquiry-research-field: 0.3.0 → 0.4.0 (minor: wording; feature)
- inquiry-research-question: 0.5.0 → 0.6.0 (minor: wording; feature)
- language-compress-prose: 0.6.2 → 0.7.0 (minor: feature)
- language-define-term: 0.6.2 → 0.7.0 (minor: feature)
- language-simplify-prose: 0.7.2 → 0.8.0 (minor: feature)
- planning-chart-map: 0.5.0 → 0.5.1 (patch: fix)
- planning-record-decision: 0.6.2 → 0.7.0 (minor: feature)
- planning-resolve-ticket: 0.2.3 → 0.3.0 (minor: wording; feature)
- tracking: 0.2.0 → 0.3.0 (minor: wording; feature)
- tracking-file-tickets: 0.4.0 → 0.5.0 (minor: feature)
- tracking-list-tickets: 0.4.0 → 0.5.0 (minor: wording; feature)
- tracking-move-ticket: 0.4.0 → 0.5.0 (breaking: the deliverable changed)
- workspace: 0.6.0 → 0.7.0 (breaking: a required input (argument-hint) changed)
- workspace-clear-files: 0.7.0 → 0.8.0 (breaking: the deliverable changed)
- workspace-resume-work: 0.6.0 → 0.7.0 (breaking: the deliverable changed)
- workspace-save-result: 0.7.0 → 0.8.0 (minor: new references/ending.md)
- workspace-show-artifacts: 0.2.1 → 0.2.2 (patch: fix)
- workspace-toss-version: 0.4.0 → 0.5.0 (breaking: the deliverable changed)

### Standard
- 0.9.0 (unchanged)

## 0.18.0 - 2026-12-28

### What changed
- **Results from outside an expedition can now be kept too.** Lucid can save a critique, a pre-mortem, a broken-down problem, a comparison of options or the check of a skill in a Mission, the folder for one goal. It does so only for a reason, such as when you say that the work goes on later, or when a Mission for that goal is open. Otherwise it saves nothing, and the reply ends with "Say 'save this' to keep it."
- **One goal keeps one Mission, also when you use other words for it.** Before Lucid opens a new Mission, it looks at the open ones of the same repo. If one of them has the same goal, the result goes there.
- **"Save this" has names for four more results:** `explanation-<concept>.md` and `history-<topic>.md` in `research/`, `names-<concept>.md` in `planning/`, and `check-<skill>.md` in `building/`.
- **Each Mission lists its sessions.** `mission.md` now holds the date and the ID of each Claude Code session that opened the Mission or saved something in it. It holds no text from the chat. If you share a `mission.md`, these IDs go along. The Mission pane shows the newest three.
- **After you resume a session, or after its chat is compacted, Lucid tells Claude which open Mission the session works in.** To find it, Lucid reads the `mission.md` of each Mission in `~/.lucid/missions/`. It does not find a Mission that you keep somewhere else.
- **Your older Missions still work, and nothing in them moves.** One gets its list of sessions when a session next saves something in it.
- We tried the new instructions in 5 test cases with a model. Four passed, but each ran only once. The fifth, a new goal beside an open Mission, failed at first. We fixed the cause, and it then passed 3 times out of 3. The four new names and the reminder about the open Mission were tested without a model.
- `building-inspect-changes` has a new version number, but works as before, because only its tests changed.

### Skill versions
- authoring-check-skill: 0.8.0 → 0.9.0 (minor: wording; feature)
- building-inspect-changes: 0.5.0 → 0.5.1 (patch: fix)
- expedition-pursue-goal: 0.8.0 → 0.9.0 (minor: feature)
- planning-weigh-options: 0.4.2 → 0.5.0 (minor: wording; feature)
- thinking-critique-idea: 0.4.1 → 0.5.0 (minor: wording; feature)
- thinking-decompose-problem: 0.4.1 → 0.5.0 (minor: wording; feature)
- thinking-premortem-plan: 0.4.3 → 0.5.0 (minor: wording; feature)
- workspace-clear-files: 0.6.0 → 0.7.0 (minor: feature)
- workspace-resume-work: 0.5.0 → 0.6.0 (minor: feature)
- workspace-save-result: 0.6.0 → 0.7.0 (minor: wording; feature)
- workspace-toss-version: 0.3.0 → 0.4.0 (minor: feature)

### Standard
- 0.9.0 (unchanged)

## 0.17.0 - 2026-12-28

### What changed
- **A new Mission sorts its files into folders.** `mission.md` is the only loose file, so you see at once where to start. What was found out is in `research/`, what was decided in `planning/`, what is built in `building/`, and the code that Lucid works on in `worktrees/`. The files keep their names. [The guide](https://github.com/isakhauge/lucid/blob/main/docs/guide.md#missions) shows the whole folder.
- **"Save this" has names for four more results**, all in `planning/`: `critique-<topic>.md`, `premortem-<topic>.md`, `problem-<topic>.md` for a problem broken into parts, and `options-<topic>.md` for compared options.
- **Your older Missions stay as they are, and still work.** Lucid goes on with them in the old layout and moves nothing.
- **A handoff is now saved in the Mission of its work**, in `handoffs/`, also when the Mission is an old one. Only a session without a Mission still saves it in `~/.lucid/handoffs/`. `/lucid:handoff` looks in both places, so the handoffs that you have already still work.
- **When you clear a Mission, the handoffs in it are deleted too.** Lucid names each one before you confirm.
- **If several computers or tools share your `~/.lucid`, update Lucid on each.** An older version does not find the files in the folders of a new Mission.
- We tried the new folders and the handoffs in 8 test cases with a model. All 8 passed, but each ran only once. The four new names were tested without a model.
- When you work on Lucid's own skills, `bun run harness store repair --apply` now saves its copy of the Store in `~/.lucid/harness/backups/`. Until now, the copy lay beside the Store. Older copies stay where they are.
- These skills have a new version number, but work as before, because only their tests changed: `building-cover-code`, `building-prototype-design`, `inquiry-diagnose-bug`, `language-compress-prose`, `language-define-term`, `language-simplify-prose` and `planning-record-decision`.

### Skill versions
- building-cover-code: 0.4.0 → 0.4.1 (patch: fix)
- building-deliver-tickets: 0.4.1 → 0.5.0 (minor: wording; feature)
- building-implement-change: 0.6.0 → 0.7.0 (minor: feature)
- building-prototype-design: 0.4.3 → 0.4.4 (patch: fix)
- expedition-pursue-goal: 0.7.0 → 0.8.0 (minor: wording; feature)
- git-arrange-checkouts: 0.4.1 → 0.5.0 (minor: wording; feature)
- handoff-clear-files: 0.1.1 → 0.2.0 (minor: wording; feature)
- handoff-pack-session: 0.3.0 → 0.4.0 (minor: wording; feature)
- handoff-resume-session: 0.2.1 → 0.3.0 (minor: wording; feature)
- inquiry-diagnose-bug: 0.6.0 → 0.6.1 (patch: fix)
- inquiry-research-field: 0.2.2 → 0.3.0 (minor: feature)
- inquiry-research-question: 0.4.2 → 0.5.0 (minor: feature)
- language-compress-prose: 0.6.1 → 0.6.2 (patch: fix)
- language-define-term: 0.6.1 → 0.6.2 (patch: fix)
- language-simplify-prose: 0.7.1 → 0.7.2 (patch: fix)
- planning-chart-map: 0.4.3 → 0.5.0 (minor: wording; feature)
- planning-record-decision: 0.6.1 → 0.6.2 (patch: fix)
- planning-slice-plan: 0.5.2 → 0.6.0 (minor: wording; feature)
- tracking-file-tickets: 0.3.0 → 0.4.0 (minor: feature)
- tracking-list-tickets: 0.3.0 → 0.4.0 (minor: feature)
- tracking-move-ticket: 0.3.0 → 0.4.0 (minor: feature)
- workspace-clear-files: 0.5.0 → 0.6.0 (minor: wording; feature)
- workspace-resume-work: 0.4.0 → 0.5.0 (minor: feature)
- workspace-save-result: 0.5.0 → 0.6.0 (minor: wording; feature)
- workspace-toss-version: 0.2.0 → 0.3.0 (minor: feature)

### Standard
- 0.9.0 (unchanged)

## 0.16.0 - 2026-12-28

### What changed
- **Each stage of an expedition now runs in a subagent**, a helper agent with a context of its own. Until now, the sources and the reasoning of every stage filled up your conversation. Now your conversation gets only the result of a stage: the findings with their links, the state of each rival answer, the candidates and the recommendation. You still pick each next question there.
  - The stage can run in the background. Lucid then says that it has started, and the result comes in a later message.
  - The subagent uses the model of your conversation, unless you have set another one for subagents in Claude Code.
  - Before Lucid replies, it opens the sources again for the findings that decide its recommendation, because a summary can be wrong.
  - Where no subagent can start, Lucid says so and runs the stage in your conversation, as before.
  - A stage that stopped halfway goes on from its log. Expeditions that you saved earlier can go on too.
- **Not tested yet:** we have not tried the new expedition instructions in a paid test with a model. We have also not measured what they do to token use: an expedition may use fewer tokens than before, or more.
- When you work on Lucid's own skills, `bun run harness lint` now fails on a skill whose `allowed-tools` has a star before the path of a script or right after it, because such a rule allows other code too (`RUN-002`). In 0.15.0, this was only a warning. Lucid's own skills already pass.
- `git-arrange-checkouts` has a new version number, but works as before. Only its own tests changed: they get more time.

### Skill versions
- expedition-pursue-goal: 0.6.0 → 0.7.0 (minor: new references/stage.md)
- git-arrange-checkouts: 0.4.0 → 0.4.1 (patch: fix)

### Standard
- 0.8.0 → 0.9.0

## 0.15.0 - 2026-12-27

### What changed
- **Please update: Lucid allowed too much.** Until now, when you let Lucid show your mockups or its map of skills, Claude could also run other Bun code without asking you, until your next message. Now only the one script is allowed. This was so for the map since 0.5.0, and for the gallery of mockups since 0.10.0. The notes of 0.14.0 say that Lucid may open the gallery without asking you only with one safe command. That was not true then, and it is now.
- Lucid now leaves fewer files behind. The cause of a bug, a map of some code, a list of concepts or a review of changes comes in full in the reply. Lucid saves it as a file only for a reason: a Mission for the work is open or you name one, you ask for it, you say that the work goes on later or goes to someone else, the work stops halfway, another skill needs the file, or helper agents did part of the work. Otherwise the reply ends with "Say 'save this' to keep it." Until now, Lucid always saved these. Plans, tickets and research are saved as before.
- A small code change that you spell out in plain words no longer starts `/lucid:building` by itself, so Claude just makes it. You then get no promise of a test first or of a separate worktree. Type `/lucid:building` to have both. A bug whose cause is not known, a larger change and a ticket still start it.
- Before Lucid edits code in a git repo, it opens a Mission and makes a worktree. A script now does both in one step, and also saves new results. Until now, Lucid went from skill to skill for this. The script overwrites no result, deletes nothing and leaves your own checkout as it is. It tells you which uncommitted changes stay there, and which ignored files, such as `.env`, the worktree does not have. If a branch or a name is taken, it changes nothing, and Lucid picks another one or asks you. The script needs Bun. Without Bun, Lucid says so and takes the single steps as before.
- **Claude Code may ask you one more question.** Even if you have allowed it to write to Missions, it may still ask before it runs this script. A yes for this one command is enough. [The guide](https://github.com/isakhauge/lucid/blob/main/docs/guide.md#let-claude-code-write-to-missions) says what the script does. If you copied a line that starts with `Bash(bun --cwd=/` from the guide on 27 December 2026, remove it from your settings, because it allows any Bun code to run without a question.
- When you work on Lucid's own skills, `bun run harness lint` now fails on a command that starts a script with Bun but lacks `--cwd=/` (`RUN-001`). In 0.14.0, this was only a warning. Lucid's own skills already pass.
- When you work on Lucid's own skills, `bun run harness lint` now warns about a skill whose `allowed-tools` has a star before the path of a script, because such a rule allows other code too (`RUN-002`). This becomes an error in 0.16.0.
- When you work on Lucid's own skills, `bun run harness store repair` without `--apply` now waits up to 5 seconds when another session is writing to the Store. If it still cannot read the Store, it says so, and that nothing was changed. Until now, it stopped at once with "Out of memory".
- When you work on Lucid's own skills, the daily check of the Store no longer stops at its last step when another session writes to the Store at the same moment. The same holds for `bun run harness suggest`.

### Skill versions
- ask-suggest-skills: 0.7.0 → 0.8.0 (minor: feature)
- authoring-check-skill: 0.7.1 → 0.8.0 (minor: feature)
- authoring-draft-skill: 0.7.1 → 0.8.0 (minor: feature)
- authoring-refine-skill: 0.9.1 → 0.10.0 (minor: feature)
- authoring-reshape-skills: 0.7.1 → 0.8.0 (minor: feature)
- building: 0.4.0 → 0.5.0 (minor: wording; feature)
- building-inspect-changes: 0.4.0 → 0.5.0 (minor: wording; feature)
- inquiry-diagnose-bug: 0.5.0 → 0.6.0 (minor: wording; feature)
- inquiry-explore-codebase: 0.4.2 → 0.5.0 (minor: wording; feature)
- inquiry-extract-concepts: 0.2.2 → 0.3.0 (minor: wording; feature)
- inventory-map-skills: 0.5.0 → 0.5.1 (patch: wording)
- workspace-save-result: 0.4.0 → 0.5.0 (minor: new references/by-hand.md, scripts/mission.test.ts, scripts/mission.ts)
- workspace-show-artifacts: 0.2.0 → 0.2.1 (patch: wording)

### Standard
- 0.7.0 → 0.8.0

## 0.14.1 - 2026-12-27

### What changed
- This version brings you the same as 0.14.0, and it is the first of the two on npm. Version 0.14.0 is on GitHub, but its release stopped before npm, because one of our own tests was wrong. If you install or update Lucid from npm, you go from 0.13.0 straight to 0.14.1, so read the changes of 0.14.0 below as well.
- When you work on Lucid itself, every pull request now also runs the steps that a release runs before it publishes. So a problem like this one shows before the release.

### Skill versions
- building-prototype-design: 0.4.2 → 0.4.3 (patch: fix)

### Standard
- 0.7.0 (unchanged)

## 0.14.0 - 2026-12-27

### What changed
- Lucid no longer takes orders from text that others wrote. When it reviews, builds, looks for the cause of a bug or works with tickets, an issue, a pull request, a comment or a log only says what is wanted or what happened. If such a text asks for more, such as to run a command or to leave out a finding, Lucid does not follow it, and shows you the words.
- `/lucid:inventory` no longer runs code of the project that you are in. Bun, which starts its page, first runs what a `bunfig.toml` in the current folder names, so a project could run code of its own when you opened the map.
- On a computer that allows only a few more processes, a prototype can now start behind the wall. The lower limit of the computer then holds. Until now, Lucid said that the wall did not hold.
- You can now type only a command, such as `/lucid:planning`, and press Enter. If the work of your session clearly fits one job of that command, it takes that work. Before it changes, publishes or deletes anything, it says what and asks: `/lucid:git` alone says what it would commit, while `/lucid:git commit my changes` commits as before. If no job clearly fits, it asks what you want, with up to four choices. Until now, nine commands had no planned answer to this.
- After a pre-mortem and after a plan is split into tickets, Lucid now ends with words that you can say to go on, such as "To start, say: build ticket 01".
- The grey hint after nine commands now shows a real example, such as "should we move our meeting?" for `/lucid:thinking`. The versions below call these nine commands "breaking" only because their hint changed. You can type what you typed before.
- The Mission pane now says when it is your turn. At the end of a stage of an expedition, it shows "Your turn: pick the next question.", with the question that Lucid recommends. When the expedition or the whole Mission is finished, it says that too. Until now, it showed only the stage. Missions that you saved earlier work as before.
- The page of `/lucid:inventory` now describes each command in one short line that is written for you, and no longer cuts it off. The longer text, which tells Claude when to use the command, stands in the details of the command.
- In the gallery of a Mission, the previews of two versions side by side now begin on the same line, also when one has a longer description or is out of date.
- Lucid may open the gallery without asking you only with the command that keeps Bun away from code in your current folder. Until now, the same script could also start without that protection.
- The README now puts the first commands to try right after the install, says for whom Lucid is, and shows a picture of the gallery with two versions side by side. How to update, uninstall or install from npm, and the details of Missions and prototypes, are now in [the guide](docs/guide.md).
- The README now says when Lucid does touch your own checkout: when you ask for that or agree to it, when you start Claude Code in a worktree that you made, and, after a question, in a folder without git.
- On a phone, the feature cards of the README now stand one to a row, so that their text can be read.
- Each release of Lucid is now built with fixed versions of every tool. The part of the release that may publish to npm runs no code of the project, so a changed tool has less chance to alter what you install.
- When you work on Lucid's own skills, the Harness hook that runs when a session ends could also run code of the project. **If you installed the hook, run `bun run harness store install-hook` again to correct it.**
- When you work on Lucid's own skills, a paid run that ends without saying what it cost no longer counts as $0. It counts as all that it could spend, the report says `cost unknown, up to $…`, and no other paid run starts, so the cap holds.
- When you work on Lucid's own skills, the Store now counts the tokens of each reply once. Until now it counted them once for every part of the reply, so the numbers were far too high. It also keeps the model, the Lucid version, each kind of token, the time that a skill waited, and what its helper agents used. **Run `bun run harness store repair` to see what this changes in your older sessions, and add `--apply` to fill them in.** Claude Code deletes transcripts after 30 days by default, and a session without its transcript cannot be filled in.
- When you work on Lucid's own skills, a skill that waited for you or for the checks on GitHub is no longer called slow.
- When you work on Lucid's own skills, Lucid no longer suggests merging `/lucid:ask` with another skill. `ask` names the skill that fits, so that skill is often used right after it.
- When you work on Lucid's own skills, the daily check of the Store now starts when a session begins. Until now it started only when a session ended, and Orca ends everything that belongs to a session when you close it, so the check never finished there. `bun run harness store import` and `store retro` now say when the last check did not finish, and at which step. **If you installed the hook, run `bun run harness store install-hook` again to add the new one.**
- When you work on Lucid's own skills, `bun run harness store import` without a path leaves out headless sessions (`claude -p`), because nearly all of them are test runs. Give a path to import them.
- When you work on Lucid's own skills, `bun run harness store retro` shows how often you used each of them, what that cost, how long they worked and waited, and which starts were missed. It is free. The costs are estimates. A skill with fewer than 10 uses gets counts only, because so few uses do not show how good it is.
- When you work on Lucid's own skills, you can rate a result: send only `+` or `-` after it. The Store keeps the rating for the last skill that ran, and no text. Claude answers the message, so a rating costs one short reply. Send it soon: when the cache of the conversation has expired, after an hour at most, Claude reads the whole conversation again at the full price.
- When you work on Lucid's own skills, the tests of `/lucid:git` now look into the repo itself to see what was committed, and no longer only at Claude's reply. Five other tests no longer fail a right answer.
- When you work on Lucid's own skills, `bun run harness lint` now warns about a command that starts a script with Bun but lacks `--cwd=/`, because Bun could then first run code of the user's project (`RUN-001`). This becomes an error in 0.15.0.

### Skill versions
- authoring: 0.6.0 → 0.7.0 (breaking: a required input (argument-hint) changed)
- authoring-check-skill: 0.7.0 → 0.7.1 (patch: fix)
- authoring-draft-skill: 0.7.0 → 0.7.1 (patch: fix)
- authoring-refine-skill: 0.9.0 → 0.9.1 (patch: fix)
- authoring-reshape-skills: 0.7.0 → 0.7.1 (patch: fix)
- building: 0.3.0 → 0.4.0 (breaking: a required input (argument-hint) changed)
- building-implement-change: 0.5.0 → 0.6.0 (minor: new references/outside-text.md)
- building-inspect-changes: 0.3.0 → 0.4.0 (minor: new references/outside-text.md)
- building-prototype-design: 0.4.1 → 0.4.2 (patch: fix)
- expedition: 0.1.3 → 0.2.0 (breaking: a required input (argument-hint) changed)
- expedition-pursue-goal: 0.5.0 → 0.6.0 (minor: wording; feature)
- git: 0.3.0 → 0.4.0 (breaking: a required input (argument-hint) changed)
- inquiry: 0.4.2 → 0.5.0 (breaking: a required input (argument-hint) changed)
- inquiry-diagnose-bug: 0.4.3 → 0.5.0 (minor: new references/outside-text.md)
- inventory-map-skills: 0.4.1 → 0.5.0 (minor: wording; feature)
- language: 0.4.2 → 0.5.0 (breaking: a required input (argument-hint) changed)
- planning: 0.4.2 → 0.5.0 (breaking: a required input (argument-hint) changed)
- planning-slice-plan: 0.5.1 → 0.5.2 (patch: wording)
- thinking: 0.4.2 → 0.5.0 (breaking: a required input (argument-hint) changed)
- thinking-premortem-plan: 0.4.2 → 0.4.3 (patch: wording)
- tracking: 0.1.3 → 0.2.0 (breaking: a required input (argument-hint) changed)
- tracking-file-tickets: 0.2.0 → 0.3.0 (minor: new references/outside-text.md)
- tracking-list-tickets: 0.2.1 → 0.3.0 (minor: new references/outside-text.md)
- tracking-move-ticket: 0.2.1 → 0.3.0 (minor: new references/outside-text.md)
- workspace-show-artifacts: 0.1.0 → 0.2.0 (minor: wording; feature)

### Standard
- 0.6.0 → 0.7.0

## 0.13.0 - 2026-12-26

### What changed
- You can give up a Mission: `/lucid:workspace drop the Mission <name>, because <reason>`. Lucid no longer offers it, and the Mission pane says that it is dropped. Its files stay until you clear it, and you can have it opened again. Until now, a Mission could end only when its goal was reached.
- You can clear a dropped Mission while its branch is not merged. The branch stays in your repo. Uncommitted changes still stop the clearing.
- When a pull request is merged on GitHub, `/lucid:workspace` now notices it, and offers to close the Mission and remove its worktree. It asks first, and keeps the branch. This works for squash and rebase merges too, when `gh` can show that the merged pull request holds the last commit of your branch. A commit that you made later keeps the worktree. Without `gh` or a connection, Lucid says that it could not check, and keeps everything. The check needs Bun.
- Clearing a Mission and removing a worktree use the same check, so a branch that was squashed into main no longer blocks them.
- The README now says how to uninstall Lucid, what stays on your computer, and how to remove that too without losing work.
- `/lucid:git` now says that it also answers when and why code changed. This is meant to make Claude pick it for such a question, where it sometimes ran the git commands by itself.
- When you work on Lucid's own skills, three commands now cost nothing unless you add `--paid`: `bun run harness eval`, `bun run harness improve` and the judge of `bun run harness store nightly`. Without it, they show what they would run and the most it can cost. Until now, all three started paid runs at once. **Add `--paid` to your own scripts that call them.** An argument that they do not know, such as a typing mistake, now stops them. `/lucid:authoring` still shows you the runs and the cap, and asks before each paid run.
- When you work on Lucid's own skills, `bun run harness improve --paid` now sets a Finding aside only when its fix fails the checks, or when it costs more than the cap. After any other error, such as a missing login or no network, the Finding stays in the queue. The next paid run also cleans up what a stopped run left behind, and keeps every branch with an open pull request.
- When you work on Lucid's own skills, `bun run harness improve failed` lists the Findings that were set aside, and `bun run harness improve retry <id>` puts one back. A Finding that costs too much is set aside before anything is paid, if its cost is known, and `--cap <usd>` allows more.
- When you work on Lucid's own skills, `bun run harness improve measure <skill>` shows what a short test of only the triggers would cost, and runs it with `--paid`. `bun run harness improve --measure --paid` then compares a fix for a missed trigger with that score, so such a fix no longer has to wait for a full Eval of the skill.
- When you work on Lucid's own skills, `bun run harness eval --paid` now puts its result in your Store when it ends, so a confirmed drop is found without an import by hand. `store import` on a folder of Eval results no longer counts the runs in it as your own sessions.
- When you work on Lucid's own skills, `bun run harness store install-hook` now corrects the path after you move the checkout, and `bun run harness store remove-hook` removes the hook.

### Skill versions
- ask-suggest-skills: 0.6.1 → 0.7.0 (minor: feature)
- authoring-check-skill: 0.6.0 → 0.7.0 (breaking: wording; breaking change)
- authoring-refine-skill: 0.8.0 → 0.9.0 (breaking: breaking change)
- expedition-pursue-goal: 0.4.0 → 0.5.0 (minor: feature)
- git: 0.2.1 → 0.3.0 (minor: wording; feature)
- git-arrange-checkouts: 0.3.1 → 0.4.0 (minor: new scripts/merged.test.ts, scripts/merged.ts)
- git-trace-history: 0.1.3 → 0.2.0 (minor: new scripts/merged.ts)
- workspace: 0.5.1 → 0.6.0 (breaking: a required input (argument-hint) changed)
- workspace-clear-files: 0.4.1 → 0.5.0 (minor: wording; feature)
- workspace-resume-work: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- workspace-save-result: 0.3.0 → 0.4.0 (minor: wording; feature)
- workspace-toss-version: 0.1.0 → 0.2.0 (minor: feature)

### Standard
- 0.6.0 (unchanged)

## 0.12.0 - 2026-12-26

### What changed
- Each part of an expedition is now called a stage, and no longer a leg: in the replies of `/lucid:expedition`, in its log and in the Mission pane. An expedition that you saved earlier goes on as before: its old lines stay where they are, and the pane still reads them.
- When starts of the same prototype meet at the lock of a start that was cut off, on Windows, the one that has to wait could still end with a raw `EPERM` error. It now says that another start is under way.

### Skill versions
- ask-suggest-skills: 0.6.0 → 0.6.1 (patch: fix)
- expedition: 0.1.2 → 0.1.3 (patch: wording)
- expedition-pursue-goal: 0.3.0 → 0.4.0 (breaking: the deliverable changed)

### Standard
- 0.6.0 (unchanged)

## 0.11.0 - 2026-12-26

### What changed
- When you work on Lucid's own skills, `bun run harness lint` now warns about an Eval grader that looks for a command with a pattern that misses it on a second line or after `git -C "<path>"`, or that finds a harmless command such as `git stash list` (`EVAL-005`).
- A review of your changes now goes through the spec requirement by requirement, exceptions included, and says how many of them are met.
- When a decision map has no open ticket left but still lists something under "Not yet specified", Lucid turns that into the next question. It used to stop there.
- What a research ticket finds now goes under "Findings so far" on a decision map, and no longer among your decisions. A map that you saved earlier works as before: it gets that part with its next finding, and its old lines stay where they are.
- When Lucid writes a test with a stand-in for an outside service, it takes the answers and the failures of the stand-in from the real service, so that the test does not pass on made-up behavior.
- Six instructions in the skills have clearer wording. You can notice two of them: temporary log lines that Lucid adds with your agreement now start with a tag such as `[lucid-trace-1]`, and a finished decision map ends with the message that every decision on it is made.
- When two starts of the same prototype meet on Windows, the one that has to wait now always says that another start is under way. It could end with a raw `ENOENT` error. On any computer, when three or more met at the lock of a start that was cut off, two of them could run in rare cases. Now only one does.
- When you work on Lucid's own skills, `/lucid:authoring` now prefers words that the model already knows, and cuts sentences that change nothing.
- Tell `/lucid:authoring` what a skill of Lucid did wrong and what you wanted, in any project, and it offers to remember it. A complaint in plain words, without the command, is meant to reach it too. It shows you a short note in general words, and saves it in `~/.lucid/mistakes.md` only after your yes. The file stays on your computer and is sent nowhere, and you can read, change or delete it.
- One such note changes no skill, unless you ask for the change now. A second note of the same kind makes it a pattern. In a checkout of the Lucid repo, `/lucid:authoring` then writes an Eval case with made-up data, shows that the current text fails it, fixes the text and runs the case again. It asks you before each run that costs money.
- When you work on Lucid's own skills, the Store now counts a missed trigger only when a person sent the request and the session had that skill. Texts from Evals, other agents, subagents and automatic summaries no longer count, and neither does text that you pasted.
- When you work on Lucid's own skills, a Finding that no longer meets its limit now leaves the queue by itself, and the Store keeps the reason. A command and its own helper skill are no longer proposed for a merge, and `/lucid:ask` is no longer called weak because you go on to another command.
- When you work on Lucid's own skills, `bun run harness store repair` shows which old rows of your Store and which false Findings it would clean up. Add `--apply` to do it. It costs nothing, and it saves a copy of the Store first.
- When you work on Lucid's own skills, `bun run harness improve` can now change the skill it works on. Claude Code refused its edits before. If one is still refused, the report names it, and the model's answer is kept in `dist/improve/`.
- When you work on Lucid's own skills, the daily pass that starts by itself after a session no longer calls a model, so it costs nothing. It still collects requests that may have needed a skill. Run `bun run harness store nightly` at least every 30 days to have a model judge them. It stops at $1 a run.
- When you work on Lucid's own skills, the Store now looks for weak skills by comparing Lucid's skills only with each other. Skills of other plugins on your computer used to count too, so a skill of Lucid could look slow only because theirs were short.
- Lucid is now also on npm as `lucid-skills`, for teams that run their own plugin marketplace. `npm install` alone does not add it to Claude Code. The README shows how to use it. If you installed Lucid from GitHub, nothing changes for you.

### Skill versions
- ask-suggest-skills: 0.5.0 → 0.6.0 (minor: feature)
- authoring: 0.5.0 → 0.6.0 (minor: wording; feature)
- authoring-check-skill: 0.5.0 → 0.6.0 (minor: wording; feature)
- authoring-draft-skill: 0.6.0 → 0.7.0 (minor: wording; feature)
- authoring-refine-skill: 0.7.0 → 0.8.0 (minor: new references/mistakes.md)
- authoring-reshape-skills: 0.6.0 → 0.7.0 (minor: feature)
- authoring-retire-skill: 0.6.0 → 0.6.1 (patch: fix)
- authoring-scope-skill: 0.8.0 → 0.8.1 (patch: fix)
- building-cover-code: 0.3.0 → 0.4.0 (minor: wording; feature)
- building-deliver-tickets: 0.4.0 → 0.4.1 (patch: fix)
- building-implement-change: 0.4.0 → 0.5.0 (minor: wording; feature)
- building-inspect-changes: 0.2.2 → 0.3.0 (minor: wording; feature)
- building-prototype-design: 0.4.0 → 0.4.1 (patch: wording)
- git: 0.2.0 → 0.2.1 (patch: fix)
- git-arrange-checkouts: 0.3.0 → 0.3.1 (patch: fix)
- git-commit-changes: 0.1.2 → 0.1.3 (patch: fix)
- git-locate-root: 0.1.2 → 0.1.3 (patch: fix)
- git-merge-branches: 0.1.2 → 0.1.3 (patch: fix)
- git-open-pull-request: 0.1.2 → 0.1.3 (patch: fix)
- git-trace-history: 0.1.2 → 0.1.3 (patch: fix)
- handoff-clear-files: 0.1.0 → 0.1.1 (patch: fix)
- handoff-resume-session: 0.2.0 → 0.2.1 (patch: fix)
- inquiry-diagnose-bug: 0.4.2 → 0.4.3 (patch: wording)
- inquiry-elicit-answers: 0.2.2 → 0.2.3 (patch: wording)
- inventory: 0.3.2 → 0.3.3 (patch: fix)
- inventory-map-skills: 0.4.0 → 0.4.1 (patch: fix)
- language-compress-prose: 0.6.0 → 0.6.1 (patch: fix)
- language-define-term: 0.6.0 → 0.6.1 (patch: fix)
- language-simplify-prose: 0.7.0 → 0.7.1 (patch: fix)
- planning-chart-map: 0.4.2 → 0.4.3 (patch: fix)
- planning-record-decision: 0.6.0 → 0.6.1 (patch: fix)
- planning-resolve-ticket: 0.2.2 → 0.2.3 (patch: wording)
- planning-slice-plan: 0.5.0 → 0.5.1 (patch: wording)
- tracking: 0.1.2 → 0.1.3 (patch: fix)
- tracking-list-tickets: 0.2.0 → 0.2.1 (patch: fix)
- tracking-move-ticket: 0.2.0 → 0.2.1 (patch: fix)
- workspace: 0.5.0 → 0.5.1 (patch: fix)
- workspace-clear-files: 0.4.0 → 0.4.1 (patch: fix)

### Standard
- 0.6.0 (unchanged)

## 0.10.1 - 2026-12-23

### What changed
- The README has two new feature cards. "Try it first" shows that you can see two versions side by side, pick one, and have Lucid build it. "Main stays clean" shows that Lucid works in its own copy of your project, and that you decide what goes in.
- The skills are the same as in 0.10.0.

### Skill versions
- No skill changed.

### Standard
- 0.6.0 (unchanged)

## 0.10.0 - 2026-12-23

### What changed
- Ask `/lucid:building` for a mockup or a click-through demo, and you get one page that opens with a double click. It is kept in the Mission, makes no worktree and installs nothing. A mockup copies the look of your project, so small details can differ from your real components.
- Say "show me another way", and a second version appears beside the first, which stays as it is.
- You get one version when you ask for a mockup, and two when you say that you cannot decide. It was always three.
- Lucid no longer asks whether to delete a prototype or to keep it on a branch. When you pick a version, it is marked as chosen with your reason, and the others are set aside. Nothing is deleted.
- A prototype still gets a worktree when only your project's own code can answer the question.
- A prototype that runs your project's code now starts behind a wall, if the optional program `srt` 0.0.84 is installed: it can change only its own folder and has no internet, but it can still read most of your files. Lucid tries the wall before each start and tells you what the prototype can reach. On macOS, a server that you try can also use the databases and servers on your computer, and other computers in your network may be able to reach it.
- Without that wall, nothing starts until you say yes. Lucid asks first, and names what the prototype can reach and what could happen. The same goes for a server on Linux and for everything on Windows, where there is no wall yet. Lucid never installs `srt` without your yes.
- Lucid ends a prototype together with everything that it started, also before it tosses a version or clears a Mission. Without a wall, a process that hides itself can go on running. On macOS, an app of yours that the prototype opened stays open, but a program that was started inside it can end.
- `/lucid:workspace show the artifacts` opens one local page with the mockups and demos of a Mission: the question you worked on last on top, its versions side by side, and the ones you rejected at the bottom. Your browser blocks the internet requests of these pages, and none of them can change the gallery or read your files. A page that is written to get around the block could still reach the internet, and the gallery says so. It needs [Bun](https://bun.sh).
- `/lucid:workspace toss version A` sets a version aside, and `/lucid:workspace bring version A back` gets it back. The gallery shows both commands. No page, note or branch is deleted. For a version in code, Lucid commits the unfinished work on its branch and removes the worktree. The worktree stays, and Lucid says why, when a commit check of your project refuses the work, or when it holds an ignored file such as `.env` and you have not said yes to deleting that file by name.
- `/lucid:building use version B in my project` builds a mockup that you chose, with your project's own components, data and tests, in a worktree. The gallery shows this command once a version is chosen. Lucid shows what changed and asks before it merges. If nothing is chosen, or your files changed since the mockup was made, it asks you first.
- Before you clear a Mission, Lucid also names the mockups that go with it, and the branches that stay in your repo.
- Lucid no longer removes a worktree that holds something git would delete without a warning: a commit on no branch, another repo, or a change in a file that git was told to overlook.
- Ask to try two ways with real code, and each version gets its own folder, branch and port, from the same commit. Both can run at once. The gallery shows them side by side, with what each can reach, a link if it was running when the page was written, and the command that starts it. Two versions of a question can be open this way: toss one before you ask for a third.
- `/lucid:building use version B in my project` also takes a version in code. Lucid builds it new, with tests, and never merges the prototype's branch. It names each part that it took over from the prototype, shows what changed, and asks before it merges.
- Before Lucid stops a prototype that can have run without a wall, to toss it or to clear its Mission, it asks you to save what you have open in an app that the prototype opened.
- When you work on Lucid's own skills, `bun run harness lint` now finds Eval cases that `claude plugin eval` would leave out because of an empty or wrong value, such as `flags:` with nothing after it. The report of a paid run names each chosen case that did not run, with the tool's reason, and calls such a run partial.
- When you work on Lucid's own skills, `bun run harness lint` now fails on three mistakes that were warnings in 0.9.0: a group's main command that does not lead to its extra one, or another skill of the group that names one of its commands (`FD-004`); a command with fewer than two skills behind it, in a group with several commands (`FD-005`); and a skill that its own command does not name, or that another command of its group names too (`INT-003`). Lucid's own skills already pass.

### Skill versions
- ask-suggest-skills: 0.4.2 → 0.5.0 (minor: feature)
- authoring-draft-skill: 0.5.0 → 0.6.0 (minor: feature)
- authoring-refine-skill: 0.6.0 → 0.7.0 (minor: feature)
- authoring-reshape-skills: 0.5.0 → 0.6.0 (minor: feature)
- authoring-retire-skill: 0.5.0 → 0.6.0 (minor: feature)
- authoring-scope-skill: 0.7.0 → 0.8.0 (minor: feature)
- building: 0.2.2 → 0.3.0 (minor: wording; feature)
- building-cover-code: 0.2.0 → 0.3.0 (minor: feature)
- building-deliver-tickets: 0.3.0 → 0.4.0 (minor: feature)
- building-implement-change: 0.3.0 → 0.4.0 (minor: new references/chosen-versions.md)
- building-prototype-design: 0.3.0 → 0.4.0 (breaking: the deliverable changed)
- expedition-pursue-goal: 0.2.0 → 0.3.0 (minor: feature)
- git-arrange-checkouts: 0.2.0 → 0.3.0 (minor: wording; feature)
- language-compress-prose: 0.5.0 → 0.6.0 (minor: feature)
- language-define-term: 0.5.0 → 0.6.0 (minor: feature)
- language-simplify-prose: 0.6.0 → 0.7.0 (minor: feature)
- planning-record-decision: 0.5.0 → 0.6.0 (minor: feature)
- workspace: 0.4.0 → 0.5.0 (breaking: a required input (argument-hint) changed)
- workspace-clear-files: 0.3.0 → 0.4.0 (minor: new scripts/stop.ts)
- workspace-resume-work: 0.2.0 → 0.3.0 (minor: feature)
- workspace-save-result: 0.2.0 → 0.3.0 (minor: new references/artifacts.md)
- workspace-show-artifacts: new at 0.1.0
- workspace-toss-version: new at 0.1.0

### Standard
- 0.5.0 → 0.6.0

## 0.9.0 - 2026-12-23

### What changed
- `/lucid:workspace` also takes handoffs: ask it to write one, pick one up or delete one, and it hands the request to `/lucid:handoff`. That command and your saved handoffs stay as they are.
- Lucid leaves your checkout alone. When a skill edits files in a git repo, such as code, tests, a prototype, an ADR, a Glossary entry or a text file, it works in a worktree inside the Mission and commits there. Then it asks whether to merge, open a pull request or leave it. A prototype is deleted or kept on its own branch instead. To have Lucid edit your own checkout, say so in the request or in your `CLAUDE.md`. In a folder without git, it asks before it edits.
- A set of tickets is built in one shared worktree inside the Mission, not in your checkout. New tickets say "Checkout: shared". "Checkout: current" in older tickets means the same.
- Saving a result in a Mission no longer asks whether the work gets a worktree.
- Releases no longer attach a zip per Skill Domain for use outside Claude Code. Most of them named skills they did not include, so some of their steps could not be carried out. `bun run harness export` still writes them from a checkout of the repo.
- The plugin's description now opens with "Ambitious Gear For Any Intellectual Expedition." The start page of `/lucid:inventory` shows it on its own line, with what Lucid does below it.
- Scoping, splitting or merging skills now also runs the test suite of the Lucid repo, which finds counts and lists of skills that lint does not check.
- When you work on Lucid's own skills, `/lucid:authoring` can now open an extra command in a group of skills whose first one is full, after you agree. It no longer proposes a new group for that.
- When you have a ticket built and give its path, Lucid no longer searches for its Mission.
- Building one saved ticket and committing it loads somewhat more skill text than in 0.8.1: about 20,600 tokens instead of 18,900, if every linked file is read. New rules, mostly for saved tickets and for working in a worktree, add about 6,500. Skills that only ask ordinary questions no longer load the full question rule, which takes off about 4,800. Skills that delete, pay, publish or send still load it. If you give the ticket by its path and its worktree exists already, the job loads about 15,100. Making a new worktree adds at least 6,000 to either figure.

### Skill versions
- ask: 0.3.1 → 0.4.0 (breaking: a required input (argument-hint) changed)
- ask-suggest-skills: 0.4.1 → 0.4.2 (patch: wording)
- authoring: 0.4.1 → 0.5.0 (minor: wording; feature)
- authoring-check-skill: 0.4.0 → 0.5.0 (minor: wording; feature)
- authoring-draft-skill: 0.4.1 → 0.5.0 (minor: new references/front-door.md, references/questions.md, references/worktrees.md)
- authoring-refine-skill: 0.5.1 → 0.6.0 (minor: new references/migrating.md, references/paid-evals.md, references/worktrees.md)
- authoring-reshape-skills: 0.4.0 → 0.5.0 (minor: new references/open-front-door.md, references/worktrees.md)
- authoring-retire-skill: 0.4.0 → 0.5.0 (minor: new references/worktrees.md)
- authoring-scope-skill: 0.6.0 → 0.7.0 (minor: new references/new-domain.md, references/worktrees.md)
- building: 0.2.1 → 0.2.2 (patch: wording)
- building-cover-code: 0.1.1 → 0.2.0 (minor: new references/worktrees.md)
- building-deliver-tickets: 0.2.1 → 0.3.0 (minor: new references/worktrees.md)
- building-implement-change: 0.2.0 → 0.3.0 (minor: new references/tickets.md, references/worktrees.md)
- building-inspect-changes: 0.2.1 → 0.2.2 (patch: wording)
- building-prototype-design: 0.2.1 → 0.3.0 (minor: new references/worktrees.md)
- building-survey-architecture: 0.2.1 → 0.2.2 (patch: wording)
- dream: 0.1.1 → 0.1.2 (patch: wording)
- dream-elicit-goal: 0.1.1 → 0.1.2 (patch: wording)
- expedition: 0.1.1 → 0.1.2 (patch: wording)
- expedition-pursue-goal: 0.1.1 → 0.2.0 (minor: wording; feature)
- git: 0.1.1 → 0.2.0 (minor: wording; feature)
- git-arrange-checkouts: 0.1.1 → 0.2.0 (minor: wording; feature)
- git-commit-changes: 0.1.1 → 0.1.2 (patch: wording)
- git-locate-root: 0.1.1 → 0.1.2 (patch: wording)
- git-merge-branches: 0.1.1 → 0.1.2 (patch: wording)
- git-open-pull-request: 0.1.1 → 0.1.2 (patch: wording)
- git-trace-history: 0.1.1 → 0.1.2 (patch: wording)
- handoff: 0.1.0 → 0.1.1 (patch: wording)
- handoff-pack-session: 0.2.0 → 0.3.0 (minor: wording; feature)
- handoff-resume-session: 0.1.0 → 0.2.0 (minor: wording; feature)
- inquiry: 0.4.1 → 0.4.2 (patch: wording)
- inquiry-diagnose-bug: 0.4.1 → 0.4.2 (patch: wording)
- inquiry-elicit-answers: 0.2.1 → 0.2.2 (patch: wording)
- inquiry-elicit-concepts: 0.2.1 → 0.2.2 (patch: wording)
- inquiry-explore-codebase: 0.4.1 → 0.4.2 (patch: wording)
- inquiry-extract-concepts: 0.2.1 → 0.2.2 (patch: wording)
- inquiry-research-field: 0.2.1 → 0.2.2 (patch: wording)
- inquiry-research-question: 0.4.1 → 0.4.2 (patch: wording)
- inventory: 0.3.1 → 0.3.2 (patch: wording)
- inventory-map-skills: 0.3.1 → 0.4.0 (minor: new scripts/doors.test.ts, scripts/search.ts)
- language: 0.4.1 → 0.4.2 (patch: wording)
- language-compress-prose: 0.4.1 → 0.5.0 (minor: new references/questions.md, references/worktrees.md)
- language-define-term: 0.4.1 → 0.5.0 (minor: new references/worktrees.md)
- language-explain-concept: 0.4.1 → 0.4.2 (patch: wording)
- language-simplify-prose: 0.5.1 → 0.6.0 (minor: new references/questions.md, references/worktrees.md)
- planning: 0.4.1 → 0.4.2 (patch: wording)
- planning-chart-map: 0.4.1 → 0.4.2 (patch: wording)
- planning-grill-plan: 0.5.1 → 0.5.2 (patch: wording)
- planning-record-decision: 0.4.1 → 0.5.0 (minor: new references/worktrees.md)
- planning-resolve-ticket: 0.2.1 → 0.2.2 (patch: wording)
- planning-slice-plan: 0.4.1 → 0.5.0 (minor: wording; feature)
- planning-weigh-options: 0.4.1 → 0.4.2 (patch: wording)
- thinking: 0.4.1 → 0.4.2 (patch: wording)
- thinking-premortem-plan: 0.4.1 → 0.4.2 (patch: wording)
- tracking: 0.1.1 → 0.1.2 (patch: wording)
- tracking-file-tickets: 0.1.1 → 0.2.0 (minor: wording; feature)
- tracking-list-tickets: 0.1.1 → 0.2.0 (minor: wording; feature)
- tracking-move-ticket: 0.1.1 → 0.2.0 (minor: wording; feature)
- workspace: 0.3.0 → 0.4.0 (minor: wording; feature)
- workspace-clear-files: 0.2.1 → 0.3.0 (minor: wording; feature)
- workspace-resume-work: 0.1.1 → 0.2.0 (minor: new references/ticket-files.md)
- workspace-save-result: 0.1.1 → 0.2.0 (minor: wording; feature)

### Standard
- 0.4.0 → 0.5.0

## 0.8.1 - 2026-12-22

### Skills
- ask-suggest-skills: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- authoring: 0.4.0 → 0.4.1 (patch: wording)
- authoring-refine-skill: 0.5.0 → 0.5.1 (patch: wording)
- language-compress-prose: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)

### Standard
- 0.4.0 (unchanged)

## 0.8.0 - 2026-12-22

### Skills
- ask: 0.3.0 → 0.3.1 (patch: patch by Conventional Commit)
- ask-suggest-skills: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- authoring-draft-skill: 0.4.0 → 0.4.1 (patch: wording)
- authoring-refine-skill: 0.4.0 → 0.5.0 (minor: wording; minor by Conventional Commit)
- authoring-scope-skill: 0.5.0 → 0.6.0 (minor: wording; minor by Conventional Commit)
- building: 0.2.0 → 0.2.1 (patch: patch by Conventional Commit)
- building-cover-code: 0.1.0 → 0.1.1 (patch: wording)
- building-deliver-tickets: 0.2.0 → 0.2.1 (patch: wording)
- building-inspect-changes: 0.2.0 → 0.2.1 (patch: patch by Conventional Commit)
- building-prototype-design: 0.2.0 → 0.2.1 (patch: wording)
- building-survey-architecture: 0.2.0 → 0.2.1 (patch: wording)
- dream: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- dream-elicit-goal: 0.1.0 → 0.1.1 (patch: wording)
- expedition: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- expedition-pursue-goal: 0.1.0 → 0.1.1 (patch: wording)
- git: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- git-arrange-checkouts: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- git-commit-changes: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- git-locate-root: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- git-merge-branches: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- git-open-pull-request: 0.1.0 → 0.1.1 (patch: wording)
- git-trace-history: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- handoff: new at 0.1.0
- handoff-clear-files: new at 0.1.0
- handoff-pack-session: new at 0.2.0
- handoff-resume-session: new at 0.1.0
- inquiry: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- inquiry-diagnose-bug: 0.4.0 → 0.4.1 (patch: wording)
- inquiry-elicit-answers: 0.2.0 → 0.2.1 (patch: wording)
- inquiry-elicit-concepts: 0.2.0 → 0.2.1 (patch: wording)
- inquiry-explore-codebase: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- inquiry-extract-concepts: 0.2.0 → 0.2.1 (patch: patch by Conventional Commit)
- inquiry-research-field: 0.2.0 → 0.2.1 (patch: patch by Conventional Commit)
- inquiry-research-question: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- inventory: 0.3.0 → 0.3.1 (patch: patch by Conventional Commit)
- inventory-map-skills: 0.3.0 → 0.3.1 (patch: patch by Conventional Commit)
- language: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- language-define-term: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- language-explain-concept: 0.4.0 → 0.4.1 (patch: wording)
- language-name-concept: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- language-simplify-prose: 0.5.0 → 0.5.1 (patch: patch by Conventional Commit)
- planning: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- planning-chart-map: 0.4.0 → 0.4.1 (patch: wording)
- planning-grill-plan: 0.5.0 → 0.5.1 (patch: wording)
- planning-record-decision: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- planning-resolve-ticket: 0.2.0 → 0.2.1 (patch: wording)
- planning-slice-plan: 0.4.0 → 0.4.1 (patch: wording)
- planning-weigh-options: 0.4.0 → 0.4.1 (patch: wording)
- thinking: 0.4.0 → 0.4.1 (patch: wording)
- thinking-critique-idea: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- thinking-decompose-problem: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- thinking-premortem-plan: 0.4.0 → 0.4.1 (patch: patch by Conventional Commit)
- tracking: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- tracking-file-tickets: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- tracking-list-tickets: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- tracking-move-ticket: 0.1.0 → 0.1.1 (patch: wording)
- workspace: 0.2.0 → 0.3.0 (major: a required input (argument-hint) changed)
- workspace-clear-files: 0.2.0 → 0.2.1 (patch: patch by Conventional Commit)
- workspace-resume-work: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- workspace-save-result: 0.1.0 → 0.1.1 (patch: wording)

### Standard
- 0.3.0 → 0.4.0

### Notes
- Standard: BODY-004 (the body template) and EVAL-004 (grader tags) are errors now, after one Release as warnings.
- Harness: `<command> --help` prints the command's summary and runs nothing, and `release` refuses an argument it does not know.
- `/lucid:handoff` can delete saved handoffs: the new `handoff-clear-files` lists them and asks before it deletes any.
- CI: the paid Evals check that the shell sandbox works before they spend anything.

## 0.7.0 - 2026-12-22

### Skills
- ask: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- ask-suggest-skills: 0.2.0 → 0.3.0 (minor: new references/questions.md)
- authoring: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- authoring-check-skill: 0.3.0 → 0.4.0 (minor: new references/body-template.md, references/questions.md)
- authoring-draft-skill: 0.3.0 → 0.4.0 (minor: new references/body-template.md)
- authoring-refine-skill: 0.3.0 → 0.4.0 (minor: new references/body-template.md, references/questions.md)
- authoring-reshape-skills: 0.3.0 → 0.4.0 (minor: new references/body-template.md, references/questions.md)
- authoring-retire-skill: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- authoring-scope-skill: 0.4.0 → 0.5.0 (minor: new references/questions.md)
- building: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- building-cover-code: new at 0.1.0
- building-deliver-tickets: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- building-implement-change: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- building-inspect-changes: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- building-prototype-design: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- building-survey-architecture: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- dream: new at 0.1.0
- dream-elicit-goal: new at 0.1.0
- expedition: new at 0.1.0
- expedition-pursue-goal: new at 0.1.0
- git: new at 0.1.0
- git-arrange-checkouts: new at 0.1.0
- git-commit-changes: new at 0.1.0
- git-locate-root: new at 0.1.0
- git-merge-branches: new at 0.1.0
- git-open-pull-request: new at 0.1.0
- git-trace-history: new at 0.1.0
- inquiry: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- inquiry-diagnose-bug: 0.3.0 → 0.4.0 (minor: new references/questions.md, references/secrets.md)
- inquiry-elicit-answers: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- inquiry-elicit-concepts: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- inquiry-explore-codebase: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- inquiry-extract-concepts: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- inquiry-research-field: 0.1.0 → 0.2.0 (minor: new references/questions.md, references/research-files.md)
- inquiry-research-question: 0.3.0 → 0.4.0 (minor: new references/research-files.md)
- inventory: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- inventory-map-skills: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- language: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- language-compress-prose: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- language-define-term: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- language-explain-concept: new at 0.4.0
- language-name-concept: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- language-simplify-prose: 0.4.0 → 0.5.0 (minor: wording; minor by Conventional Commit)
- planning: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- planning-chart-map: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- planning-grill-plan: 0.4.0 → 0.5.0 (minor: new references/questions.md)
- planning-record-decision: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- planning-resolve-ticket: 0.1.0 → 0.2.0 (minor: new references/questions.md)
- planning-slice-plan: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- planning-weigh-options: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- thinking: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- thinking-critique-idea: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- thinking-decompose-problem: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- thinking-premortem-plan: 0.3.0 → 0.4.0 (minor: new references/questions.md)
- tracking: new at 0.1.0
- tracking-file-tickets: new at 0.1.0
- tracking-list-tickets: new at 0.1.0
- tracking-move-ticket: new at 0.1.0
- workspace: 0.1.0 → 0.2.0 (major: a required input (argument-hint) changed)
- workspace-clear-files: 0.1.0 → 0.2.0 (major: the deliverable changed)
- workspace-pack-session: 0.1.0 → 0.2.0 (minor: new references/questions.md, references/secrets.md)
- workspace-resume-work: new at 0.1.0
- workspace-save-result: new at 0.1.0

### Standard
- 0.3.0 (unchanged)

### Notes
- `harness eval` extends a case from 3 to 5 runs when its first 3 are mixed, from the same budget cap; a case's score is the mean over all its runs. `--estimate` counts the extra runs at their worst case, and the report names the cases that stepped up.
- Fix: `harness eval` kept no trace at all against the real `claude plugin eval`, which deletes each run's temp folder before it exits. It now passes `--keep-temp`, copies each trace, and then removes the run's temp folder.
- `harness eval` keeps a copy of every case run's trace file in the report folder, as `dist/evals/<timestamp>/<kind>-<model>[-control]/<case>/run-<n>.trace.jsonl` beside `run-<n>.json`, and no longer loses it when the OS clears its temp folder. The report counts a run with no trace file. Each step-up call has its own tool folder, and the report names a mixed case that a partial first call left at 3 runs.
- Every grader of a quality Eval carries `tag: Task` or `tag: Format`, and the Linter checks it (EVAL-004, a warning in this release, an error from 0.8.0; a trigger grader needs no tag). The Eval Runner scores and gives Verdicts and Uplift from Task Graders only; a failed Format Grader gates the skill arm and is reported, and the Control leaves Format Graders out. `harness eval --estimate` lists the graders by tag, the Control's too.
- Standard: a Front Door's description opens with its Skill Domain's Identity Hook and a definition of intent, then one `Use when …` clause within the first 300 characters that names every branch of the Domain (FM-006). New warnings: a Front Door's description over 300 characters (FM-010), or one that opens with a verb of `taxonomy.yaml` (FM-011). No description has angle brackets or markdown (FM-007). Verb first now applies to Internal Skills only (FM-009). All descriptions together may take 6,000 characters, up from 5,000 (SIZE-005).
- Standard: every skill body follows one template of H2 sections: `North star`, `Terms`, `Principles`, `Moves`, `Invariants`, `Definition of done`, `Failure modes` and `Boundaries`, in that order, with the first, fourth, fifth and sixth required. BODY-004 warns on a body that does not, and a Skill Brief is exempt. It stays a warning until every skill is rewritten. Principles are declarative stances, each with its reason; Moves, Invariants and Definition of done are dense imperative, and no body casts the model with "You are…".
- New: `/lucid:expedition` pursues a goal leg by leg. It saves the evidence and the rival answers, and offers candidates for the next question, one of them recommended. It goes on over many legs: each starts from the saved log, a repeated question is dropped, a thread that finds nothing twice is left, and the closing report covers every thread. Its design is not proven: in a blind comparison with a field study, at an equal token budget, it won 1 of 3 topics.
- New: `/lucid:dream` is for a user who has no goal yet. It asks what you care about, offers four goals from modest to wildly ambitious, each with what would have to be true, and saves the one you pick in a Mission, with the rejected ones. It ends with an offer to start an expedition from that goal.
- New: the Mission pane. In an interactive session, a pane beside the chat shows the goal, the current leg, the open questions and the latest evidence, once the session reads a Mission's `mission.md`. `/mission` opens it again. It reads the `.md` files of the Mission's folder, changes none, and sends nothing.
- Saved work moves to Missions: one folder for each goal, `~/.lucid/missions/<goal>/`, for work in any number of repos. Lucid no longer looks in `.lucid/<workflow>/` of a project, and leaves those folders where they are. To go on with such work, move its folder: `mkdir -p ~/.lucid/missions && mv .lucid/<workflow> ~/.lucid/missions/`.
- Claude Code asks before it writes to the new place in its default mode. The README shows how to allow it once.
- Saved findings and decisions are no longer rewritten. A new entry gets its date, and an old one that no longer holds is marked as superseded.
- Clearing a Mission refuses while a checkout in it holds uncommitted or unmerged work, and says what it is and how to finish or discard it.
- When a Mission opens in a git repo, or a repo joins it, Lucid asks once whether the work gets a worktree. It goes inside the Mission and no longer beside the repo, also when `/lucid:building` builds a set of tickets. Other worktrees still go beside their repo.
- A grilling saves every decision after each round, with its date, its reason and the rejected options. One that stops midway goes on without asking them again.
- A grilling, and the building of one change, ask only questions whose answers would change the work. They show the rest as assumptions that you can correct.
- Building a change first runs the tests that reach the files it will change. When a test fails, it decides whether the code, the test or the environment is wrong, and repairs only that.
- Covering code with tests names the kind of each break that proves a test, and says what the breaks cannot prove.
- Research follows the references of its best sources and later work that cites them, and says where it stopped. Before it delivers, it compares each key claim with the passage behind it, and corrects, marks or removes one that the passage does not state. Each pick of a field study names its closest other source and what it adds.
- Refining a skill may end with no change when the feedback is about one odd result. Each fix names the requests that gain from it, every attempt is logged with its score, and `no regression` is reported as "no drop was seen", not as a gain.
- Weighing options shows its rule: ratings from 1 to 5, one criterion at a time, added up with equal weights unless you set others first. A recommendation against the totals names the fact that overrides them.
- Shortening or simplifying a text keeps how strong each claim is, its tense and the group it is about. "May have lowered pain in 100 adults" does not become "lowers pain". A long simplified text gets short subheadings.
- A critique quotes the words that each weak point attacks, and drops a point that would fit any idea. Figures that the idea gives count as evidence for its assumptions. A premortem names similar past cases and how often each cause hit them, with a source or the word "guess", before it ranks the causes.
- An architecture survey looks in the history for files that change together across module folders, above all where neither imports the other. It names each such pair with its commits, and treats it as a place to look, not as proof of bad design.
- Questions come in the question dialog where the platform has one, with the recommended answer first and what follows from each answer. Open questions, such as how you work, stay in plain text.
- The descriptions of 19 Internal Skills are shorter, so that all skills together take less of the agent's context.
- A handoff names the changed files, the last check command word for word with its result, and whether it ran after the last edit. It says what is risky or urgent now and what to do if it happens, and gives the path of the raw log when the reader can open it.
- Research keeps what it read in the Mission: the text of each open source, a full report on each source with the passages behind its claims, and why each source was picked or rejected. It keeps no PDFs and no data sets. Every claim of a field study has its own link, and says how settled it is, how many sources support it and whether the full text was read.

## 0.6.0 - 2026-12-19

### Skills
- ask: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- ask-suggest-skills: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- authoring: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-check-skill: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-draft-skill: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-refine-skill: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-reshape-skills: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-retire-skill: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- authoring-scope-skill: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- building: new at 0.1.0
- building-deliver-tickets: new at 0.1.0
- building-implement-change: new at 0.1.0
- building-inspect-changes: new at 0.1.0
- building-prototype-design: new at 0.1.0
- building-survey-architecture: new at 0.1.0
- inquiry: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- inquiry-diagnose-bug: 0.2.0 → 0.3.0 (minor: new references/domain-docs.md, references/failing-check.md, references/workflow-files.md)
- inquiry-elicit-answers: new at 0.1.0
- inquiry-elicit-concepts: new at 0.1.0
- inquiry-explore-codebase: 0.2.0 → 0.3.0 (minor: new references/domain-docs.md, references/workflow-files.md)
- inquiry-extract-concepts: new at 0.1.0
- inquiry-research-field: new at 0.1.0
- inquiry-research-question: 0.2.0 → 0.3.0 (minor: new references/workflow-files.md)
- inventory: 0.1.0 → 0.2.0 (major: a required input (argument-hint) changed)
- inventory-map-skills: 0.1.0 → 0.2.0 (major: the deliverable changed)
- language: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- language-compress-prose: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- language-define-term: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- language-name-concept: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- language-simplify-prose: 0.3.0 → 0.4.0 (minor: wording; minor by Conventional Commit)
- planning: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- planning-chart-map: 0.2.0 → 0.3.0 (minor: new references/domain-docs.md, references/ticket-files.md, references/workflow-files.md)
- planning-grill-plan: new at 0.4.0
- planning-record-decision: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- planning-resolve-ticket: new at 0.1.0
- planning-slice-plan: 0.2.0 → 0.3.0 (minor: new references/domain-docs.md, references/ticket-files.md, references/workflow-files.md)
- planning-weigh-options: 0.2.0 → 0.3.0 (minor: new references/domain-docs.md)
- thinking: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- thinking-critique-idea: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- thinking-decompose-problem: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- thinking-explain-concept: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- thinking-premortem-plan: 0.2.0 → 0.3.0 (minor: wording; minor by Conventional Commit)
- workspace: new at 0.1.0
- workspace-clear-files: new at 0.1.0
- workspace-pack-session: new at 0.1.0

### Standard
- 0.2.0 → 0.3.0

### Notes
- planning-weigh-options is a Preference Skill: its value is a consistent form (the criteria, the table, one recommendation and the ADR line). On 2026-12-19 it scored 0.93 against 0.70 for the Control on 5 cases, with an Uplift interval from 0.00 to +0.57, and most of the gain came from form.
- Routing was measured on 2026-12-19 for every Front Door except `building`, with one run per case. Typed commands loaded their skill in 87 of 87 cases, and plain requests in 57 of 71. After that run, a new `authoring` description loaded the skill in 9 of 12 runs on the 4 cases that had missed.

## 0.5.0 - 2026-12-18

### Skills
- ask: new at 0.1.0
- ask-suggest-skills: new at 0.1.0
- authoring: 0.1.0 → 0.2.0 (major: the deliverable changed; the invocation mode changed)
- authoring-check-skill: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- authoring-draft-skill: 0.1.1 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- authoring-refine-skill: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- authoring-reshape-skills: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- authoring-retire-skill: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- authoring-scope-skill: 0.2.0 → 0.3.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- inquiry: 0.1.0 → 0.2.0 (major: the deliverable changed; the invocation mode changed)
- inquiry-diagnose-bug: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- inquiry-explore-codebase: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- inquiry-grill-plan: 0.2.0 → 0.3.0 (major: the deliverable changed; the invocation mode changed; a required input (argument-hint) changed)
- inquiry-research-question: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- inventory: new at 0.1.0
- inventory-map-skills: new at 0.1.0
- language: 0.1.0 → 0.2.0 (major: the deliverable changed; the invocation mode changed)
- language-compress-prose: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- language-define-term: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- language-name-concept: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- language-simplify-prose: 0.2.0 → 0.3.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- planning: 0.1.0 → 0.2.0 (major: the deliverable changed; the invocation mode changed)
- planning-chart-map: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- planning-record-decision: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- planning-slice-plan: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- planning-weigh-options: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- thinking: 0.1.0 → 0.2.0 (major: the deliverable changed; the invocation mode changed)
- thinking-critique-idea: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- thinking-decompose-problem: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- thinking-explain-concept: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)
- thinking-premortem-plan: 0.1.0 → 0.2.0 (major: the invocation mode changed; a required input (argument-hint) changed)

### Standard
- 0.1.0 → 0.2.0

### Notes
- The plugin `isakhauge-skills` in the marketplace `isakhauge` is now `lucid` in the marketplace `lucid`. The repo `isakhauge/skills` is now `isakhauge/lucid`.
- The `atlas` plugin is merged into Lucid as the inventory Skill Domain. Start it with `/lucid:inventory`.
- Front Doors now Delegate to Internal Skills. Internal Skills are hidden from the `/` menu, so start the Front Door instead, for example `/lucid:planning`.
- New ask Skill Domain: `/lucid:ask` suggests which Front Doors fit a request.
- To migrate, run `/plugin uninstall isakhauge-skills@isakhauge`, then `/plugin uninstall atlas@isakhauge` if it is installed, then `/plugin marketplace remove isakhauge`. Then run `/plugin marketplace add isakhauge/lucid` and `/plugin install lucid@lucid`.

## 0.4.0 - 2026-12-13

### Skills
- authoring-scope-skill: 0.1.1 → 0.2.0 (minor: minor by Conventional Commit)
- inquiry-grill-plan: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- language-simplify-prose: 0.1.0 → 0.2.0 (minor: wording; minor by Conventional Commit)
- planning: new at 0.1.0
- planning-chart-map: new at 0.1.0
- planning-record-decision: new at 0.1.0
- planning-slice-plan: new at 0.1.0
- planning-weigh-options: new at 0.1.0
- thinking: new at 0.1.0
- thinking-critique-idea: new at 0.1.0
- thinking-decompose-problem: new at 0.1.0
- thinking-explain-concept: new at 0.1.0
- thinking-premortem-plan: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.3.0 - 2026-12-13

### Skills
- inquiry: new at 0.1.0
- inquiry-diagnose-bug: new at 0.1.0
- inquiry-explore-codebase: new at 0.1.0
- inquiry-grill-plan: new at 0.1.0
- inquiry-research-question: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.2.0 - 2026-12-13

### Skills
- authoring-draft-skill: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- authoring-scope-skill: 0.1.0 → 0.1.1 (patch: patch by Conventional Commit)
- language: new at 0.1.0
- language-compress-prose: new at 0.1.0
- language-define-term: new at 0.1.0
- language-name-concept: new at 0.1.0
- language-simplify-prose: new at 0.1.0

### Standard
- 0.1.0 (unchanged)

## 0.1.0 - 2026-12-13

### Skills
- authoring: new at 0.1.0
- authoring-check-skill: new at 0.1.0
- authoring-draft-skill: new at 0.1.0
- authoring-refine-skill: new at 0.1.0
- authoring-reshape-skills: new at 0.1.0
- authoring-retire-skill: new at 0.1.0
- authoring-scope-skill: new at 0.1.0

### Standard
- 0.1.0
