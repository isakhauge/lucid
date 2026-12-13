# Isak Hauge Skills

Isak Hauge's collection of Claude Code skills, packaged as the `isakhauge-skills` plugin.

Every skill runs under the plugin's namespace, for example `isakhauge-skills:example-skill`. The namespace keeps the skills apart from Claude Code's built-in skills and from other plugins.

The marketplace also lists `atlas`, a separate plugin that is not part of the Collection. Its one skill, `/atlas:atlas`, opens a local page that maps any folder of skills: a plugin, a marketplace repo such as this one, or any folder with `SKILL.md` files. It needs Bun 1.3.8 or newer.

## Install

From a local checkout:

```
/plugin marketplace add C:/path/to/skills
/plugin install isakhauge-skills@isakhauge
/plugin install atlas@isakhauge
```

## Layout

```
.claude-plugin/
  marketplace.json         the isakhauge marketplace, which lists both plugins
plugins/isakhauge-skills/  the Collection's plugin (the only part its install receives)
  .claude-plugin/
    plugin.json            plugin manifest
  skills/
    <skill-name>/
      SKILL.md             frontmatter and instructions
plugins/atlas/             the atlas plugin, outside the Collection and its Skill Standard
harness/                   repo-only tooling: Linter, Eval Runner, Store
docs/spec.md               the spec for the Collection and its Harness
```

## Add a skill

Follow the Skill Standard in [docs/spec.md](docs/spec.md). Once the `authoring` skills exist, start with `/isakhauge-skills:authoring`.

## Develop

Run the Harness with `bun run harness --help`. Run every test with `bun run test` and the type check of the plugin scripts with `bun run check`. Install Bun first.

## License

[MIT](LICENSE)
