<div align="center">

<picture>
  <source srcset="docs/assets/hero-light-still.webp" media="(prefers-color-scheme: light) and (prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-still.webp" media="(prefers-reduced-motion: reduce)">
  <source srcset="docs/assets/hero-light.webp" media="(prefers-color-scheme: light)">
  <img src="docs/assets/hero.webp" width="100%" alt="Lucid: Dream beyond the horizon">
</picture>

<h3>🏔️ Ambitious Harness For Any Intellectual Expedition</h3>

[![CI](https://img.shields.io/github/actions/workflow/status/isakhauge/lucid/harness-test.yml?branch=main&style=flat-square&label=CI)](https://github.com/isakhauge/lucid/actions/workflows/harness-test.yml)
[![Release](https://img.shields.io/github/v/release/isakhauge/lucid?style=flat-square&label=release&color=2f68e6)](https://github.com/isakhauge/lucid/releases/latest)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-2f68e6?style=flat-square)](https://code.claude.com/docs/en/plugins)
[![Bun 1.3.8 or newer](https://img.shields.io/badge/Bun-%E2%89%A5_1.3.8-2f68e6?style=flat-square)](https://bun.sh)
[![MIT license](https://img.shields.io/github/license/isakhauge/lucid?style=flat-square&color=2f68e6)](LICENSE)

</div>

Lucid is a Claude Code plugin that helps you think, plan, investigate and write. You start a command and say what you want in your own words, and it hands the work to the skill made for it. This one finds the weak points of an idea, in any folder:

```
/lucid:thinking is it a good idea to move our weekly meeting to Friday?
```

<br>

## Features

<picture>
  <source srcset="docs/assets/pillars-dark.svg" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/pillars-light.svg" width="100%" alt="Front Doors. Just knock. Say what you want. The right skill answers. Missions. Pick up where you left off. Every goal keeps its own folder. Any session can go on from it.">
</picture>

## Install

In Claude Code, add the marketplace from GitHub, then install the plugin:

```
/plugin marketplace add isakhauge/lucid
/plugin install lucid@lucid
```

To get updates, run `/plugin marketplace update lucid`.

## Start here

Ask a question, or bring a half-formed idea:

```
/lucid:inquiry why does the build fail?
/lucid:thinking what could go wrong with this plan?
/lucid:planning split this plan into tickets
/lucid:building implement the first ticket
/lucid:git commit my changes and open a pull request
/lucid:language make this paragraph easier to read
```

Not sure which one fits? `/lucid:ask` suggests where to start.

On Sonnet, a plain request without a slash command usually starts the right skill too, and that is the model the routing is tested on. Haiku often answers directly instead, so start with a slash command when you use Haiku.

## The fourteen Front Doors

Each Skill Domain has one Front Door, the only skill you start. It Delegates to the Internal Skills of its Skill Domain, or to Front Doors of lower Layers. The reasons are in [ADR 0007](docs/adr/0007-front-doors-delegate-to-internal-skills.md) and [ADR 0008](docs/adr/0008-domain-layering.md).

| Front Door | What it covers |
|---|---|
| `/lucid:ask` | suggests which Front Doors fit a request |
| `/lucid:dream` | finding a goal worth pursuing, for when you have none yet |
| `/lucid:expedition` | pursuing a goal over several legs, where you choose each next question |
| `/lucid:thinking` | reasoning tools for any problem |
| `/lucid:building` | writing, testing and reviewing code: a change, a set of tickets, missing tests, a prototype, a diff, the architecture |
| `/lucid:git` | all git work: commits, branches, worktrees, merges, history and pull requests |
| `/lucid:tracking` | Tickets and issues: file them, see which are ready, claim and close them |
| `/lucid:planning` | decisions, maps, tickets and ADRs |
| `/lucid:inquiry` | finding knowledge by asking or searching |
| `/lucid:language` | words, their meaning and their wording |
| `/lucid:handoff` | passing a session's work on: write a handoff, then pick up the latest or an earlier one in a new session, and delete old ones |
| `/lucid:workspace` | the saved state of work: resume it, save a result, clear the files |
| `/lucid:inventory` | a local page that maps Lucid's own skills |
| `/lucid:authoring` | the skill lifecycle, from scoping a new skill to retiring one, one step per request |

Every skill runs under the `lucid:` namespace, which keeps it apart from Claude Code's built-in skills and from other plugins.

Two Front Doors need more than the plugin:

- `/lucid:inventory` runs a Bun script, so it needs [Bun](https://bun.sh) 1.3.8 or newer.
- `/lucid:authoring` calls the Harness, which lives only in this repo. It works only inside a checkout of this repo, with Bun installed and the project MCP server `skills-harness` approved.

## Find a goal, then pursue it

```
/lucid:dream
/lucid:expedition can a small web service turn off TLS 1.0 without cutting off users?
```

`/lucid:dream` is for when you have no goal yet. It asks what you care about and offers four goals, from modest to wildly ambitious, each with what would have to be true for it. It saves the one you pick in a Mission, with the ones you rejected.

`/lucid:expedition` pursues a goal leg by leg. A leg names rival answers before it looks, has `/lucid:inquiry` research the question, and saves the evidence. It then offers candidates for the next question and recommends one. You pick each time, so an expedition does not run unattended.

Both are new, and the design of the expedition is not proven. In a blind comparison on three topics, at an equal token budget, it won one against a field study by `/lucid:inquiry`.

## Pick up where you left off

Skills whose result feeds a later step save it in a Mission, the folder `~/.lucid/missions/<goal>/`: plan summaries, research, concept lists, decision maps, tickets and reviews. A Mission can span several repos, and its `mission.md` names each one with its path and branch. When a Mission opens in a git repo, or a second repo joins it, Lucid asks once whether the work there gets a worktree of its own, which then lies inside the Mission. To work in one, start Claude Code in its folder. What was found, decided or tried stays on record, so a later session can go on from the files alone, from any folder. Each ticket has its own file. A session claims it before it starts, and saves its progress there after each proven step, so several worktrees can share the work, and a new session can go on with a half-built ticket. Lucid points out a claim that has been quiet for 12 hours, and takes it over only when you say so.

In its default mode, Claude Code asks before it writes outside your project. To allow it for Missions, add this to `~/.claude/settings.json`:

```json
{ "permissions": { "allow": ["Read(~/.lucid/missions/**)", "Edit(~/.lucid/missions/**)"] } }
```

To keep Missions somewhere else, name the place in your `CLAUDE.md`, such as "The home of Missions is `~/work/missions/`", and change the paths above to match. Version 0.6.0 and earlier saved in `.lucid/<workflow>/` of your project, and Lucid no longer looks there. To go on with such work, move its folder: `mkdir -p ~/.lucid/missions && mv .lucid/<workflow> ~/.lucid/missions/`.

When `/lucid:planning` splits a plan into tickets, it also decides where to build each one: in the current checkout, or in its own worktree when tickets can run side by side. It creates no worktree itself. `/lucid:building` has `/lucid:git` create them inside the Mission, when you ask it to build the whole set, and it asks you first.

When a decision or a term should outlive the plan, `/lucid:planning` offers to record it as an ADR or in your Glossary. A Mission stays on your computer, so `/lucid:handoff` can pack a session into one file for another tool, computer or person.

`/lucid:workspace` with nothing after it shows what you were working on. If several Missions are open, it lists them, those of the current repo first, and asks which one to go on with. The next step comes from the state of the tickets, not from a note that may be old.

Asked to clear, `/lucid:workspace` lists the saved Missions and deletes the ones you choose, after you confirm. It refuses while a checkout inside one holds uncommitted or unmerged work.

### The Mission pane

In Claude Code 2.1.287 or later, an interactive session shows a pane beside the chat once it reads a Mission's `mission.md`: the goal, what comes next (a step, a ticket or the current leg of an expedition), the open questions, and the latest log entry or evidence. It moves to another Mission when the work does, and not when Claude only looks at that Mission's `mission.md`. This is the one part of Lucid that is code and not text. It runs on your computer with your permissions. It checks which Mission a tool call works in, and reads only the `.md` files of that Mission's folder and of its `tickets/` and `decisions/`, every two seconds. It changes none of them, and sends nothing. Type `/mission` to open it again or in a narrow terminal. Where a pane is not available, such as `claude -p`, or where your organization turns mods off, Lucid works as before.

## See the whole map

`/lucid:inventory` opens a local page that shows every skill by Layer, and how the skills link. It takes no arguments.

<picture>
  <source srcset="docs/assets/map-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/map-light.webp" alt="The skill map: a card for each Front Door, with its command, in rows by Layer, and the links between them">
</picture>

## Contribute

To add a skill, start with `/lucid:authoring`. It follows the [Skill Standard](standard/README.md) and [the spec](docs/spec.md). The terms used here are defined in the [Glossary](GLOSSARY.md).

Install Bun first, then run `bun install`. These are the commands you need:

| Command | What it does |
|---|---|
| `bun run harness --help` | lists the Harness commands |
| `bun run test` | runs every test |
| `bun run check` | checks the types of the plugin scripts and the Harness |
| `bun run test:pane` | runs the hook test of the Mission pane; it needs Claude Code, and no login |
| `bunx tsc -p plugins/lucid/tsconfig.json --noEmit` | checks the types of the Mission pane; it needs `plugins/lucid/.claude-plugin/types/`, which Claude Code writes when it loads the plugin from this folder |

### Layout

```
.claude-plugin/
  marketplace.json         the lucid marketplace
plugins/lucid/             the plugin (the only part an install receives)
  .claude-plugin/
    plugin.json            plugin manifest
  skills/
    <skill-name>/
      SKILL.md             frontmatter and instructions
      references/          optional: files the skill reads on demand
      scripts/             optional: Bun TypeScript scripts
      assets/              optional: files the skill uses in its output
      evals/               trigger and quality Evals, and the Baseline
  hooks/                   the Mission pane, the one part that is code
  layers.yaml              a copy of the Layer Registry, for the map
  tsconfig.json            for the type check of hooks/
.mcp.json                  dev-only project MCP config that starts the Harness
.github/                   CI and Release workflows
layers.yaml                the Layer Registry: every Skill Domain and its Layer
taxonomy.yaml              the Taxonomy: capabilities and the closed verb list
GLOSSARY.md                the terms used in skills and in the Harness
CHANGELOG.md               one section per Release
standard/                  the Skill Standard
shared/                    Shared Files, vendored into skills by the Harness
harness/                   repo-only tooling: Linter, Eval Runner, Store
docs/spec.md               the spec for the Plugin and its Harness
docs/adr/                  the ADRs
docs/assets/               the images of this README
```

## License

[MIT](LICENSE). The fonts bundled in `plugins/lucid/skills/inventory-map-skills/assets/fonts/` are under the SIL Open Font License 1.1 (see `OFL.txt` there).
