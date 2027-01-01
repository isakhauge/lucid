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
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-open_format-2f68e6?style=plastic)](https://agentskills.io)
[![CI](https://img.shields.io/github/actions/workflow/status/isakhauge/lucid/test.yml?branch=main&style=plastic&label=CI)](https://github.com/isakhauge/lucid/actions/workflows/test.yml)
[![Bun 1.3.8 or newer](https://img.shields.io/badge/Bun-%E2%89%A5_1.3.8-2f68e6?style=plastic)](https://bun.sh)
[![MIT license](https://img.shields.io/github/license/isakhauge/lucid?style=plastic&color=2f68e6)](LICENSE)

</div>

> **Lucid is in beta.** You can use it today, but the way it works may change between versions, including skills and their names. The new workflow (dream, explore, plan, build) is not proven yet. If something gets in your way, please [open an issue](https://github.com/isakhauge/lucid/issues).

**Skills for AI agents that help you think, plan, investigate, build and write.**

Lucid is for people who use an AI agent for more than quick edits: to think an idea through, plan it, look something up, build it or write about it. It is written for any agent that reads [Agent Skills](https://agentskills.io) and is tied to no model, but so far it has been tested only with Claude models, and in its older form. It adds fixed ways of working: the risks of a plan are marked as evidence or guess, a change in code starts with a failing test wherever a test can show it, and longer work is saved so that a later session can go on.

It is a set of fourteen skills, in plain text. You say what you want in your own words, and the agent is meant to hand the work to the skill made for it. You can also name the skill. This one finds the weak points of an idea, in any folder:

```
Use the thinking skill: is it a good idea to move our weekly meeting to Friday?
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
    <img src="docs/assets/card-planning-light.svg" width="360" alt="Planning. Settle it first. Answer what matters to you. Get a plan you can build.">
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

Copy the fourteen folders in [`plugins/lucid/skills/`](plugins/lucid/skills/) to the folder that your agent reads skills from. Its documentation names that folder.

```sh
git clone https://github.com/isakhauge/lucid.git
cp -R lucid/plugins/lucid/skills/* <your agent's skills folder>/
```

Copy them all, keep them side by side, and do not rename them: they hand work to each other by folder name. Some names are common, such as `git`, `ask` and `planning`. If you have a skill with the same name already, the copy would mix the two, so move or rename yours first.

Some agents can install Lucid as a plugin instead, which also makes it easier to update. The [guide](docs/guide.md#install) says how, and how to [update](docs/guide.md#update) and [uninstall](docs/guide.md#uninstall) without losing work.

## Start here

These need nothing but a question or a half-formed idea:

```
Use the thinking skill: is it a good idea to move our weekly meeting to Friday?
Use the inquiry skill: which versions of Node.js still get security fixes?
Use the language skill: explain DNS to someone who has never heard of it
```

These need something to work on:

| Example | What must exist first |
|---|---|
| "Use the thinking skill: what could go wrong with this plan?" | a plan, in the chat or in a file you name |
| "Use the planning skill: split this plan into tickets" | a plan with its decisions made |
| "Use the building skill: implement the first ticket" | a ticket |
| "Use the inquiry skill: why does the build fail?" | a build that fails |
| "Use the git skill: commit my changes and open a pull request" | changes in a git repo |
| "Use the language skill: make this paragraph easier to read" | a paragraph |

For a small change that you can spell out, such as a new name for a function, just ask your agent: Lucid is made to stay out of it unless you name a skill.

Not sure which one fits? The `ask` skill suggests where to start.

Some skills save their work in `~/.lucid`, outside your project, so your agent may ask you to allow that. The guide says [what to allow](docs/guide.md#let-the-agent-write-to-missions).

A plain request can start the right skill too. How often it does depends on your agent and its model, and is not measured. If no skill starts, name one.

## The fourteen skills

Each skill is an entry point. You say what you want, and it follows the right instructions. Most skills keep those in helpers, one text file for each job, and you never have to know their names. We call these skills Front Doors.

**Not sure where to start**

| Skill | What you get |
|---|---|
| `ask` | the skills that fit your request, and why |

**Think and decide**

| Skill | What you get |
|---|---|
| `thinking` | the weak points of an idea, the likely ways a plan fails, or a problem broken into its basic parts |
| `planning` | a plan settled by questions, a comparison of options with one recommendation, a map of the open decisions, tickets, or a record of a decision |
| `dream` | one goal, and how you will know that it is reached, also for a goal that you already have |

**Find out**

| Skill | What you get |
|---|---|
| `inquiry` | an answer with its sources, how some code works, the cause of a bug, or a questionnaire |
| `exploring` | what is true and what is possible for a goal, in at most three rounds of questions |

**Build**

| Skill | What you get |
|---|---|
| `building` | working code with its tests, a mockup or a prototype to try, a review of a diff, or a list of weak spots in the architecture |
| `git` | commits, branches, worktrees, merges and pull requests, or an answer from the history |
| `tracking` | tickets and issues filed, claimed or closed, and a list of the ones that are ready |

**Write**

| Skill | What you get |
|---|---|
| `language` | a shorter or simpler text with every fact kept, a term defined, a concept explained, or a name for something |

**Stop and go on later**

| Skill | What you get |
|---|---|
| `workspace` | saved work on a goal, picked up where it stopped, given up or deleted, and the gallery of its mockups |
| `handoff` | this session's work in one file, picked up in another session, or deleted |

**Lucid itself**

| Skill | What you get |
|---|---|
| `inventory` | a page in your browser that shows every skill of Lucid and how they connect |
| `authoring` | a skill of Lucid scoped, written, checked, improved or retired, one step per request |

**Thinking or planning?** Thinking shows you what is weak, and settles nothing. Planning settles something: a decision, a plan or its tickets.

**Inquiry or exploring?** Inquiry answers one question and stops. Exploring starts from a goal: it looks for the facts that the goal still needs, in at most three rounds of questions, and shows the possible ways without choosing one.

A few requests need [Bun](https://bun.sh) or another program. The guide [lists them](docs/guide.md#what-some-requests-need).

## Try a design before you build it

```
Use the building skill: show me a mockup of the orders page with late orders marked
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
| to set one aside | "Use the workspace skill: set version A aside" |
| to get it back | "Use the workspace skill: bring version A back" |
| the gallery again, in any session | "Use the workspace skill: show the artifacts" |
| the real thing | "Use the building skill: use version B in my project" |

Only the last one touches your project's code. Lucid builds the page new, with your own components, data and tests, in a worktree. It shows what changed, and asks before it merges.

In the gallery, your browser blocks the internet requests of a mockup. A page made to get around that could still reach the internet.

When only your project's own code can answer the question, ask for that:

```
Use the building skill: try this with real code: does the orders page still work when its rows come from orders.json?
```

You get a version in a worktree, and Lucid says what it can reach when it runs. Unless you have the optional program `srt`, which puts a wall around it, nothing starts until you say yes, because it can then do anything that you can do. [Prototypes with real code](docs/guide.md#prototypes-with-real-code) in the guide says what the wall holds back and what it does not, and how to compare two versions.

## From a goal to finished work

```
Use the dream skill.
Use the exploring skill: turn off TLS 1.0 in our web service without cutting off users
```

`dream` settles what you want. If you have no goal yet, it asks what you care about and offers four, from modest to wildly ambitious, each with what would have to be true for it. You pick one, and agree on its finish line: three to five checks that say when the goal is reached. If you bring a goal, it settles only the finish line.

`exploring` finds out what is true and what is possible for that goal, in at most three rounds. Lucid chooses the questions, and helper agents answer several at the same time. Its reply at the end lists the questions, with why it chose each, the facts with their sources, and the possible ways. It chooses none of the ways, and is told to change nothing in your project. If the goal has no finish line yet, you settle that first.

Then `planning` settles the choices that are left, and `building` does the work. Skip a step that has nothing to do: a small, clear job goes straight to `building`. The guide [describes all four](docs/guide.md#from-an-idea-to-finished-work).

This workflow is new and not proven: no comparison shows yet that it is better than the one before. It took the place of the older expeditions. There, you picked each next question yourself.

## Pick up where you left off

To go on with a goal, in any later session, name it in your own words:

```
Use the workspace skill: resume sorting the Lisbon photos
```

To pass on the session itself, use the `handoff` skill. In a session that has done work, it saves that work in one file. In a new session, it offers the saved files to go on from.

| Use | When |
|---|---|
| `workspace` | the work was saved along the way, such as tickets, and you go on with the goal on this computer |
| `handoff` | the work is only in this session, or it goes to another tool, computer or person |

### Where the work is saved

**Lucid works beside your checkout.** Its skills tell the agent to leave your own files alone. They are instructions and not a lock, so look at what changed before you merge. When Lucid edits files in a git repo, it works in a separate copy (a worktree) on a branch of its own. It commits there, then asks whether to merge the branch, open a pull request or leave it. Your own checkout changes only when you ask for that or agree to it, such as with a commit, a merge, or log lines that help to find a bug. Two cases differ: if you start your agent in a worktree that you made, Lucid edits right there, and in a folder without git it asks first.

**Your work is saved in files.** Plans, research, tickets and mockups go into a Mission, the folder for one goal: `~/.lucid/missions/<goal>/`. The goal can be big or small, such as a bug to fix, an idea to test or a skill to write. Start with its `mission.md`: the rest is sorted into folders such as `research/` and `planning/`. A later session can go on from the files alone, from any folder. A short result, such as the cause of a bug, stays in the reply, and you can say "save this" to keep it.

**You can see where you are.** When the work is part of a Mission, a reply opens with one line that says how far it is and what waits for you. Say "continue" to see what you were working on.

The guide has the rest: [how Missions work](docs/guide.md#missions), [how to let the agent write there](docs/guide.md#let-the-agent-write-to-missions), and how to [close, give up or delete one](docs/guide.md#close-give-up-or-delete-a-mission).

## See the whole map

The `inventory` skill opens a local page that shows every skill, and how the skills link. It needs [Bun](https://bun.sh) 1.3.8 or newer.

<picture>
  <source srcset="docs/assets/map-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/map-light.webp" alt="The skill map: a card for each Skill Domain, with its Front Doors, in rows by Layer, and the links between them">
</picture>

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) follows one small change from setup to pull request.

Each Front Door belongs to one Skill Domain and Delegates to that domain's Internal Skills, which this page calls helpers, or to Front Doors of lower Layers. A Skill Domain can have more than one: `workspace` and `handoff` share one. [ADR 0007](docs/adr/0007-front-doors-delegate-to-internal-skills.md), [ADR 0008](docs/adr/0008-domain-layering.md) and [ADR 0020](docs/adr/0020-a-skill-domain-can-have-several-front-doors.md) give the reasons, [ADR 0031](docs/adr/0031-lucid-is-neutral-and-has-no-harness.md) says why Lucid is tied to no agent or model, and [`layers.yaml`](plugins/lucid/skills/inventory/assets/layers.yaml) lists the Layers. The [Glossary](GLOSSARY.md) defines the terms, and [the spec](docs/spec.md) describes the whole, with [the layout of this repo](docs/spec.md#2-repository-layout).

## Inspired by

The ideas below inspired Lucid. No text of an outside skill is copied: the words of Lucid's skills are its own.

- **[Matt Pocock's skills](https://github.com/mattpocock/skills)**: the idea of grilling a person on a plan. Eight more parts of Lucid have a counterpart there: [building test-first](https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd), [building a set of tickets](https://github.com/mattpocock/skills/tree/main/skills/engineering/implement-spec), [prototypes](https://github.com/mattpocock/skills/tree/main/skills/engineering/prototype), [code review](https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review), [the search for weak architecture](https://github.com/mattpocock/skills/tree/main/skills/engineering/improve-codebase-architecture), [working through decision tickets](https://github.com/mattpocock/skills/tree/main/skills/engineering/wayfinder), [questionnaires](https://github.com/mattpocock/skills/tree/main/skills/productivity/to-questionnaire) and [handoffs](https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff).
- **[Refactoring](https://martinfowler.com/books/refactoring.html)**, the book by Martin Fowler: the names of the code smells that a code review looks for.
- **[ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/)**: the writing rules that `language` follows to make English plain. Lucid does not use its dictionary, so the result is not STE-compliant.
- **[Useful Memories Become Faulty When Continuously Updated by LLMs](https://arxiv.org/abs/2605.12978)**, by Dylan Zhang et al.: support for keeping the records of a Mission as they are, and adding to them instead of rewriting them ([ADR 0012](docs/adr/0012-missions-hold-all-saved-work.md)).
- **[Language Model Goal Selection Differs from Humans' in a Self-Directed Learning Task](https://arxiv.org/abs/2603.03295)**, by Gaia Molinaro et al.: a reason why the first version of exploring let the user pick each next question ([ADR 0013](docs/adr/0013-expedition-and-dream-are-two-skill-domains.md)). Lucid now picks those questions itself, but only the user picks the goal ([ADR 0029](docs/adr/0029-one-workflow-of-four-phases-with-an-agreed-end.md)).

## License

[MIT](LICENSE). The fonts bundled in `plugins/lucid/skills/inventory/assets/fonts/` are under the SIL Open Font License 1.1 (see `OFL.txt` there).
