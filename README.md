# Lucid

Lucid is a Claude Code plugin of agent skills, grouped into Skill Domains behind one Front Door each.

Every skill runs under the plugin's namespace, for example `lucid:inquiry`. The namespace keeps the skills apart from Claude Code's built-in skills and from other plugins.

## How it works

The skills are grouped into Skill Domains, and each Skill Domain has one Front Door: a skill named with the Skill Domain's id. You start a Front Door, such as `/lucid:inquiry why does the build fail?`, and it Delegates the work to the Internal Skills of its Skill Domain, or to Front Doors of lower Layers. Internal Skills stay out of the slash-command menu.

| Front Door | What it covers |
|---|---|
| `/lucid:ask` | suggests which Front Doors fit a request |
| `/lucid:inventory` | opens a local page that maps any folder of skills: a plugin, a marketplace repo such as this one, or any folder with `SKILL.md` files (needs Bun 1.3.8 or newer) |
| `/lucid:authoring` | the skill lifecycle, from scoping a new skill to retiring one, one step per request (works only inside a checkout of this repo; see below) |
| `/lucid:planning` | decisions, maps, tickets and ADRs |
| `/lucid:thinking` | reasoning tools for any problem |
| `/lucid:inquiry` | finding knowledge by asking or searching |
| `/lucid:language` | words, their meaning and their wording |

Not sure where to start? Ask `/lucid:ask`.

`/lucid:inventory` runs a Bun script, so it needs Bun. `/lucid:authoring` calls the Harness, which lives only in this repo. It works only inside a checkout of this repo, with Bun installed and the project MCP server `skills-harness` approved.

## Install

In Claude Code, add the marketplace from GitHub, then install the plugin:

```
/plugin marketplace add isakhauge/lucid
/plugin install lucid@lucid
```

To get updates, run `/plugin marketplace update lucid`.

## Layout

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
```

## Add a skill

Follow the Skill Standard in [standard/](standard/README.md) and the spec in [docs/spec.md](docs/spec.md). Start with `/lucid:authoring`.

## Develop

Run the Harness with `bun run harness --help`. Run every test with `bun run test` and the type check of the plugin scripts with `bun run check`. Install Bun first.

## License

[MIT](LICENSE). The fonts bundled in `plugins/lucid/skills/inventory-map-skills/assets/fonts/` are under the SIL Open Font License 1.1 (see `OFL.txt` there).
