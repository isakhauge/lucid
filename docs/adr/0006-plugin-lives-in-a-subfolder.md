# The plugin lives in a subfolder of the repo

Partly superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md): the harness and its `.mcp.json` are gone, and the plugin stays in its subfolder.

Claude Code loads a `.mcp.json` at a plugin's root as that plugin's MCP servers for every user who installs it, and `plugin.json` can only add servers, not suppress that file. With the repo root as the plugin root, the Harness's dev-only `.mcp.json` would ship to every install, along with `harness/`, `docs/` and the Glossary. So the plugin's root is `plugins/lucid/` (its `plugin.json` and `skills/`), and the marketplace entry's `source` points there. The repo root holds the marketplace manifest, the dev `.mcp.json`, the Harness and the docs.

## Considered Options

- **Register the server per user with `claude mcp add --scope local`**: rejected: every contributor needs a setup step, and the install would still carry the Harness and docs.
- **Override in `plugin.json`**: not possible: its `mcpServers` key is loaded together with `.mcp.json`, never instead of it.

## Consequences

- Every skill path is `plugins/lucid/skills/<name>/`; the Harness reads the plugin root from one constant.
- `claude plugin validate ./plugins/lucid` confirms the plugin. CI does not install the `claude` CLI, so a human runs it by hand before a Release.
