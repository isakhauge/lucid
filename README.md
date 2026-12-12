# Isak Hauge Skills

Isak Hauge's collection of Claude Code skills, packaged as the `isakhauge-skills` plugin.

Every skill runs under the plugin's namespace, for example `isakhauge-skills:example-skill`. The namespace keeps the skills apart from Claude Code's built-in skills and from other plugins.

## Install

From a local checkout:

```
/plugin marketplace add C:/path/to/skills
/plugin install isakhauge-skills@isakhauge
```

## Layout

```
.claude-plugin/
  plugin.json        plugin manifest
  marketplace.json   the isakhauge marketplace, which lists this plugin
skills/
  <skill-name>/
    SKILL.md         frontmatter (name, description) and instructions
```

## Add a skill

1. Create `skills/<skill-name>/SKILL.md`.
2. Name the skill in lowercase kebab-case, without a personal prefix. The plugin name is already the namespace.
3. Prefer a gerund or a short verb for the name, for example `writing-plans` or `review`.
4. Set `name` in the frontmatter to the folder name.
5. Write a `description` that says what the skill does and when to use it.
6. Bump `version` in `.claude-plugin/plugin.json`.

## License

[MIT](LICENSE)
