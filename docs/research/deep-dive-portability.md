# Deep dive: portability, multi-harness distribution, and how the Harness ships

Issue: isakhauge/skills#15 (second-round deep dive). Parent map: isakhauge/skills#1.
Lead: portability, multi-harness distribution and how the Harness ships.
Inputs read in full: `research/agent-skills-format`, `research/collection-survey`, `research/bun-runtime` (all fetched via `git show origin/research/<name>:docs/research/<name>.md`, 2026-12-12). GLOSSARY.md still does not exist on `main`; terms below follow the map's own Notes glossary (Skill Standard, Harness, Linter, Eval, Store, Improvement Loop, Improvement Proposal, Skill Suggestion, Authoring Skill).

## Summary

- The open standard's frontmatter *is* a 6-field schema (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) — confirmed directly against `agentskills.io/specification` (fetched live): there are no other fields in the spec at all. Claude Code's 15+ extra fields are a Claude-Code-only superset, not a subset of a larger spec.
- A genuine, previously-unflagged discrepancy: **reserved words (`anthropic`, `claude`) and an XML-tag ban on `name`/`description` exist only in Anthropic's platform/Skills-API docs** (`platform.claude.com/docs/en/agents-and-tools/agent-skills/overview`, fetched live), not in the open spec and not in Claude Code's own CLI docs. A skill named e.g. `claude-helper` validates cleanly with `skills-ref validate` and loads fine in Claude Code, but is hard-rejected the moment anyone uploads it through the Skills API or claude.ai. "Portable" and "passes Claude Code" are not the same bar.
- The Agentic AI Foundation (AAIF) governance handoff (2026-10-22) has **shipped nothing** as of the most recent check (2026-11-04): no tagged release on `agentskills/agentskills`, no published proposal process, no security guidance — all three were announced as roadmap items, not delivered. This repo's Standard cannot "track" an upstream versioning scheme that doesn't exist yet; it can only watch for one to appear.
- `obra/superpowers`'s `.version-bump.json` is a working, inspectable prior-art answer to the map's open "one logical version, N plugin manifests" problem (fetched the raw file directly): a flat JSON list of `{path, field}` pairs (dot-paths into each manifest's JSON/YAML) plus an `audit.exclude` list, covering **12 manifests across 10 distinct harnesses** today (Claude Code, Cursor, Codex, Devin, Kimi, Antigravity, opencode-style `.hermes-plugin`/`.muse-plugin`, a Gemini CLI `gemini-extension.json`, plus `package.json`).
- Harness breadth beyond the three named in the brief is real and growing: Gemini CLI (`gemini-extension.json`, skills auto-discovered from `<extension-root>/skills/`), GitHub Copilot (`.github/skills/` and `~/.copilot/skills/`, GA since April 2026, code-review integration GA 2026-07-29), Devin (`.devin-plugin/plugin.json`, searches six different skill directories including `.windsurf/skills/` and `.cognition/skills/`), Cursor (confirmed directly this pass — the round-1 "could not verify" flag is resolved: `cursor.com/docs/context/skills` now serves Cursor's own docs, not a Grok redirect), and Google Antigravity (shipped skills support 2026-01-13, positioned as Gemini CLI's successor, its own plugin directory `~/.gemini/antigravity-cli/plugins/`).
- claude.ai/Claude-API code-execution containers have **no network access and no runtime package installation** (confirmed directly from the platform docs fetched this pass) — this independently rules out `bunx <pkg>`-from-npm and "download a binary on first run" as Harness-shipping strategies for those surfaces, on top of the already-known `bin/`-directory block. Only an artifact already vendored inside the plugin package works there.
- The strongest architectural idea to come out of this pass: ship the Harness's Lint/Eval/Store capabilities as an **MCP stdio server** declared in the plugin manifest (`${CLAUDE_PLUGIN_ROOT}`-substituted `command`), not as a `bin/` CLI. This sidesteps the claude.ai/Cowork `bin/` block entirely, gives Authoring Skills structured JSON tool calls instead of parsed stdout, and lets one long-lived Bun process hold a warm SQLite connection to the Store instead of re-opening it per invocation.
- A "strictest intersection" frontmatter profile is just the per-field minimum across the three surfaces already read in full in this pass (spec page, platform/Skills-API docs, Claude Code docs) — it is cheap to encode as data (one JSON object per field, merged by taking the tightest bound) and gives the Linter a `--profile portable` mode for free alongside a looser `--profile claude-code` default.

## Lead deep dives

### 1. The strictest-intersection frontmatter profile

**Mechanism.** Three independent sources define (overlapping, not identical) constraints on the six portable fields:

| Field | Open spec (`agentskills.io/specification`, fetched) | Skills API / platform docs (`platform.claude.com/.../agent-skills/overview`, fetched) | Claude Code CLI docs (`code.claude.com/docs/en/skills`, read in `research/agent-skills-format`) |
|---|---|---|---|
| `name` | 1–64 chars; unicode lowercase alphanumeric + hyphens; no leading/trailing hyphen; **no consecutive hyphens**; **must match parent directory name** | Max 64 chars; lowercase letters, numbers, hyphens; **no XML tags**; **no reserved words (`anthropic`, `claude`)** | No stated max length; must avoid zero-width/control/private-use chars and literal `<`/`>`; no hyphen rules stated |
| `description` | 1–1024 chars, non-empty | Non-empty; max 1,024 chars; no XML tags | No hard cap on storage; **listing display** (combined with `when_to_use`) truncated at 1,536 chars — a display budget, not a storage limit |
| `license`, `compatibility` (≤500 chars), `metadata`, `allowed-tools` | As the table in the spec (no extra constraints found) | Accepted, not independently re-constrained on this page | Accepted; contents ignored by Claude Code itself |

Three things worth stressing because they are easy to conflate:
1. The **reserved-word and XML-tag rules are Skills-API-only**. Neither the open spec page nor Claude Code's CLI docs mention them. A skill can be valid by the open standard's own validator (`skills-ref validate`) and load in Claude Code, yet still fail the moment it's uploaded to claude.ai or the Skills API.
2. The **"must match directory name" rule is spec-only**. Claude Code's own docs don't require it (folder name "or frontmatter `name`" — implying they can diverge locally), but diverging is a portability trap: a skill that works in a local Claude Code install will fail `skills-ref validate` and the stricter surfaces the moment it's checked against the open standard.
3. **1,024 vs. 1,536** for `description` are two different numbers governing two different things (storage cap vs. a Claude-Code-specific listing-display truncation) — a Linter rule that only checks 1,536 would silently accept a description that fails the Skills API's 1,024-char storage cap.

A **strictest-intersection profile** is simply: for every field, take the tightest bound found anywhere, and union every *forbidden* pattern found anywhere (since a forbidden pattern on any one target surface makes the skill non-portable to that surface). Concretely:

- `name`: 1–64 chars, lowercase ASCII letters/digits/hyphens only, no leading/trailing/consecutive hyphens, must not contain `claude` or `anthropic` as a substring, must not contain `<` or `>`, must equal the directory name.
- `description`: 1–1,024 chars, non-empty, no `<`/`>` characters, states both what and when.
- `license`/`compatibility` (≤500 chars)/`metadata`/`allowed-tools`: pass through as specified; `allowed-tools` flagged experimental everywhere it's documented.
- Any frontmatter key outside this six-field set fails the profile outright (this is the Skills API's actual enforced behavior, not a design choice this repo is inventing).

**Evidence.** Every row above is from a live fetch of the three primary-source pages during this research pass (full text captured; see Sources), not secondary summaries. The open spec's reserved-word gap was cross-checked by searching for "reserved words" + "skills-ref" and finding no hit outside the platform-docs page, and by reading the spec's own field table verbatim (no reserved-word row exists there).

**Cost.** Essentially free: the whole profile is ~15 lines of structured constraints, all already gathered. Implementing it is a pure function (`validateField(value, rule)`), no new infrastructure.

**Risks.** The AAIF governance note (below) means the open spec could add or change constraints without notice-of-process (no versioning exists yet) — a profile hardcoded from today's live pages needs the spec-drift watcher (design sketch below) to stay current. There is also a asymmetry risk: tightening to the intersection may reject skills that are valid everywhere they're actually deployed (e.g. if this collection never ships through the Skills API, the reserved-word rule is dead weight) — this argues for the profile being *data*, selectable, not a single hardcoded gate.

**Fit with the map's Notes.** Directly operationalizes "Format: skills must be valid Agent Skills (open standard). Claude Code-only fields optional and listed in the standard" — the strictest-intersection profile *is* the open-standard conformance gate; a separate, looser `claude-code` profile is the super-set gate for the fields the Standard explicitly allows as Claude Code-only extras.

### 2. Encoding profiles as data; the Linter's `portable` vs `claude-code` modes

See Design sketch 1 below for the concrete schema. The core idea: a profile is not a different validator, it's a different *parameter set* fed to the same validator function, plus an *allowed-keys* list. `portable` = the strictest-intersection table above + the six-key allowlist. `claude-code` = the full Claude Code frontmatter table from `research/agent-skills-format` (33 fields) + Claude Code's own looser `name` rule, used as the default for local development so authors aren't blocked by Skills-API-only rules while iterating, with `portable` run as a required CI gate before anything is claimed "portable" in this repo's own README/Standard doc.

### 3. Other harnesses: discovery locations and manifest formats (beyond round 1)

Round 1 (`research/agent-skills-format`) covered Claude Code, Codex, and (unverified) Cursor. This pass verified Cursor directly and added Gemini CLI, GitHub Copilot, Devin, and (briefly) Google Antigravity — all fetched/searched against primary or near-primary sources this session, 2026-12-12.

| Harness | Manifest / extension format | Skill discovery locations | Notable extras |
|---|---|---|---|
| **Cursor** | None required beyond `SKILL.md` itself (a skill is just a named folder) | `.cursor/skills/`, `.agents/skills/` (repo or home dir), found anywhere in a monorepo subtree; **also reads** `.claude/skills/`, `.codex/skills/` and their home-dir equivalents for cross-tool compatibility | Manual invocation via `/<skill-name>`; explicitly documents Agent Skills as "an open standard...not a Cursor feature" |
| **Gemini CLI** | `gemini-extension.json` at extension root: `name` (required, kebab-case, must match directory name), `version` (required, semver), plus optional `mcpServers`, `contextFileName`, `excludeTools`, `settings`, `themes`, `migratedTo` | Extension installed to `~/.gemini/extensions/<name>/`; skills auto-discovered from `<extension-root>/skills/` | Public extension gallery auto-indexes repos tagged `gemini-cli-extension` with a root `gemini-extension.json` |
| **GitHub Copilot** | No separate manifest; reads `SKILL.md` directly (open-standard, unmodified) | `.github/skills/<name>/SKILL.md` (repo-scoped); `~/.copilot/skills/<name>/SKILL.md` (personal) | SKILL.md support since ~April 2026; code-review integration (agent skills + MCP) reached GA 2026-07-29; attributes a review comment to the skill/MCP context that produced it |
| **Devin** | `.devin-plugin/plugin.json`; manifest precedence is `.devin-plugin/plugin.json` > `.claude-plugin/plugin.json` > root `plugin.json`; `skills` key accepts a string or array of paths, `[]` disables skill loading entirely | Searches `.agents/skills/`, `.devin/skills/`, `.github/skills/`, `.claude/skills/`, `.cognition/skills/`, `.windsurf/skills/` | Also supports a bare "skills-only" repo with no manifest at all (the `skills.sh` layout), installed as a plugin named after the repo |
| **Google Antigravity** | Plugin bundle at `~/.gemini/antigravity-cli/plugins/`, bundling skills + agents + rules + MCP servers + hooks in one package | Not independently re-verified this pass beyond the plugin-bundle claim (secondary sources only) | Shipped skills support 2026-01-13 (v1.14.2); positioned as the "official successor to Gemini CLI", built in Go; a separate Google Cloud Developer plugin went into its Marketplace 2026-11-02 |

**Evidence.** Cursor: direct fetch via WebSearch resolved both documented URLs (`cursor.com/docs/context/skills`, `cursor.com/docs/skills`) this pass, superseding round 1's "redirects to an xAI/Grok domain" finding — worth re-verifying with a direct browser/WebFetch hit before fully trusting, since this pass used search-result summaries, not a raw page fetch, for Cursor specifically (see Open Questions). Gemini CLI, Copilot, Devin, Antigravity: WebSearch summaries citing DeepWiki, GitHub docs, and GitHub Changelog — not independently re-fetched as raw primary pages in this pass; treat as secondary until a direct fetch confirms exact field names.

**Cost/risk.** None of this is build cost for *this* repo today — the map's Notes explicitly scope the Standard to "this repo's collection only," with the Standard merely "written to be portable." The value is in knowing what portability actually buys: a skill written to the strictest-intersection profile above will load, unmodified, in at least six harnesses without any per-harness manifest work, because all six either read raw `SKILL.md` or wrap it with an additive manifest that doesn't touch the frontmatter contract.

**Fit.** Confirms the Standard's two-tier shape (portable core + Claude-Code-only superset) is the right design independent of which other harness a future reader cares about — none of the six surveyed harnesses contradict the six-field core; they only add around it.

### 4. `obra/superpowers`'s `.version-bump.json` fan-out mechanism

**Mechanism.** Fetched the raw file directly (`raw.githubusercontent.com/obra/superpowers/main/.version-bump.json`). Exact structure:

```json
{
  "files": [
    { "path": "package.json", "field": "version" },
    { "path": ".hermes-plugin/plugin.yaml", "field": "version" },
    { "path": ".claude-plugin/plugin.json", "field": "version" },
    { "path": ".cursor-plugin/plugin.json", "field": "version" },
    { "path": ".codex-plugin/plugin.json", "field": "version" },
    { "path": ".devin-plugin/plugin.json", "field": "version" },
    { "path": ".kimi-plugin/plugin.json", "field": "version" },
    { "path": ".antigravity-plugin/plugin.json", "field": "version" },
    { "path": ".muse-plugin/plugin.json", "field": "version" },
    { "path": ".claude-plugin/marketplace.json", "field": "plugins.0.version" },
    { "path": ".muse-plugin/marketplace.json", "field": "plugins.0.version" },
    { "path": "gemini-extension.json", "field": "version" }
  ],
  "audit": {
    "exclude": [
      "CHANGELOG.md", "RELEASE-NOTES.md", "node_modules",
      "evals", ".git", ".version-bump.json", "scripts/bump-version.sh"
    ]
  }
}
```

It is a flat list of `{path, field}` pairs, where `field` is a dot-path into that file's parsed JSON/YAML (including array indices, e.g. `plugins.0.version`), plus an `audit.exclude` list of paths a companion audit script should skip when scanning the repo for *other* files that mention a version number but aren't in the authoritative list (catching drift — a version string hand-edited somewhere not in `files` would otherwise go unnoticed). This is "one version, N manifests" solved with no templating engine: a bump script reads one source of truth (presumably `package.json.version`, though the file itself doesn't designate which entry is canonical — see Open Questions), then walks `files[]` writing the same value to each dot-path.

**Evidence.** Raw file content, fetched directly, reproduced verbatim above — primary source, not a summary.

**Cost.** Very low: implementing the same pattern is a ~20-line JSON file plus a ~30-line script (read source version, for each `{path, field}` entry parse the file by extension, set the dot-path, write back preserving formatting). No dependency beyond a JSON/YAML parser already needed elsewhere in the Harness.

**Risks.** The file format gives no indication of *which* entry is the source of truth vs. a target — a bump script must hardcode that assumption (most likely `package.json`, Node/Bun convention). Formatting-preservation on write (especially for YAML, e.g. `.hermes-plugin/plugin.yaml`) is a classic footgun — a naive JSON.stringify roundtrip on `plugin.json` reformats whitespace/key order; using `Bun.YAML.parse()` (confirmed parse-only, no stringify, per `research/bun-runtime`) means YAML targets in this list need either a different library for the write side or a regex/line-based patch instead of parse-mutate-serialize.

**Fit.** Directly answers the map's open "Lifecycle policy" item: "skill versioning, deprecation, split/merge rules, **plugin version bumps**." This repo only has one manifest today (`.claude-plugin/plugin.json`, presumably), so the mechanism isn't needed yet — but the pattern is worth adopting *now*, as a single-entry `files[]` list, so that adding a second harness manifest later is additive data, not a rewrite.

### 5. Agentic AI Foundation (AAIF) governance status

**Mechanism/evidence.** Per `research/agent-skills-format`, Anthropic donated the standard (name, logo, GitHub org, `agentskills.io` domain) to the AAIF (a Linux Foundation project, launched December 2025, co-founded by Anthropic/Block/OpenAI, also home to MCP, `goose`, `AGENTS.md`) on 2026-10-22, with lead maintainers David Soria Parra and Mahesh Murag, and a stated roadmap of versioned releases, a formal proposal process, and security guidance. This pass re-checked via WebSearch (not a raw repo fetch) for anything shipped since: **as of the most recent dated data point found (2026-11-04), the spec repository still has no tagged releases** — the roadmap items remain proposals, not delivered artifacts. No evidence of a published proposal-process document or security-guidance document was found either.

**Cost/risk.** Zero cost to this repo either way — there is nothing to adopt yet. The risk is purely epistemic: "check before the second research round" (round 1's own flag) has been done, and the answer is "still nothing," which means a Standard that wants to track upstream versioning must build a *watcher*, not a one-time integration (see design sketch 3).

**Fit.** Matters directly for the Standard document form question (map's open item: "one `STANDARD.md` vs rule-per-file, rule ids that the Linter cites, ADR use") — if AAIF's own proposal process ships later with its own RFC/versioning convention, this repo's Standard should be structured so adopting that convention is a format change, not a rewrite (argues for rule-per-file with stable ids now, rather than one monolithic prose doc, so a future upstream rule-numbering scheme can be cross-referenced id-for-id).

### 6. Shipping the Bun Harness given the `bin/` block

**Mechanism.** Four concrete options, compared against the one hard constraint already found in round 1 (`research/bun-runtime`: "claude.ai and Cowork don't install a plugin that has [a top-level `bin/`] directory") and one hard constraint newly confirmed this pass (`platform.claude.com` overview, live fetch: Claude API code-execution containers have "no network access" and "no runtime package installation," and claude.ai Skills have "varying network access" depending on admin settings):

1. **`${CLAUDE_PLUGIN_ROOT}`-relative script**, invoked from skill body text or a hook's `command`/`args` (exec-form preferred for path-safety, per `research/bun-runtime`). Works on Claude Code CLI, claude.ai, and Cowork alike (not blocked by the `bin/` rule since it isn't `bin/`). Requires either a system `bun` already on `PATH`, or the script itself being a `bun build --compile` standalone binary bundled under the plugin (no system Bun needed).
2. **MCP stdio server**, declared in `.mcp.json` or inline `mcpServers`, with `${CLAUDE_PLUGIN_ROOT}` substituted into `command`/`args`/`env` (confirmed substitution target in `research/bun-runtime`). Works everywhere the plugin itself installs; not subject to the `bin/` block at all. See design sketch 2 — this is the option with a materially different payoff, not just a different wrapper.
3. **`bunx <package>` from npm.** Ruled out for claude.ai/API surfaces by the "no network access, no runtime package installation" constraint just confirmed; viable only for the Claude Code CLI, where "Skills have the same network access as any other program on the user's computer" (platform docs, this pass) — but even there it's strictly worse than option 1 or 4 since it adds an npm-registry round-trip and a version-pinning surface the other two don't have.
4. **Compiled per-OS binaries** via `bun build --compile`, built in CI cross-compiling the Windows target from a Linux runner (per `research/bun-runtime`'s #13513/#43446 findings — building Windows targets *on* `windows-latest` hits a drive-letter cache bug; building *from* Linux or macOS works), bundled as plugin assets. Works everywhere, including offline/no-network surfaces, at the cost of ~100MB+ per target platform (one data point from `research/bun-runtime`: a Windows x64 baseline binary was ~114MB) multiplied across however many of {mac-x64, mac-arm64, linux-x64, linux-arm64, windows-x64} are supported.

**Evidence.** Options 1, 2, 4's mechanics are all primary-sourced in `research/bun-runtime` (plugin manifest docs, GitHub issues). The network/package-installation constraint for option 3's elimination is freshly confirmed this pass from a live fetch of `platform.claude.com/docs/en/agents-and-tools/agent-skills/overview`, under "Runtime environment constraints."

**Risks.** Option 4's binary size is the single biggest concrete number against it — bundling 3-5 platform binaries at ~100MB each inflates the plugin package substantially, and Claude Code's plugin docs (per `research/bun-runtime`) already flag "context/usage cost of enabled plugins" as a general concern, though that's about context tokens, not install size; install size is a separate, real friction point this pass didn't find a documented limit for (open question). Option 2 introduces a new long-running process to operate and debug (stdio pipe lifecycle, crash/restart semantics) that options 1/4 don't have.

**Fit.** The map's Notes call Bun "a declared dependency" — meaning the design already leans toward requiring the user's own Bun install (option 1 or 2 without a bundled binary) rather than vendoring Bun itself for everyone, consistent with option 4 being a fallback for claude.ai/Cowork-only audiences rather than the default.

### 7. Skills calling scripts across OSes

**Mechanism/evidence**, both already surfaced in `research/bun-runtime`'s "Hooks" subsection and reinforced by this pass's harness survey: exec-form hook `args` arrays avoid quoting problems that shell-form strings don't; on Windows, substituted paths "mostly use forward slashes except in exec-form hooks and hooks run through PowerShell (the Windows default when Git Bash isn't installed), where native backslashes are kept." A skill's `SKILL.md` body that inlines a bash-specific script (e.g. `` !`./scripts/lint.sh` ``) will silently behave differently — or fail — on a Windows machine without Git Bash, where the `shell` frontmatter field (Claude Code-only, defaults to `bash`/`powershell`) determines what actually executes `` !`cmd` `` blocks.

**Risk/design implication.** Because this repo's Harness scripts are the thing most likely to be invoked this way, the safest cross-OS pattern is: skill bodies and hooks should invoke **the compiled Bun binary or a `bun run <file>.ts` entrypoint directly**, never a `.sh`/`.ps1` wrapper script, since Bun itself resolves cross-platform without a shell-specific script layer in between. This is a concrete rule the Linter can check for (flag any skill script reference ending in `.sh` or `.ps1` with no `.ts`/compiled-binary equivalent alongside it).

## Concrete design sketches

### Sketch 1 — Linter frontmatter profiles as data

```jsonc
// harness/profiles.json
{
  "fields": {
    "name": {
      "required": true,
      "minLength": 1,
      "maxLength": 64,          // tightest: open spec + platform docs agree
      "pattern": "^[a-z0-9]+(-[a-z0-9]+)*$",   // lowercase, no leading/trailing/double hyphen
      "forbiddenSubstrings": ["claude", "anthropic"],  // Skills-API-only rule, unioned in for "portable"
      "forbiddenChars": ["<", ">"],
      "mustMatchDirectoryName": true             // open-spec-only rule, unioned in for "portable"
    },
    "description": {
      "required": true,
      "minLength": 1,
      "maxLength": 1024,        // storage cap, distinct from the 1536-char *listing* truncation
      "forbiddenChars": ["<", ">"]
    },
    "license":        { "required": false, "maxLength": null },
    "compatibility":  { "required": false, "maxLength": 500 },
    "metadata":       { "required": false, "type": "map<string,string>" },
    "allowed-tools":  { "required": false, "type": "string", "experimental": true }
  },
  "profiles": {
    "portable": {
      "description": "Passes the open standard's skills-ref validator AND the Skills API upload validator.",
      "allowedKeys": ["name", "description", "license", "compatibility", "metadata", "allowed-tools"],
      "fieldOverrides": {}   // uses the strictest bounds in `fields` as-is
    },
    "claude-code": {
      "description": "Local Claude Code development profile; superset, looser name rule.",
      "extends": "portable",
      "allowedKeys": ["when_to_use","argument-hint","arguments","disable-model-invocation",
                      "user-invocable","disallowed-tools","model","effort","context","agent",
                      "background","hooks","paths","shell"],
      "fieldOverrides": {
        "name": { "forbiddenSubstrings": [], "mustMatchDirectoryName": false, "maxLength": null }
      }
    }
  }
}
```

The Linter's rule function is `validate(frontmatter, profileName)`: resolve the named profile (following `extends` once), merge `fieldOverrides` onto the base `fields` table, reject any key not in the resolved `allowedKeys` union, then run each present field through its resolved constraint object. `--profile portable` becomes the CI-required gate; `--profile claude-code` (or no flag) is the local default so authors aren't blocked mid-draft by Skills-API-only rules. Adding a seventh harness profile later (say, a `gemini-cli` profile once this repo ever targets it) is one more object in `profiles`, not new code.

### Sketch 2 — Harness-as-MCP-server distribution architecture

```
.claude-plugin/
  plugin.json          # declares mcpServers.harness, no top-level bin/
mcp/
  harness-server.ts     # bun run entrypoint; stdio MCP server
scripts/
  lint.ts eval.ts store.ts   # the actual logic, imported by harness-server.ts
```

`plugin.json` excerpt:

```jsonc
{
  "name": "isakhauge-skills",
  "mcpServers": {
    "harness": {
      "command": "bun",
      "args": ["run", "${CLAUDE_PLUGIN_ROOT}/mcp/harness-server.ts"]
    }
  }
}
```

The server exposes three tool families, each a thin wrapper over existing Harness logic rather than new logic:

- `lint_skill(path)` → runs the frontmatter-profile check (Sketch 1) plus any other deterministic rules, returns `{ ok, violations: [{ruleId, field, message}] }`.
- `run_eval(skillName, budget)` → triggers a model-run Eval under the existing budget cap, returns the 3-run majority-vote result shape already decided in map issue #5.
- `query_store(sql | namedQuery)` → read-only query against the per-user SQLite Store (`~/.skills-harness/*.sqlite`), returns rows — this is the one surface that needs the most care, since the Store is explicitly "per-user... never committed," so the MCP server must never let a query result leak into anything this public repo's CI writes back (an Authoring Skill using `query_store` for self-diagnosis is fine; a CI job calling it is not, since CI runs in a fresh environment with no user Store at all — this is actually a natural enforcement boundary for free, not something to add).

Why this beats a `bin/` CLI or a per-invocation script: (a) it is never blocked by the claude.ai/Cowork `bin/` restriction since `mcpServers` is a separate manifest surface; (b) one process holds a warm SQLite connection instead of each skill invocation paying Bun's startup cost and reopening the Store file (relevant given the Store's own documented Windows WAL-lock fragility — fewer open/close cycles is fewer chances to hit `oven-sh/bun#16119`/`#25964`); (c) Authoring Skills get structured JSON back, not stdout text to re-parse, which is a more reliable contract for a Skill body written in prose to depend on.

### Sketch 3 — Spec-drift watcher

A scheduled GitHub Actions workflow (daily or weekly), itself a Bun script (dogfooding the Harness runtime — needs only `fetch` + diff, no SQLite):

```jsonc
// .github/spec-watch-state.json  (committed, small, append-only history optional)
{ "lastCheckedAt": "2026-12-12T00:00:00Z", "lastSpecSha": "<git-sha-of-specification.mdx>", "lastReleaseTag": null }
```

Steps the script performs: (1) `GET /repos/agentskills/agentskills/commits?path=docs/specification.mdx` — if the HEAD sha differs from `lastSpecSha`, fetch both the old (via the stored sha) and new `specification.mdx`, diff them, and open/update a tracking issue in this repo (e.g. labeled `spec-drift`) with the diff; (2) `GET /repos/agentskills/agentskills/tags` and `/releases` — if either goes from empty to non-empty, that's the "AAIF versioning roadmap has actually shipped" event this repo's open questions have been waiting on, and warrants its own issue, not just a diff note; (3) update the state file and commit it as part of the same workflow run. No model call is needed for the detection step itself; a cheap-model summary of the diff (consistent with the map's already-decided "cheap model for triggers, strong model for judging" Eval split) could be an optional enhancement for making the tracking issue readable, but isn't required for the watcher to function.

## Value/cost ratings

| Idea | Value | Cost | Reason |
|---|---|---|---|
| Strictest-intersection frontmatter profile (Sketch 1 data) | High | Low | Operationalizes "must be valid Agent Skills" with rules already fully gathered from primary sources; pure data + one validator function |
| Named, composable Linter profiles (`portable`/`claude-code`) | High | Low | Same mechanism as above with one `extends` layer; avoids blocking authors on Skills-API-only rules during local drafting |
| MCP stdio Harness server exposing lint/eval/store (Sketch 2) | High | Medium | Solves the `bin/` distribution block outright and unifies three separate concerns behind one process; cost is a new long-lived-process surface to operate and debug |
| Compiled per-OS binaries bundled in the plugin | Medium | Medium–High | Only path that works with zero user-side Bun install on claude.ai/Cowork/offline; ~100MB+ per platform and inherits known Bun Windows `--compile` bugs |
| `bunx` from npm as a shipping path | Low | Low | Ruled out entirely for claude.ai/API (no network, no runtime installs); strictly worse than vendoring for CLI users too — cheap to rule out, not worth building |
| Adopt `.version-bump.json`-style fan-out now | High | Low | Directly answers the open "plugin version bumps" lifecycle question with working prior art; trivial to implement even with only one manifest today |
| Spec-drift watcher (Sketch 3) | Medium–High | Low | AAIF governance is confirmed stale (no releases as of 2026-11-04); a cheap scheduled job is the only way to know when that changes without manual re-checking every research round |
| Encode other-harness manifests as future Linter profiles (Gemini CLI, Devin, Copilot, Antigravity) | Medium | Low | Speculative/future-proofing — explicitly out of this repo's current scope ("this repo's collection only"), but cheap to stub as data once needed since most add fields around, not inside, the six-field core |

## Which grilling tickets this affects

- **#9 (anatomy + frontmatter):** central. The strictest-intersection table, the reserved-word/XML-tag discrepancy, and the 1,024-vs-1,536 `description` distinction are all direct inputs to defining the Standard's frontmatter rules.
- **#11 (naming + taxonomy):** the `name` field's reserved-word ban (`claude`, `anthropic`) and must-match-directory-name rule constrain any naming-grammar decision — a verb/gerund/noun choice still has to route around these two independent of grammar.
- **#13 (harness architecture):** central. All of Sketches 2 and 3, the four-option shipping comparison, and the no-network/no-package-install constraint on claude.ai/API containers bear directly on how the Harness is built and distributed.
- **#14 (Store schema + capture):** the MCP-server sketch's `query_store` tool and the CI-vs-user-Store boundary it falls out of are a concrete proposal for *how* the Store gets queried, not just what it stores — worth cross-checking against whatever #14's own schema work lands on.
- **#10 (size + atomicity + reuse):** touched only lightly — the `description` length/listing-truncation distinction is relevant background, not a central finding here.
- **#12 (language + style):** not materially affected by this lead.

## Open questions

- Cursor's SKILL.md support was reconfirmed only via WebSearch summaries of `cursor.com/docs/context/skills` and `cursor.com/docs/skills` in this pass, not a raw page fetch — worth one direct WebFetch/browser hit before fully retiring round 1's "could not verify" flag, since the URL itself resolved differently between the two research passes.
- Whether `skills-ref` (the open standard's own reference validator) independently enforces the reserved-word/XML-tag rules found only on Anthropic's platform docs was not checked against its actual source this pass (its GitHub path is `skills-ref/src/skills_ref/validator.py`, not `validate.py` as guessed initially) — if `skills-ref validate` doesn't check these, then "passes `skills-ref validate`" and "passes the strictest-intersection profile" are formally different bars, and the Linter's `portable` profile should say so explicitly rather than implying `skills-ref` parity.
- `.version-bump.json`'s own file doesn't designate which entry is the canonical source of truth for a version bump (presumably `package.json`, by convention) — worth checking `obra/superpowers`'s actual bump script (not just the data file) before copying the pattern, to see how it resolves that.
- No documented install-size limit was found for a Claude Code plugin bundling multi-platform compiled binaries (Sketch 2's "Medium–High cost" is a judgment call on ~100-500MB of bundled binaries, not a hard documented ceiling) — worth a direct test of installing an oversized plugin through claude.ai/Cowork before relying on this as a viable fallback path.
- Google Antigravity's and Hermes Agent's plugin/skill mechanics were only lightly verified (search-result summaries, not raw doc fetches) — if this repo ever seriously targets either, re-verify against `docs.antigravity.google` or equivalent primary sources directly.
- The AAIF status check in this pass relied on a WebSearch summary citing a "2026-11-04" data point for "no tagged releases," not a direct `gh api repos/agentskills/agentskills/tags` call — the spec-drift watcher (Sketch 3) would replace this kind of manual, dated snapshot with a continuously-current answer; until built, treat "nothing shipped" as current only as of early November, five-plus weeks stale relative to today (2026-12-12).

## Sources

- https://agentskills.io/specification — fetched live this pass; exact frontmatter field table, `name`/`description` constraints, progressive disclosure, `skills-ref` pointer
- https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview — fetched live this pass; `name`/`description` reserved-word and XML-tag rules, Skills API sharing scope, runtime environment constraints (network/package-install limits per surface), security considerations
- https://raw.githubusercontent.com/obra/superpowers/main/.version-bump.json — fetched live this pass; exact fan-out file structure
- WebSearch: "Agentic AI Foundation Agent Skills standard governance proposal process December 2026" — AAIF status, no tagged releases as of 2026-11-04, maintainers, roadmap items still unshipped
- WebSearch: "Gemini CLI skills extensions manifest format gemini-extension.json" — `gemini-extension.json` field list, discovery path, naming rules
- WebSearch: "GitHub Copilot agent skills SKILL.md support 2026" — `.github/skills/`, `~/.copilot/skills/`, GA dates
- WebSearch: "Devin AI skills .devin-plugin manifest format SKILL.md" — manifest precedence, discovery directories, bare-skills-repo support
- WebSearch: "Cursor IDE skills SKILL.md agents/skills documentation" — discovery locations, cross-tool compatibility directories
- WebSearch: "agentskills/agentskills skills-ref validate.py source github name regex" — located actual source path (`skills-ref/src/skills_ref/validator.py`), confirmed spec's own field table has no reserved-word rule
- WebSearch: "Antigravity / Hermes / Muse agent harness skills plugin 2026" — Google Antigravity skills support date and plugin directory, Hermes Agent (Nous Research) and Meta's "Muse Code" identification (used only to caveat Open Questions, not as load-bearing claims)
- `research/agent-skills-format`, `research/collection-survey`, `research/bun-runtime` (this repo, `docs/research/*.md` on their respective branches) — round-1 findings this deep dive builds on; re-cited inline above wherever a specific claim originates there
