<div align="center">

<picture>
  <source srcset="docs/assets/hero-light-still.webp" media="(prefers-color-scheme: light) and (prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-still.webp" media="(prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-light.webp" media="(prefers-color-scheme: light)">
  <img src="docs/assets/hero.webp" width="100%" alt="Lucid, beta: Dream beyond the horizon">
</picture>

<h3>🏔️ Ambitious Gear For Any Intellectual Expedition 🔭</h3>

[![Status: beta](https://img.shields.io/badge/status-beta-2f68e6?style=plastic)](https://github.com/isakhauge/lucid/issues)
[![npm version](https://img.shields.io/npm/v/lucid-skills?style=plastic&label=npm)](https://www.npmjs.com/package/lucid-skills)
[![Downloads per week on npm](https://img.shields.io/npm/dw/lucid-skills?style=plastic&label=downloads)](https://www.npmjs.com/package/lucid-skills)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757?style=plastic&logo=claude&logoColor=white)](https://code.claude.com/docs/en/plugins)
[![CI](https://img.shields.io/github/actions/workflow/status/isakhauge/lucid/harness-test.yml?branch=main&style=plastic&label=CI)](https://github.com/isakhauge/lucid/actions/workflows/harness-test.yml)
[![Bun 1.3.8 or newer](https://img.shields.io/badge/Bun-%E2%89%A5_1.3.8-2f68e6?style=plastic)](https://bun.sh)
[![MIT license](https://img.shields.io/github/license/isakhauge/lucid?style=plastic&color=2f68e6)](LICENSE)

</div>

> **Lucid is in beta.** You can use it today, but the way it works may change between versions, including commands and their names. The new workflow (dream, explore, plan, build) is not proven yet. If something gets in your way, please [open an issue](https://github.com/isakhauge/lucid/issues).

**Skills for Claude Code that help you think, plan, investigate, build and write.**

Lucid is for people who use Claude Code for more than quick edits: to think an idea through, plan it, look something up, build it or write about it. To plain Claude, it adds fixed ways of working: the risks of a plan are marked as evidence or guess, a change in code starts with a failing test wherever a test can show it, and longer work is saved so that a later session can go on.

It is a plugin. You type a command and say what you want in your own words, and it hands the work to the skill made for it. This one finds the weak points of an idea, in any folder:

```
/lucid:thinking is it a good idea to move our weekly meeting to Friday?
```

<br>

## Features

<p align="center">
  <picture>
    <source srcset="docs/assets/card-front-doors-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-front-doors-light.svg" width="360" alt="Front Doors. Just knock. Say what you want. The right skill answers.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-dream-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-dream-light.svg" width="360" alt="Dream. Aim for the moon. Four goals, from modest to wild. You pick the one to pursue.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-exploring-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-exploring-light.svg" width="360" alt="Exploring. Find out first. A few questions at a time. At most three rounds. Then you can plan.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-thinking-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-thinking-light.svg" width="360" alt="Thinking. Find the weak link. See how a plan could fail. Change it before you start.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-planning-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-planning-light.svg" width="360" alt="Planning. Settle it first. Answer a few questions. Get a plan you can build.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-inquiry-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-inquiry-light.svg" width="360" alt="Inquiry. Get the facts. Ask a question. See the answer and its sources.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-building-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-building-light.svg" width="360" alt="Building. Put it to the test. First a test that fails. Then the code that passes it.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-prototypes-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-prototypes-light.svg" width="360" alt="Prototypes. Try it first. See two ways side by side. Pick one, and Lucid makes it real.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-language-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-language-light.svg" width="360" alt="Language. Say it plainly. Shorter or simpler. Every fact stays.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-worktrees-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-worktrees-light.svg" width="360" alt="Worktrees. Main stays clean. Lucid works in its own copy. You decide what goes in.">
  </picture>
  <picture>
    <source srcset="docs/assets/card-missions-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/card-missions-light.svg" width="360" alt="Missions. Resume anytime. Every goal keeps its own folder. Any session can go on from it.">
  </picture>
</p>

## Install

In Claude Code, add the marketplace from GitHub, then install the plugin:

```
/plugin marketplace add isakhauge/lucid
/plugin install lucid@lucid
```

The [guide](docs/guide.md) says how to [update](docs/guide.md#update), how to [uninstall](docs/guide.md#uninstall) without losing work, and how to install [from npm](docs/guide.md#install-from-npm).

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

For a small change that you can spell out, such as a new name for a function, just ask Claude: Lucid stays out of it unless you type a command.

Not sure which one fits? `/lucid:ask` suggests where to start.

Some commands save their work in `~/.lucid`, outside your project, so Claude Code may ask you to allow that. You can [allow most of it once for all](docs/guide.md#let-claude-code-write-to-missions).

A plain request without a slash command can start the right skill too. How often it does is not proven: most of the skill descriptions that decide it have changed since they were last tested on Sonnet. Haiku often answered directly in our last test, so start with a slash command when you use Haiku.

## What you get back

One small plan, from its weak points to its first working piece. The output is real, but shortened, and it comes from a version before the new workflow. The plan, in `plan.md`:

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
| `/lucid:dream` | one goal, and how you will know that it is reached, also for a goal that you already have |

**Find out**

| Command | What you get |
|---|---|
| `/lucid:inquiry` | an answer with its sources, how some code works, the cause of a bug, or a questionnaire |
| `/lucid:exploring` | what is true and what is possible for a goal, in at most three rounds of questions |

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
| `/lucid:workspace` | saved work on a goal, picked up where it stopped, given up or deleted, and the gallery of its mockups |
| `/lucid:handoff` | this session's work in one file, picked up in another session, or deleted |

**Lucid itself**

| Command | What you get |
|---|---|
| `/lucid:inventory` | a page in your browser that shows every skill of Lucid and how they connect |
| `/lucid:authoring` | a skill of Lucid scoped, written, checked, improved or retired, one step per request |

**Thinking or planning?** Thinking shows you what is weak, and settles nothing. Planning settles something: a decision, a plan or its tickets.

**Inquiry or exploring?** Inquiry answers one question and stops. Exploring starts from a goal: it looks for the facts that the goal still needs, in at most three rounds of questions, and shows the possible ways without choosing one.

A few requests need [Bun](https://bun.sh) or another program. The guide [lists them](docs/guide.md#what-some-requests-need).

## Try a design before you build it

```
/lucid:building show me a mockup of the orders page with late orders marked
```

You get one page that opens with a double click. It copies the look of your project and shows made-up data, so small details can differ from your real components. Your code and your checkout stay as they are.

The page opens in the gallery, a local page with every version you asked for. There you can see two versions side by side, and what to type next:

<p>
<picture>
  <source srcset="docs/assets/gallery-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/gallery-light.webp" alt="Two versions of an orders page, side by side in the gallery: A puts a label on each late order, B puts the late orders at the top">
</picture>
</p>


| You want | You say |
|---|---|
| a second version beside the first | "show me another way" |
| to choose one | "B, because the late orders are at the top" |
| to set one aside | `/lucid:workspace set version A aside` |
| to get it back | `/lucid:workspace bring version A back` |
| the gallery again, in any session | `/lucid:workspace show the artifacts` |
| the real thing | `/lucid:building use version B in my project` |

Only the last one touches your project's code. Lucid builds the page new, with your own components, data and tests, in a worktree. It shows what changed, and asks before it merges.

In the gallery, your browser blocks the internet requests of a mockup. A page made to get around that could still reach the internet.

When only your project's own code can answer the question, ask for that:

```
/lucid:building try this with real code: does the orders page still work when its rows come from orders.json?
```

You get a version in a worktree, and Lucid says what it can reach when it runs. Unless you have the optional program `srt`, which puts a wall around it, nothing starts until you say yes, because it can then do anything that you can do. [Prototypes with real code](docs/guide.md#prototypes-with-real-code) in the guide says what the wall holds back and what it does not, and how to compare two versions.

## From a goal to finished work

```
/lucid:dream
/lucid:exploring turn off TLS 1.0 in our web service without cutting off users
```

`/lucid:dream` settles what you want. If you have no goal yet, it asks what you care about and offers four, from modest to wildly ambitious, each with what would have to be true for it. You pick one, and agree on its finish line: three to five checks that say when the goal is reached. If you bring a goal, it settles only the finish line.

`/lucid:exploring` finds out what is true and what is possible for that goal, in at most three rounds. Lucid chooses the questions, and helper agents answer several at the same time. Its reply at the end lists the questions, with why it chose each, the facts with their sources, and the possible ways. It chooses none of the ways, and is told to change nothing in your project. If the goal has no finish line yet, you settle that first.

Then `/lucid:planning` settles the choices that are left, and `/lucid:building` does the work. Skip a step that has nothing to do: a small, clear job goes straight to `/lucid:building`. The guide [describes all four](docs/guide.md#from-an-idea-to-finished-work).

This workflow is new and not proven: no comparison shows yet that it is better than the one before. It took the place of `/lucid:expedition`, which is gone. There, you picked each next question yourself.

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

**Lucid works beside your checkout.** Its skills tell Claude to leave your own files alone. They are instructions and not a lock, so look at what changed before you merge. When Lucid edits files in a git repo, it works in a separate copy (a worktree) on a branch of its own. It commits there, then asks whether to merge the branch, open a pull request or leave it. Your own checkout changes only when you ask for that or agree to it, such as with a commit, a merge, or log lines that help to find a bug. Two cases differ: if you start Claude Code in a worktree that you made, Lucid edits right there, and in a folder without git it asks first.

**Your work is saved in files.** Plans, research, tickets and mockups go into a Mission, the folder for one goal: `~/.lucid/missions/<goal>/`. The goal can be big or small, such as a bug to fix, an idea to test or a skill to write. Start with its `mission.md`: the rest is sorted into folders such as `research/` and `planning/`. A later session can go on from the files alone, from any folder. A short result, such as the cause of a bug, stays in the reply, and you can say "save this" to keep it.

**You can see where you are.** In Claude Code 2.1.287 or later, a pane beside the chat shows the goal of the Mission and what comes next. `/lucid:workspace` with nothing after it shows what you were working on.

The guide has the rest: [how Missions work](docs/guide.md#missions), [how to let Claude Code edit files there without asking](docs/guide.md#let-claude-code-write-to-missions), how to [close, give up or delete one](docs/guide.md#close-give-up-or-delete-a-mission), and [what the pane reads](docs/guide.md#the-mission-pane).

## See the whole map

`/lucid:inventory` opens a local page that shows every skill, and how the skills link. It takes no arguments, and needs [Bun](https://bun.sh) 1.3.8 or newer.

<picture>
  <source srcset="docs/assets/map-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/map-light.webp" alt="The skill map: a card for each Skill Domain, with its commands, in rows by Layer, and the links between them">
</picture>

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) follows one small change from setup to pull request.

Each Front Door belongs to one Skill Domain and Delegates to that domain's Internal Skills, or to Front Doors of lower Layers. A Skill Domain can have more than one: `/lucid:workspace` and `/lucid:handoff` share one. [ADR 0007](docs/adr/0007-front-doors-delegate-to-internal-skills.md), [ADR 0008](docs/adr/0008-domain-layering.md) and [ADR 0020](docs/adr/0020-a-skill-domain-can-have-several-front-doors.md) give the reasons, and [`layers.yaml`](layers.yaml) lists the Layers. The [Glossary](GLOSSARY.md) defines the terms, and [the spec](docs/spec.md) describes the whole, with [the layout of this repo](docs/spec.md#2-repository-layout).

## Inspired by

The ideas below inspired Lucid. No text of an outside skill is copied: the words of Lucid's skills are its own.

- **[Matt Pocock's skills](https://github.com/mattpocock/skills)**: the idea of grilling a person on a plan. Eight more parts of Lucid have a counterpart there: building test-first, building a set of tickets, prototypes, code review, the search for weak architecture, working through decision tickets, questionnaires and handoffs. [`taxonomy.yaml`](taxonomy.yaml) links each of the eight.
- **[Refactoring](https://martinfowler.com/books/refactoring.html)**, the book by Martin Fowler: the names of the code smells that a code review looks for.
- **[ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/)**: the writing rules that `/lucid:language` follows to make English plain. Lucid does not use its dictionary, so the result is not STE-compliant.
- **[Useful Memories Become Faulty When Continuously Updated by LLMs](https://arxiv.org/abs/2605.12978)**, by Dylan Zhang et al.: support for keeping the records of a Mission as they are, and adding to them instead of rewriting them ([ADR 0012](docs/adr/0012-missions-hold-all-saved-work.md)).
- **[Language Model Goal Selection Differs from Humans' in a Self-Directed Learning Task](https://arxiv.org/abs/2603.03295)**, by Gaia Molinaro et al.: a reason why the first version of exploring let the user pick each next question ([ADR 0013](docs/adr/0013-expedition-and-dream-are-two-skill-domains.md)). Lucid now picks those questions itself, but only the user picks the goal ([ADR 0029](docs/adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)).

## License

[MIT](LICENSE). The fonts bundled in `plugins/lucid/skills/inventory-map-skills/assets/fonts/` are under the SIL Open Font License 1.1 (see `OFL.txt` there).
