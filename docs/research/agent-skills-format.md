# Research: Agent Skills open standard and Claude Code skill format

Issue: [isakhauge/skills#2](https://github.com/isakhauge/skills/issues/2)

## Summary

- The Agent Skills open standard (spec at `agentskills.io/specification`) defines a skill as a directory with a required `SKILL.md` (YAML frontmatter + Markdown body) and optional `scripts/`, `references/`, `assets/` subfolders. Only `name` and `description` are required frontmatter fields; everything else is optional.
- The standard's portable frontmatter is exactly six fields: `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`. Uploading a skill with any other key to claude.ai or the Skills API fails with a hard "Unexpected key(s)" error — this is the practical definition of "portable" today.
- Claude Code adds many non-portable fields on top: `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`, plus accepting (but ignoring the content of) `metadata`, `license`, `compatibility`.
- Progressive disclosure has three levels across both the open spec and Anthropic's docs: Level 1 metadata (name+description, ~100 tokens, always loaded), Level 2 instructions (`SKILL.md` body, recommended under 5,000 tokens, loaded only when triggered), Level 3 resources/scripts (loaded or executed on demand, scripts never enter context — only their stdout does).
- Claude Code's own size rule differs subtly from the open spec: the open spec says "under 5,000 tokens recommended" and "under 500 lines"; Claude Code additionally caps the `description`+`when_to_use` listing text at 1,536 characters, and after compaction keeps only the first 5,000 tokens per skill with a 25,000-token combined re-attachment budget.
- Plugin packaging: `plugin.json` at `.claude-plugin/plugin.json` is optional (auto-discovery otherwise); only `name` is a required manifest field. A `skills` key in `plugin.json` *adds to* the default `skills/` scan (unlike `commands`/`agents`, which *replace* their defaults). Plugin skills are always namespaced as `<plugin-name>:<skill-name>`.
- Marketplace packaging: `marketplace.json` requires `name`, `owner`, `plugins[]`; each plugin entry needs `name` and `source`. The *entry name* (install id, `<entry>@<marketplace>`) and the *manifest name* (skill-namespace prefix) are distinct and must be kept equal to avoid a "not found" error.
- Multi-agent adoption is real but documented inconsistently: Claude Code, OpenAI Codex/ChatGPT, and Cursor all read `SKILL.md`, but each scans different directories (`~/.claude/skills` + `.claude/skills`; `.agents/skills` walked from CWD to repo root, plus `$HOME/.agents/skills` and `/etc/codex/skills`; Cursor reportedly reads `.agents/skills`, `.claude/skills`, `.codex/skills` and their home-dir equivalents) and Codex adds its own `agents/openai.yaml` extension file.
- On 2026-10-22 Anthropic donated the standard (name, logo, GitHub org, `agentskills.io` domain) to the Agentic AI Foundation (AAIF, under the Linux Foundation), reporting 70+ integrated platforms, ~1M published skills, ~280M installs; governance is now volunteer maintainers (leads: David Soria Parra, Mahesh Murag) with a roadmap for versioned releases, a formal proposal process, and security guidance — none of which exists yet.
- The spec has no version field and no dependency mechanism of its own; Claude Code's plugin layer (`plugin.json` `dependencies`, `engines`) is a Claude-Code-only answer to a gap the open standard has not yet filled.

## Detailed findings

### 1. The open standard (agentskills.io)

Directory layout (minimum: just `SKILL.md`):

```
skill-name/
├── SKILL.md          # Required: metadata + instructions
├── scripts/           # Optional: executable code
├── references/        # Optional: documentation
├── assets/             # Optional: templates, resources
└── ...                  # Any additional files or directories
```

Frontmatter fields, per the specification page:

| Field | Required | Constraints |
|---|---|---|
| `name` | Yes | 1-64 chars. Unicode lowercase alphanumeric + hyphens only. Can't start/end with hyphen or contain consecutive hyphens. **Must match the parent directory name.** |
| `description` | Yes | 1-1024 chars, non-empty. Should state both what the skill does and when to use it. |
| `license` | No | License name or reference to a bundled license file. |
| `compatibility` | No | 1-500 chars. Environment requirements (product, packages, network). "Most skills do not need" it. |
| `metadata` | No | Free-form string→string map. Spec recommends unique-ish keys to avoid collisions. |
| `allowed-tools` | No | Space-separated string of pre-approved tools. Explicitly marked **experimental**; "support may vary between agent implementations." |

Body: no format restrictions; recommended sections are step-by-step instructions, input/output examples, edge cases. The spec explicitly warns: "the agent will load this entire file once it's decided to activate a skill. Consider splitting longer `SKILL.md` content into referenced files."

Progressive disclosure (spec's own three levels, consistent with Claude's platform docs):
1. Metadata (~100 tokens): `name`+`description` loaded for all skills at startup.
2. Instructions (<5,000 tokens recommended): full body loaded on activation.
3. Resources (as needed): `scripts/`, `references/`, `assets/` loaded only when referenced.

Hard size guidance from the spec: keep `SKILL.md` under 500 lines; keep file references one level deep (avoid deeply nested reference chains); use relative paths from the skill root.

Validation tooling: the reference library is `skills-ref` (`github.com/agentskills/agentskills/tree/main/skills-ref`), invoked as `skills-ref validate ./my-skill`.

Governance: the repo `agentskills/agentskills` (Apache-2.0 code, CC-BY-4.0 docs) holds `docs/`, `skills-ref/`, `GOVERNANCE.md`, `CONTRIBUTING.md`, `MAINTAINERS.md`. As of 2026-10-22 the standard (name, logo, GitHub org, domain) was donated by Anthropic to the **Agentic AI Foundation (AAIF)**, which sits under the Linux Foundation (co-founded by Anthropic, Block, and OpenAI; also home to MCP). Lead maintainers: David Soria Parra and Mahesh Murag, drawn from Anthropic/Google/OpenAI engineers acting as individuals. Adoption claimed at donation time: 70+ integrated platforms, ~1M skills published, ~280M installs. Roadmap proposed (not yet shipped): versioned releases, a formal proposal process, security guidance. Spec discussion happens on the project's Discord and GitHub.

### 2. Claude Code's SKILL.md format (superset of the open standard)

Folder layout and discovery locations: `~/.claude/skills/<name>/` (personal), `.claude/skills/<name>/` (project), a plugin's `skills/` folder, or the enterprise managed-settings directory. Folder name (or frontmatter `name`) becomes the slash command.

Parsing rule: the opening `---` must be the file's first line or the whole file is treated as skill content with no frontmatter. Unrecognized field names are silently ignored (not rejected) by Claude Code itself — this is the opposite of the Skills API's hard-error behavior for unknown keys.

Full frontmatter table, as documented at `code.claude.com/docs/en/skills`:

| Field | Required | Type | Default | Notes |
|---|---|---|---|---|
| `name` | No | string | directory name | Can't contain zero-width/control/private-use chars, `<`, or `>`. |
| `description` | Recommended | string | first body line | Combined with `when_to_use`, truncated at **1,536 chars** in the listing. |
| `when_to_use` | No | string | none | Trigger phrases; counts toward the 1,536-char cap. |
| `argument-hint` | No | string | none | Autocomplete hint, e.g. `[issue-number]`. |
| `arguments` | No | string/list | none | Named positional args for `$name` substitution. |
| `disable-model-invocation` | No | boolean | `false` | Claude can't auto-load it; description kept out of context. |
| `user-invocable` | No | boolean | `true` | `false` hides it from the `/` menu (Claude-only invocation). |
| `allowed-tools` | No | string/list | none | Tools usable without a prompt while active. Ignored for MCP-server skills. |
| `disallowed-tools` | No | string/list | none | Tools removed from the pool while active. |
| `model` | No | string | session model | `/model` value or `inherit`. |
| `effort` | No | string | session level | `low`/`medium`/`high`/`xhigh`/`max`. |
| `context` | No | string | none | `fork` runs the skill in a subagent. |
| `agent` | No | string | `general-purpose` | Subagent type when `context: fork`. |
| `background` | No | boolean | `true` | Only with `context: fork`. |
| `hooks` | No | YAML map | none | Keyed by event name (e.g. `PreToolUse`). |
| `paths` | No | string/list | none | Glob patterns that activate the skill. |
| `shell` | No | string | `bash`/`powershell` | Shell for `` !`cmd` `` blocks. |
| `metadata` | No | YAML map | none | Accepted, contents ignored by Claude Code. |
| `license` | No | string | none | Open-spec field; accepted, not acted on. |
| `compatibility` | No | string | none | Up to 500 chars; accepted, not acted on. |

**Portability boundary (hard rule):** uploading a skill to claude.ai or the Skills API with any frontmatter key outside `{name, description, license, compatibility, metadata, allowed-tools}` fails with: `Unexpected key(s) in SKILL.md frontmatter: argument-hint. Allowed properties are: allowed-tools, compatibility, description, license, metadata, name`. This is the operative, enforced definition of "Claude Code-only field" — every field in the table above except those six is Claude-Code-only, and most of them (`when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`) will break portability if uploaded elsewhere.

Substitution variables in skill body: `$ARGUMENTS`, `$ARGUMENTS[N]`/`$N`, `$name` (named arg), `${CLAUDE_SKILL_DIR}`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_EFFORT}`; escape with `\$`.

Progressive disclosure, Claude Code specifics beyond the open spec:
- At startup: only name+description in the skill listing (no full body).
- On invocation: rendered `SKILL.md` enters the conversation as one message and **persists across later turns without re-reading the file** — so skills must state standing rules, not one-time steps.
- Subagents with preloaded skills get full skill content injected at subagent startup.
- Supporting files load only when Claude opens them; scripts execute via bash and only stdout enters context, never the script's source.
- Re-invocation with unchanged content: Claude Code substitutes a short "already loaded" note instead of duplicating the content.
- **Compaction behavior (undocumented in the open spec):** after summarization, the most recent invocation of each skill is re-attached, keeping the first 5,000 tokens of each; re-attached skills share a 25,000-token combined budget, filled starting from the most recently invoked skill.
- **Listing budget (undocumented in the open spec):** the skill listing (names+descriptions for every installed skill) is capped at ~1% of the model's context window by default (`skillListingBudgetFraction`, raisable; env var `SLASH_COMMAND_TOOL_CHAR_BUDGET` for a fixed char count). When it overflows, Claude Code drops descriptions starting with least-invoked skills first, keeping full names always. Per-entry cap is 1,536 chars (`skillListingMaxDescChars`, configurable).

Size guidance actually documented for Claude Code: "Keep SKILL.md under 500 lines" (a tip, not enforced); no documented hard token limit on the body; no documented size limit for supporting files (bundled content is "no practical limit" since Level 3 content costs zero tokens until accessed, per the platform overview page).

### 3. Plugin packaging

`plugin.json` (`.claude-plugin/plugin.json`) is **optional** — without it, Claude Code auto-discovers components in default locations and derives the plugin name from the directory (or marketplace entry). `name` is the only required manifest field. Selected fields relevant to skills:

- `skills`: path or array of paths to directories to scan for skills (each holding `<name>/SKILL.md`, or a single folder holding `SKILL.md` directly; `"."` denotes the plugin root). **Adds to** the default `skills/` scan (contrast: `commands`, `agents`, `outputStyles`, `workflows`, `themes` all *replace* their default scan when set).
- `dependencies`: array of plugin names/objects (`"name"`, `"name@marketplace"`, or `{name, marketplace, version}`) that must be enabled for this plugin to work — this is the open standard's missing dependency mechanism, implemented only at the Claude Code plugin layer, not in `SKILL.md` itself.
- `engines`: semver range under `"claude-code"` key gating which Claude Code versions accept the manifest (requires Claude Code ≥ v2.1.323; earlier versions reject the manifest entirely with an `Unrecognized key` error if the field is present).
- Standard layout default for skills: `skills/` directory holding one `<name>/SKILL.md` per skill; a plugin with `SKILL.md` at its root and no `skills/` folder and no `skills` key loads as a single skill.
- Name validation: `claude plugin validate` flags names that read as Anthropic's own (`claude-`, `anthropic-`, `cc-plugin-` prefixes, or `official` beside `claude`/`anthropic`) as errors or warnings, but **Claude Code still installs and loads** a plugin with such a name — the check is advisory for `init`/`tag`, not a load-time gate.

**Namespacing:** every plugin component is namespaced under the manifest `name`. A skill named `review` in plugin `my-plugin` runs as `/my-plugin:review`. This repo's own README already states this convention correctly (`isakhauge-skills:example-skill`).

Marketplace packaging (`marketplace.json`):
- Top level requires `name`, `owner`, `plugins[]`.
- Each `plugins[]` entry requires `name` and `source` (relative path, or a source object: `github`, `git-subdir`, `url`, `archive`, `npm`, `command`).
- **Entry name vs. manifest name**, a subtle but important distinction: the entry `name` is the install id (`<entry-name>@<marketplace>`), shown by `claude plugin list` and written into the user's `enabledPlugins` settings. The manifest `name` (inside the plugin's own `plugin.json`) is what skills are namespaced under and what `claude plugin details` keys on. If they differ and someone installs by the manifest name, Claude Code errors `Plugin "<manifest-name>" not found in marketplace "<marketplace>"`. Docs explicitly recommend keeping the two equal.
- Reserved marketplace names (e.g. `claude-plugins-official`, `claude-code-plugins`) are blocked for third parties at `plugin marketplace add` time with an explicit refusal message.

### 4. Other agents reading SKILL.md

| Agent | Discovery locations (as documented) | Required frontmatter | Notable extensions |
|---|---|---|---|
| Claude Code | `~/.claude/skills/`, `.claude/skills/`, plugin `skills/`, managed-settings dir | `name`, `description` (recommended, not enforced) | See full table above |
| OpenAI Codex / ChatGPT | `$CWD/.agents/skills`, walked up to `$REPO_ROOT/.agents/skills`; `$HOME/.agents/skills` (USER scope); `/etc/codex/skills` (ADMIN scope); bundled system skills | `name`, `description` (doc states SKILL.md "must include" both) | Optional `agents/openai.yaml` per skill: `interface` (display name, icon, brand color, default prompt), `policy.allow_implicit_invocation` (default `true`; `false` = explicit `$skill` invocation only), `dependencies.tools` (MCP server declarations). Initial skills-listing budget defaults to 2% of context window or 8,000 chars if window size unknown; configurable via `skills.max_context_tokens` up to 10,000 tokens; oversized listings get descriptions shortened first, then skills omitted with a warning. |
| Cursor | Reported (not independently re-verified via direct fetch in this pass — see Open Questions) to read `.agents/skills/` plus `.claude/skills/`, `.codex/skills/` and their home-dir equivalents, for cross-tool compatibility | `name`, `description` | Supports a path/file-matching frontmatter field that scopes a skill to matching files; a skill with unreadable/unparseable frontmatter or no `description` warns in Cloud Agents but remains invokable by name |

The "which fields are portable" boundary is therefore defined operationally by the Skills API's upload validator (six-field allowlist above), not by a formally versioned subset in the open spec itself — the spec document doesn't itself draw this line; Anthropic's platform tooling enforces it.

### 5. Discrepancies and overlapping/conflicting constraints found across sources

These are worth flagging explicitly since they contradict each other on paper:

- **`name` field rules differ by surface.** The open spec (`agentskills.io/specification`): 1-64 chars, lowercase alphanumeric + hyphens, no leading/trailing/double hyphens, **must equal the directory name**. Claude Code's own docs (`code.claude.com/docs/en/skills`): no stated max length, must avoid zero-width/control/private-use chars and `<`/`>` (no hyphen rules stated). The platform/Skills-API docs (`platform.claude.com`): max 64 chars, lowercase+numbers+hyphens, **no XML tags**, and **no reserved words** (`anthropic`, `claude`) — a constraint neither the open spec nor the Claude Code CLI docs mention.
- **`description` cap** is 1,024 chars in the open spec and in the platform/Skills-API docs, but Claude Code's *listing* truncates the combined `description`+`when_to_use` at 1,536 chars — a different number governing a different thing (storage limit vs. listing display budget), easy to conflate.
- **Unknown-field handling** is opposite between surfaces: Claude Code (CLI) silently ignores unrecognized frontmatter keys; the Skills API hard-errors on any key outside its six-field allowlist.

## Open questions

- **Cursor's SKILL.md support could not be verified against its own primary docs in this pass.** `https://cursor.com/docs/context/skills` returned an HTTP 308 redirect to `https://docs.grok.com/build/agents-window/skills` — an unrelated domain (xAI/Grok, not Anysphere/Cursor) — which is unexplained and was treated as untrustworthy rather than followed. The Cursor row above rests on secondary summaries only. Needs a direct, verified primary-source check (e.g. via a browser tool, or Cursor's changelog/GitHub) before being relied on for a decision.
- No JSON Schema file for `SKILL.md` frontmatter was found in the `agentskills/agentskills` repo during this pass (the repo README doesn't link one); unclear whether `skills-ref` validates against a published schema or hand-written rules. Worth a direct look at `skills-ref`'s source if the Linter design needs to reuse or mirror its validation logic.
- The open standard's roadmap (versioned releases, formal proposal process, security guidance) was only *announced* at the 2026-10-22 donation; none of it was observed to exist yet. If the Skill Standard work in this repo wants to track upstream versioning, that process doesn't exist to track yet — re-check before the second research round.
- GLOSSARY.md, which issue #1 says defines this domain's terms, does not exist yet in the repository (confirmed: not present on `main` or in this worktree). This research could not cross-check its terminology against it. Flag for whoever owns glossary creation.
- Not independently confirmed: exact behavior of `allowed-tools` across non-Claude agents given it's explicitly marked experimental in the open spec — Codex's and Cursor's actual enforcement (if any) of this field wasn't checked.
- Pre-built Anthropic Skills (pptx/xlsx/docx/pdf) and the Claude API skill bundled with Claude Code were out of scope here as they're product features, not format specification; flag if the second round needs API skill bundling details.

## Sources

- [Agent Skills Specification](https://agentskills.io/specification) — frontmatter fields, directory layout, progressive disclosure, size guidance, `skills-ref` validator
- [agentskills/agentskills GitHub repository](https://github.com/agentskills/agentskills) — governance files, license, structure
- [Extend Claude with skills — Claude Code Docs](https://code.claude.com/docs/en/skills) — full Claude Code frontmatter reference, progressive disclosure/compaction behavior, listing budget, troubleshooting, sharing scopes
- [Agent Skills — Claude Platform Docs (overview)](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) — three-level progressive disclosure model, `name`/`description` field constraints (incl. reserved words, XML tag rule), security considerations, availability matrix
- [Using Agent Skills with the API — Claude Platform Docs](https://platform.claude.com/docs/en/build-with-claude/skills-guide) — Skills API upload limits (20 skills/request, 30 MB uncompressed, root `SKILL.md` requirement), `display_name`, versioning-by-snapshot behavior
- [Plugins overview — Claude Code Docs](https://code.claude.com/docs/en/plugins) — what a plugin is, marketplace concept, install scopes, context/usage cost of enabled plugins
- [Plugin manifest reference — Claude Code Docs](https://code.claude.com/docs/en/plugins/manifest-reference) — full `plugin.json` field table, `skills`/`commands`/`agents` path-form rules (replace vs. add vs. merge), namespacing, `dependencies`, `engines`, standard layout
- [Create a marketplace — Claude Code Docs](https://code.claude.com/docs/en/plugins/create-marketplace) — `marketplace.json` required fields, plugin entry fields, entry-name-vs-manifest-name rule, reserved marketplace names, plugin source types
- [Build skills (OpenAI/Codex) — learn.chatgpt.com](https://learn.chatgpt.com/docs/build-skills) — Codex discovery locations, `agents/openai.yaml` extension, skills-listing budget, explicit statement that Codex skills "build on the open agent skills standard"
- [Donating Agent Skills to the Agentic AI Foundation — Anthropic](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation) — donation date and scope, adoption numbers, governance/maintainers, roadmap
- Secondary (not independently re-verified against a primary Cursor source in this pass; used only for the Cursor discovery-location claim, flagged in Open Questions): WebSearch summaries citing `cursor.com/docs/context/skills` and `cursor.com/docs/skills`
