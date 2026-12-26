<div align="center">

<picture>
  <source srcset="docs/assets/hero-light-still.webp" media="(prefers-color-scheme: light) and (prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-still.webp" media="(prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-light.webp" media="(prefers-color-scheme: light)">
  <img src="docs/assets/hero.webp" width="100%" alt="Lucid: Dream beyond the horizon">
</picture>

<h3>🏔️ Ambitious Gear For Any Intellectual Expedition 🔭</h3>

<table><tr><td align="center">Skills for Claude Code that help you think, plan, investigate, build and write.</td></tr></table>

[![CI](https://img.shields.io/github/actions/workflow/status/isakhauge/lucid/harness-test.yml?branch=main&style=flat-square&label=CI)](https://github.com/isakhauge/lucid/actions/workflows/harness-test.yml)
[![Release](https://img.shields.io/github/v/release/isakhauge/lucid?style=flat-square&label=release&color=2f68e6)](https://github.com/isakhauge/lucid/releases/latest)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-2f68e6?style=flat-square)](https://code.claude.com/docs/en/plugins)
[![Bun 1.3.8 or newer](https://img.shields.io/badge/Bun-%E2%89%A5_1.3.8-2f68e6?style=flat-square)](https://bun.sh)
[![MIT license](https://img.shields.io/github/license/isakhauge/lucid?style=flat-square&color=2f68e6)](LICENSE)

</div>

Lucid is a plugin. You type a command and say what you want in your own words, and it hands the work to the skill made for it. This one finds the weak points of an idea, in any folder:

```
/lucid:thinking is it a good idea to move our weekly meeting to Friday?
```

<br>

## Features

<p align="center">
  <picture>
    <source srcset="docs/assets/card-front-doors-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-front-doors-light.svg" width="49%" alt="Front Doors. Just knock. Say what you want. The right skill answers.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-dream-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-dream-light.svg" width="49%" alt="Dream. Aim for the moon. Four goals, from modest to wild. You pick the one to pursue.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-expedition-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-expedition-light.svg" width="49%" alt="Expedition. One stage at a time. Every stage ends with findings. You choose the next question.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-thinking-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-thinking-light.svg" width="49%" alt="Thinking. Find the weak link. See how a plan could fail. Change it before you start.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-inquiry-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-inquiry-light.svg" width="49%" alt="Inquiry. Get the facts. Ask a question. See the answer and its sources.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-building-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-building-light.svg" width="49%" alt="Building. Put it to the test. First a test that fails. Then the code that passes it.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-prototypes-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-prototypes-light.svg" width="49%" alt="Prototypes. Try it first. See two ways side by side. Pick one, and Lucid makes it real.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-worktrees-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-worktrees-light.svg" width="49%" alt="Worktrees. Main stays clean. Lucid works in its own copy. You decide what goes in.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-missions-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-missions-light.svg" width="49%" alt="Missions. Resume anytime. Every goal keeps its own folder. Any session can go on from it.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-domain-layering-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-domain-layering-light.svg" width="49%" alt="Domain Layering. It all stacks up. Every skill stands on what’s below. Never the other way around.">
  </picture>
</p>

## Install

In Claude Code, add the marketplace from GitHub, then install the plugin:

```
/plugin marketplace add isakhauge/lucid
/plugin install lucid@lucid
```

To update later, run these two in your shell. The first only refreshes the list of versions, and the second updates the plugin:

```sh
claude plugin marketplace update lucid
claude plugin update lucid@lucid
```

Then start a new session, or run `/reload-plugins` in an open one. To have Claude Code do this for you, turn on auto-update for `lucid` in the Marketplaces tab of `/plugin`.

**From npm.** Lucid can also come as the npm package `lucid-skills`, for teams that run their own marketplace. `npm install lucid-skills` alone does not add Lucid to Claude Code, because plugins install through a marketplace. Name the package as an [npm source](https://code.claude.com/docs/en/plugins/marketplace-reference.md#npm-plugin-source) in the `plugins` list of your `marketplace.json`:

```json
{ "name": "lucid", "source": { "source": "npm", "package": "lucid-skills" } }
```

With npm 12, Claude Code 2.1.357 cannot install from an npm source: it stops with `EALLOWREMOTE`, because npm 12 refuses downloads by address unless its setting `allow-remote` is `all`. The install from GitHub does not use npm.

**Uninstall.** Run these two in your shell:

```sh
claude plugin uninstall lucid@lucid
claude plugin marketplace remove lucid
```

This removes the skills and keeps your work: `~/.lucid` stays, with your Missions, your handoffs and the worktrees inside the Missions. To delete that too, start before you uninstall: `/lucid:workspace all` clears the Missions with their worktrees, after you confirm, and refuses while one holds work that you would lose. If Lucid is already gone, do not start with the folder, because a worktree in it can hold work that exists nowhere else. In each repo, run `git worktree list`, and then `git worktree remove <path>` for each path in `~/.lucid`. Git refuses while a worktree has uncommitted changes, and it keeps the branch. It deletes ignored files such as `.env` without a warning, so copy those first. When no worktree is left, read what else is in `~/.lucid`, and delete the folder.

## Start here

These need nothing but a question or a half-formed idea:

```
/lucid:thinking is it a good idea to move our weekly meeting to Friday?
/lucid:inquiry which versions of Node.js still get security fixes?
/lucid:language explain DNS to someone who has never heard of it
```

These need something to work on:

| Example | What must exist first |
|---|---|
| `/lucid:thinking what could go wrong with this plan?` | a plan, in the chat or in a file you name |
| `/lucid:planning split this plan into tickets` | a plan with its decisions made |
| `/lucid:building implement the first ticket` | a ticket |
| `/lucid:inquiry why does the build fail?` | a build that fails |
| `/lucid:git commit my changes and open a pull request` | changes in a git repo |
| `/lucid:language make this paragraph easier to read` | a paragraph |

Not sure which one fits? `/lucid:ask` suggests where to start.

A plain request without a slash command can start the right skill too. How often it does is not proven: most of the skill descriptions that decide it have changed since they were last tested on Sonnet. Haiku often answered directly in our last test, so start with a slash command when you use Haiku.

## What you get back

One small plan, from its weak points to its first working piece. The output is real, but shortened. The plan, in `plan.md`:

> Goal: by Friday 8 January, every photo from the trip is in one folder per day.
> 1. Copy the photos from both phones and the camera into one folder, `photos/`.
> 2. Write a script that reads the day from each file name, and copies the photo to a folder for that day.
> 3. Look through the result, then delete the photos from the phones and the camera.

**1. Find what could sink it.** `/lucid:thinking what could go wrong with plan.md?`

> It is Friday 8 January 2027, and the plan failed. The folders in `sorted/` hold 4 of the 6 sample photos, and the originals are already deleted from the phones and the camera.
>
> | Cause of failure | Likelihood | Basis |
> |---|---|---|
> | Photos with the same name overwrite each other | high | evidence: both phones have `IMG_20261204_153012.jpg`, and a trial copy of the 6 samples into one folder left 5 |
> | The camera's photos have no day in their name | high | evidence: `DSC_0412.JPG` and `DSC_0413.JPG`, 2 of the 6 samples |
> | A photo lands on the wrong day, because a clock was in another time zone | medium | guess |

It listed six causes, and a cheap way to prevent each of the top three. It does not change the plan. That was up to us: photos with no day in their name now get a folder of their own, and no photo is written over.

**2. Split it into tickets.** `/lucid:planning split plan.md into tickets`

> - 01: Photos with a day in their name land in that day's folder
> - 02: Photos with no day in their name land in `no-day` (after 01)
> - 03: Two photos that share a name are both kept, and the counts prove it (after 01 and 02)

Each ticket is a file that also says when it is done and how to check it.

**3. Build the first one.** `/lucid:building implement ticket 01`

It writes a test, sees it fail, then writes the code that makes it pass. The first test, before there was any code:

```
(fail) a photo with a day in its name lands in that day's folder
 0 pass
 1 fail
```

Both tests of the ticket, at the end:

```
 2 pass
 0 fail
```

A run on the 6 samples then put 3 photos in the folder of their day, and left the originals as they were. The two camera photos wait for ticket 02, and the photo that shares its name with another waits for ticket 03.

## The fourteen commands

Each command is an entry point. You say what you want, and it picks the right helper among Lucid's skills. You never have to know the helpers' names. We call these commands Front Doors.

**Not sure where to start**

| Command | What you get |
|---|---|
| `/lucid:ask` | the commands that fit your request, and why |

**Think and decide**

| Command | What you get |
|---|---|
| `/lucid:thinking` | the weak points of an idea, the likely ways a plan fails, or a problem broken into its basic parts |
| `/lucid:planning` | a plan settled by questions, a comparison of options with one recommendation, a map of the open decisions, tickets, or a record of a decision |
| `/lucid:dream` | one goal worth pursuing, for when you have none yet |

**Find out**

| Command | What you get |
|---|---|
| `/lucid:inquiry` | an answer with its sources, how some code works, the cause of a bug, or a questionnaire |
| `/lucid:expedition` | findings toward a goal, over several rounds, where you choose each next question |

**Build**

| Command | What you get |
|---|---|
| `/lucid:building` | working code with its tests, a mockup or a prototype to try, a review of a diff, or a list of weak spots in the architecture |
| `/lucid:git` | commits, branches, worktrees, merges and pull requests, or an answer from the history |
| `/lucid:tracking` | tickets and issues filed, claimed or closed, and a list of the ones that are ready |

**Write**

| Command | What you get |
|---|---|
| `/lucid:language` | a shorter or simpler text with every fact kept, a term defined, a concept explained, or a name for something |

**Stop and go on later**

| Command | What you get |
|---|---|
| `/lucid:workspace` | saved work on a goal, picked up where it stopped, or cleared, and the gallery of its mockups |
| `/lucid:handoff` | this session's work in one file, picked up in another session, or deleted |

**Lucid itself**

| Command | What you get |
|---|---|
| `/lucid:inventory` | a page in your browser that shows every skill of Lucid and how they connect |
| `/lucid:authoring` | a skill of Lucid scoped, written, checked, improved or retired, one step per request |

Some requests need more than the plugin:

- `/lucid:inventory` runs a Bun script, so it needs [Bun](https://bun.sh) 1.3.8 or newer.
- `/lucid:workspace show the artifacts` needs Bun too. Without it, you get the mockups one by one, and nothing blocks their internet requests.
- A prototype that runs your project's code needs Bun, and [`srt`](https://github.com/anthropics/sandbox-runtime) 0.0.84 to run behind a wall. `srt` is an optional beta for macOS and Linux. Without it, Lucid asks before it starts one, because the prototype can then do anything that you can do.
- `/lucid:authoring` changes skills only inside a checkout of this repo, with Bun installed and the project MCP server `lucid-harness` approved. Anywhere else, tell it what a skill of Lucid did wrong and what you wanted: after your yes, it keeps a short note in `~/.lucid/mistakes.md`, on your computer only.

## Try a design before you build it

```
/lucid:building show me a mockup of the orders page with late orders marked
```

You get one page that opens with a double click. It copies the look of your project and shows made-up data, so small details can differ from your real components. Your code and your checkout stay as they are.

The page opens in the gallery, a local page with every version you asked for. There you can see two versions side by side, and what to type next:

| You want | You say |
|---|---|
| a second version beside the first | "show me another way" |
| to choose one | "B, because the late orders are at the top" |
| to set one aside | `/lucid:workspace toss version A` |
| to get it back | `/lucid:workspace bring version A back` |
| the gallery again, in any session | `/lucid:workspace show the artifacts` |
| the real thing | `/lucid:building use version B in my project` |

Only the last one touches your project's code. Lucid builds the page new, with your own components, data and tests, in a worktree. It shows what changed, and asks before it merges.

In the gallery, your browser blocks the internet requests of a mockup. A page made to get around that could still reach the internet.

When only your project's own code can answer the question, ask for that:

```
/lucid:building try this with real code: does the orders page still work when its rows come from orders.json?
```

You get a version in a worktree, and Lucid says what it can reach when it runs. With the optional program `srt` installed, it runs behind a wall: it can change only its own folder and has no internet, but it can read most of your files, and on macOS a server can use the other servers on your computer, and other computers in your network may be able to reach it. Without that wall, nothing starts until you say yes.

To compare two ways, ask for both: "try both with real code". Each version gets its own folder and branch, and both can run at once. The gallery links the ones that run, and says how to start the others:

| You want | You say |
|---|---|
| to start or stop one | `/lucid:building start version A`, `/lucid:building stop version A` |
| a third one | toss one of the two first |
| the real thing | `/lucid:building use version B in my project` |

The last one builds the chosen version new, with tests. The prototype's branch is never merged. Lucid names each part that it took over, and asks before it merges.

## Find a goal, then pursue it

```
/lucid:dream
/lucid:expedition can a small web service turn off TLS 1.0 without cutting off users?
```

`/lucid:dream` is for when you have no goal yet. It asks what you care about and offers four goals, from modest to wildly ambitious, each with what would have to be true for it. It saves the one you pick in a Mission, with the ones you rejected.

`/lucid:expedition` pursues a goal stage by stage. A stage names rival answers before it looks, has `/lucid:inquiry` research the question, and saves the evidence. It then offers candidates for the next question and recommends one. You pick each time, so an expedition does not run unattended.

Both are new, and the design of the expedition is not proven. In a blind comparison at an equal token budget, it won only one of three topics against a field study by `/lucid:inquiry`.

## Pick up where you left off

To go on with a goal, in any later session, name it in your own words:

```
/lucid:workspace resume sorting the Lisbon photos
```

To pass on the session itself, run `/lucid:handoff`. In a session that has done work, it saves that work in one file. In a new session, it offers the saved files to go on from.

| Use | When |
|---|---|
| `/lucid:workspace` | the work was saved along the way, as the tickets above were, and you go on with the goal on this computer |
| `/lucid:handoff` | the work is only in this session, or it goes to another tool, computer or person |

### Where the work is saved

Skills whose result feeds a later step save it in a Mission, the folder `~/.lucid/missions/<goal>/`: plan summaries, research, concept lists, decision maps, tickets, mockups and reviews. A Mission can span several repos, and its `mission.md` names each one with its path and branch. When Lucid edits files in a git repo, such as code, tests, an ADR or your Glossary, it leaves your checkout alone and works in a worktree inside the Mission, on a branch of its own. It commits there, then asks whether to merge the branch, open a pull request or leave it. To look at the work, open the worktree's folder. If you use Claude Code's sandbox, it can refuse to make the worktree. Lucid then asks to run that one command outside it. If you want the edits in your own checkout, say so in the request or in your `CLAUDE.md`. What was found, decided or tried stays on record, so a later session can go on from the files alone, from any folder. Each ticket has its own file. A session claims it before it starts, and saves its progress there after each proven step, so several worktrees can share the work, and a new session can go on with a half-built ticket. Lucid points out a claim that has been quiet for 12 hours, and takes it over only when you say so.

In its default mode, Claude Code asks before it writes outside your project. To allow it for Missions, add this to `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["Read(~/.lucid/missions/**)", "Edit(~/.lucid/missions/**)"] } }
```

To keep Missions somewhere else, name the place in your `CLAUDE.md`, such as "The home of Missions is `~/work/missions/`", and change the paths above to match.

When `/lucid:planning` splits a plan into tickets, it also decides where to build each one: in one worktree that the tickets share, or in its own when tickets can run side by side. It creates no worktree itself. `/lucid:building` has `/lucid:git` create them inside the Mission, when you ask it to build the whole set, and it asks you first.

When a decision or a term should outlive the plan, `/lucid:planning` offers to record it as an ADR or in your Glossary.

`/lucid:workspace` with nothing after it shows what you were working on. If several Missions are open, it lists them, those of the current repo first, and asks which one to go on with. The next step comes from the state of the tickets, not from a note that may be old.

It also looks whether the branches of your open Missions are merged, such as by a pull request on GitHub. If they are, it offers to close the Mission and remove its worktree, and does nothing without your yes. For a squash or a rebase merge it asks GitHub through [`gh`](https://cli.github.com), and the last commit of your branch must be in the merged pull request. A commit that you made later keeps the worktree. Without `gh` or a connection, Lucid says that it could not check, and keeps everything. This check needs Bun.

If you give up a goal, say so: `/lucid:workspace drop the Mission offline-sync, because we buy a tool instead`. Lucid notes the reason and no longer offers that Mission. Its files stay until you clear it, and you can have it opened again.

Asked to clear, `/lucid:workspace` lists the saved Missions and deletes the ones you choose, after you confirm. It refuses while a checkout inside one holds uncommitted or unmerged work. In a Mission that you dropped, commits do not stop it, because their branch stays in your repo.

### The Mission pane

In Claude Code 2.1.287 or later, an interactive session shows a pane beside the chat once it reads a Mission's `mission.md`: the goal, what comes next (a step, a ticket or the current stage of an expedition), the open questions, and the latest log entry or evidence. It moves to another Mission when the work does, and not when Claude only looks at that Mission's `mission.md`. This is the one part of Lucid that is code and not text. It runs on your computer with your permissions. It checks which Mission a tool call works in, and reads only the `.md` files of that Mission's folder and of its `tickets/` and `decisions/`, every two seconds. It changes none of them, and sends nothing. Type `/mission` to open it again or in a narrow terminal. Where a pane is not available, such as `claude -p`, or where your organization turns mods off, Lucid works as before.

## See the whole map

`/lucid:inventory` opens a local page that shows every skill, and how the skills link. It takes no arguments.

<picture>
  <source srcset="docs/assets/map-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/map-light.webp" alt="The skill map: a card for each Skill Domain, with its commands, in rows by Layer, and the links between them">
</picture>

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) follows one small change from setup to pull request.

Each Front Door belongs to one Skill Domain and Delegates to that domain's Internal Skills, or to Front Doors of lower Layers. A Skill Domain can have more than one: `/lucid:workspace` and `/lucid:handoff` share one. [ADR 0007](docs/adr/0007-front-doors-delegate-to-internal-skills.md), [ADR 0008](docs/adr/0008-domain-layering.md) and [ADR 0020](docs/adr/0020-a-skill-domain-can-have-several-front-doors.md) give the reasons, and [`layers.yaml`](layers.yaml) lists the Layers. The [Glossary](GLOSSARY.md) defines the terms, and [the spec](docs/spec.md) describes the whole, with [the layout of this repo](docs/spec.md#2-repository-layout).

## License

[MIT](LICENSE). The fonts bundled in `plugins/lucid/skills/inventory-map-skills/assets/fonts/` are under the SIL Open Font License 1.1 (see `OFL.txt` there).
