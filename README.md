<div align="center">

<picture>
  <source srcset="plugins/lucid/skills/inventory-map-skills/assets/gem-still.webp" media="(prefers-reduced-motion: reduce)">
  <img src="plugins/lucid/skills/inventory-map-skills/assets/gem.webp" width="180" height="180" alt="">
</picture>

<h1>
  <picture>
    <source srcset="docs/assets/wordmark-dark.svg" media="(prefers-color-scheme: dark)">
    <img src="docs/assets/wordmark-light.svg" height="56" alt="Lucid">
  </picture>
</h1>

<h3>Dream past the horizon.</h3>

Ambitious Claude Code skills for any intellectual expedition.

[![CI](https://img.shields.io/github/actions/workflow/status/isakhauge/lucid/harness-test.yml?branch=main&style=flat-square&label=CI)](https://github.com/isakhauge/lucid/actions/workflows/harness-test.yml)
[![Release](https://img.shields.io/github/v/release/isakhauge/lucid?style=flat-square&label=release&color=2f68e6)](https://github.com/isakhauge/lucid/releases/latest)
[![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-2f68e6?style=flat-square)](https://code.claude.com/docs/en/plugins)
[![Bun 1.3.8 or newer](https://img.shields.io/badge/Bun-%E2%89%A5_1.3.8-2f68e6?style=flat-square)](https://bun.sh)
[![MIT license](https://img.shields.io/github/license/isakhauge/lucid?style=flat-square&color=2f68e6)](LICENSE)

</div>

Lucid is a Claude Code plugin that helps you think, plan, investigate and write. You say what you want in your own words, and Lucid hands the work to the skill made for it.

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
/lucid:language make this paragraph easier to read
```

Not sure which one fits? `/lucid:ask` suggests where to start.

## How it works

The skills are grouped into Skill Domains, and each Skill Domain has one Front Door: the skill you start. The Front Door Delegates the work to the Internal Skills of its Skill Domain, or to Front Doors of lower Layers. Internal Skills stay out of the slash-command menu, so you only have these eight commands to know:

| Front Door | What it covers |
|---|---|
| `/lucid:ask` | suggests which Front Doors fit a request |
| `/lucid:thinking` | reasoning tools for any problem |
| `/lucid:planning` | decisions, maps, tickets and ADRs |
| `/lucid:inquiry` | finding knowledge by asking or searching |
| `/lucid:language` | words, their meaning and their wording |
| `/lucid:workspace` | clearing the temporary files Lucid saves |
| `/lucid:inventory` | a local page that maps Lucid's own skills |
| `/lucid:authoring` | the skill lifecycle, from scoping a new skill to retiring one, one step per request |

Every skill runs under the `lucid:` namespace, which keeps it apart from Claude Code's built-in skills and from other plugins.

Two Front Doors need more than the plugin:

- `/lucid:inventory` runs a Bun script, so it needs [Bun](https://bun.sh) 1.3.8 or newer.
- `/lucid:authoring` calls the Harness, which lives only in this repo. It works only inside a checkout of this repo, with Bun installed and the project MCP server `skills-harness` approved.

## Pick up where you left off

Skills whose result feeds a later step save it in `.lucid/<workflow>/` in your project: plan summaries, research, concept lists, decision maps and tickets. A later session resumes from those files, from any git worktree of the repo. Git ignores the folder.

When `/lucid:planning` splits a plan into tickets, it also decides where to build each one: in the current checkout, or in its own worktree when tickets can run side by side. It creates no worktree itself.

`/lucid:workspace` lists the saved workflows and deletes the ones you choose, after you confirm.

## See the whole map

`/lucid:inventory` opens a local page that shows every skill by Layer, and how the skills link. It takes no arguments.

<picture>
  <source srcset="docs/assets/map-dark.webp" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/map-light.webp" alt="The skill graph: Lucid's Skill Domains in rows, one per Layer, with the links between them">
</picture>

## Contribute

To add a skill, start with `/lucid:authoring`. It follows the [Skill Standard](standard/README.md) and [the spec](docs/spec.md). The terms used here are defined in the [Glossary](GLOSSARY.md).

Install Bun first, then run `bun install`. These are the commands you need:

| Command | What it does |
|---|---|
| `bun run harness --help` | lists the Harness commands |
| `bun run test` | runs every test |
| `bun run check` | checks the types of the plugin scripts |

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
