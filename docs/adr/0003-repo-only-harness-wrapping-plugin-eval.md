# The Harness is a repo-only tool, and its Eval Runner wraps `claude plugin eval`

Superseded by [ADR 0031](0031-lucid-is-neutral-and-has-no-harness.md).

The Harness exists to author and check this Plugin, while the plugin's skills ship to people and surfaces that may have neither Bun nor local MCP servers (claude.ai and Cowork refuse plugins with a `bin/`, and API sandboxes have no Bun). So the Harness is a Bun package in `harness/`, reached through a project-level `.mcp.json` and a CLI, and the plugin ships skills only; Authoring Skills that call it work in this repo and say so elsewhere. For running Evals the Harness wraps the first-party `claude plugin eval` (case files, tags, graders, cost caps, 3-vote judging) and adds only what it lacks: per-skill tags, Baselines, Verdicts, the Plugin-wide trigger matrix and Store writes.

## Considered Options

- **Ship the Harness MCP server in the plugin**: rejected: every user without Bun would get a broken server.
- **Own Eval runner on the Agent SDK**: rejected: more to build and keep current than the gaps it would close.

## Consequences

- A breaking change in `claude plugin eval` breaks the Eval Runner; the weekly spec-drift watch does not cover it, so Harness tests pin and check the CLI's output shape.
- Authoring Skills are only fully useful inside this repo.
