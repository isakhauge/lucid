# Research: Bun as the Harness runtime

Ticket: isakhauge/skills#8. Parent map: isakhauge/skills#1.

Question: is Bun a sound runtime for the Harness, and how should it be shipped with a Claude Code plugin?

Local check: `bun --version` reports `1.4.5` is installed on the research machine. Bun 1.4 shipped 2026-08-20.

## Summary

Bun is sound for the Harness as a *declared dependency* the user installs once, not as something the plugin can silently vendor for everyone. The pieces the Harness needs — `bun:sqlite`, `bun test`, and `bun build --compile` — are all real and documented, but each has sharp edges concentrated on **Windows**: SQLite WAL-mode file locking on close, `--compile` cache/extraction failures on `windows-latest` CI runners, and compiled-binary module resolution. None of these are fatal, but they mean "Bun on Windows" needs explicit handling, not an assumption that it behaves like Linux/macOS.

The most consequential finding is that Bun now ships **native `Bun.YAML.parse()` and `Bun.markdown.*`** APIs (stable-ish YAML since 1.4, markdown explicitly marked unstable) — this changes the "which markdown/YAML library" question from "pick an npm package" to "use the built-in unless a feature is missing," which materially reduces the Harness's dependency surface.

For distribution: a Claude Code plugin can ship a `bin/` directory that's added to the Bash tool's `PATH`, but **claude.ai and Cowork refuse to install any plugin that has a top-level `bin/` directory at all** — a hard constraint for anyone who wants this plugin synced through claude.ai, not just a CLI caveat.

## bun:sqlite

`bun:sqlite` is Bun's built-in, synchronous SQLite driver (API modeled on `better-sqlite3`), imported as `import { Database } from "bun:sqlite"`. [Source: bun.sh/docs/api/sqlite]

- **Features present**: prepared statements (`db.query()` cached, `db.prepare()` uncached), named/positional parameters, transactions (`db.transaction()`, with `.deferred()/.immediate()/.exclusive()` variants and automatic savepoints for nested calls), `bigint`/`safeIntegers`, `query.as(Class)` row mapping, user-defined SQL functions/aggregates/window functions in JS, update hooks (`onInsert/onUpdate/onDelete`), and `serialize()/deserialize()/loadExtension()`.
- **WAL mode**: supported via plain `PRAGMA journal_mode = WAL;` — there is no dedicated Bun API for it, it's just SQLite's own pragma. Bun's docs recommend WAL for multi-reader/single-writer workloads and note `PRAGMA synchronous = NORMAL;` as the companion tuning pragma (faster commits, small durability trade-off on power loss). [Source: bun.sh/docs/api/sqlite]
- **Migrations**: **not documented by Bun at all.** The official page doesn't mention a migration API; everything beyond raw `db.run()` + `PRAGMA user_version` is a community convention (e.g. the `bun-sqlite-migrations` npm package, or hand-rolled `schema_migrations` tables). This is a build choice the Harness has to make itself, not something Bun provides.
- **FTS5**: Bun's docs don't mention FTS5 either. FTS5 is ordinary SQLite SQL (`CREATE VIRTUAL TABLE ... USING fts5(...)`, `MATCH`, `bm25()`), so it works through `bun:sqlite` exactly like any other SQL — *if* the linked SQLite build was compiled with FTS5. No open `oven-sh/bun` issue was found reporting "no such module: fts5", which is a decent signal it's compiled in, but this is not confirmed by official docs and should be smoke-tested before relying on it for the Store's self-diagnosis features.
- **Platform split that matters for the Store (`~/.skills-harness/*.sqlite`, per-user, never committed)**:
  - **Linux & Windows**: Bun statically links its *own* bundled SQLite build.
  - **macOS**: Bun uses **Apple's system SQLite**, which doesn't support loadable extensions by default; `Database.setCustomSQLite(path)` is required to point at a vanilla build (e.g. Homebrew's) before loading extensions. [Source: bun.sh/docs/api/sqlite]
  - **WAL sidecar files (`-wal`/`-shm`) on close()**: persist on macOS (Apple's SQLite build), but Linux/Windows normally clean them up. Cross-platform cleanup requires `db.fileControl(constants.SQLITE_FCNTL_PERSIST_WAL, 0)` plus `PRAGMA wal_checkpoint(TRUNCATE);` before `close()`. [Source: bun.sh/docs/api/sqlite]
- **Known Windows problems (GitHub issues, `oven-sh/bun`)**:
  - [#16119](https://github.com/oven-sh/bun/issues/16119) — `SQLiteError: database is locked` on Windows. Opened Jan 2025, **closed "not planned" Nov 2026** for lack of a minimal repro; no workaround on record. This is a real, unresolved risk class, just not one anyone has pinned down with a reproducible case.
  - [#25964](https://github.com/oven-sh/bun/issues/25964) — SQLite db file can't be deleted on Windows after `close()` under WAL mode; described as Windows-specific SQLite behavior with no Bun-side workaround.
  - [#5417](https://github.com/oven-sh/bun/issues/5417) — `bun:sqlite` can't open a path containing a `~` (tilde) on Windows/WSL; closed "not planned." Relevant because `~/.skills-harness/` is exactly the kind of path a naive implementation might pass through unexpanded — expand `~` to an absolute path in Harness code regardless of platform.
  - [#18456](https://github.com/oven-sh/bun/issues/18456) — binding statement values by position vs. by name gives different (erroring) outcomes; not confirmed Windows-only but worth a regression test either way.

## Testing

`bun test` is a built-in, Jest-compatible runner (`describe`, `test`, `expect` from `bun:test`). [Source: bun.sh/docs/cli/test]

- Lifecycle hooks (`beforeAll/beforeEach/afterEach/afterAll`, plus `aroundEach/aroundAll`), modifiers (`test.concurrent`, `test.serial`/`test.sequential`, `test.failing`, `.each`), mocks (`mock()` or `jest.fn()`), snapshots (`toMatchSnapshot()`, `-u` to update).
- DOM testing via `--environment node|jsdom|happy-dom`, compatible with HappyDOM/DOM Testing Library/React Testing Library.
- Coverage: `--coverage`, `--coverage-reporter text|lcov`, `--coverage-dir`.
- CI-relevant flags directly useful for the Harness's "Linter (deterministic) + Evals (model-run, budget-capped)" split:
  - `--reporter=junit --reporter-outfile=./bun.xml` for non-GitHub CI consumers.
  - `--bail[=N]` fail-fast, `--check` type-checks before running (runs nothing on type errors).
  - `--retry N` / `--rerun-each N` for flakiness, overridable per test with `{ retry: N }` — relevant if model-run Evals are inherently non-deterministic.
  - `--parallel`, `--no-isolate` (share module evaluation across files when safe), `--shard=i/n` + `--timings`/`--update-timings` for splitting a suite across CI machines.
  - `--concurrent` / `--max-concurrency` (default 20).
  - `bunfig.toml` can set `[test] retry = 3` globally.
  - Setting `CLAUDECODE=1`, `REPL_ID=1`, or `AGENT=1` switches output to a terse "failures + summary" mode aimed at agentic callers — directly useful if the Harness's own CI runs under Claude Code or another agent.
- Bun 1.4 (Aug 2026) specifically called out stability fixes to `--isolate` (leaked fake timers, leaked subprocesses, a GC crash between files), implying `--isolate`/`--parallel` were rough before 1.4 — pin to 1.4+ if using them. [Source: bun.sh/blog/bun-v1.4]
- On GitHub Actions: install with `oven-sh/setup-bun@v2`, Bun auto-detects the CI environment and emits annotations; no extra flags needed. [Source: bun.sh/docs/cli/test]

## Single-binary builds (`bun build --compile`)

`bun build --compile` embeds a script and its dependencies into one executable. Cross-compilation is driven by `--target`, and **Bun can cross-compile to any of its targets from any host — no Docker, no target OS needed.** [Source: search results citing bun.com/docs/bundler/executables; the canonical docs URL returned HTTP 404 at research time — re-verify the live URL before citing further, see Risks]

- **Target matrix** (`CompileTarget` values): `bun-darwin-x64`, `bun-darwin-arm64`, `bun-linux-x64`, `bun-linux-arm64`, `bun-linux-x64-musl`, `bun-linux-arm64-musl`, `bun-windows-x64`, `bun-windows-arm64` — i.e. all three OSes, both common architectures, plus musl variants for Alpine-style Linux.
- **Bun 1.4 additions**: `--asset` to embed files/directories (readable at runtime via `node:fs` under `/$bunfs/`), `--compile --target=browser` for a single self-contained HTML file, and `--bytecode --format=esm` (bytecode compilation previously forced CommonJS output). [Source: bun.sh/blog/bun-v1.4]
- **Known Windows-specific breakage (GitHub issues)**:
  - [#13513](https://github.com/oven-sh/bun/issues/13513) — `--target=bun-windows-x64-baseline` builds succeed on `windows-latest` GitHub Actions runners but **caching fails** ("Failed to move cross-compiled bun binary into cache directory"). Root cause per maintainer: the project checkout and Bun's cache directory land on different drives (`D:\` vs `C:\`) on hosted Windows runners. Closed as a duplicate of #11198. Workarounds on record: cross-compile the Windows target from a Linux runner instead of a Windows one, or move the repo onto `C:` drive. **This is the single most actionable Windows-CI finding** — if the Harness ever builds a Windows target in CI, build it from `ubuntu-latest`, not `windows-latest`.
  - [#43446](https://github.com/oven-sh/bun/issues/43446) — building `bun-windows-x64-baseline` fails to extract the downloaded runtime *locally on a Windows x64 host*, while cross-compiling the same target from macOS arm64 succeeds and produces a valid ~114 MB exe. Reinforces: don't build Windows targets *from* Windows.
  - [#27058](https://github.com/oven-sh/bun/issues/27058) — regression in Bun 1.3.4–1.3.9 (fixed by behavior change, not a version bump): compiled executables that extract code/`node_modules` to disk at runtime couldn't resolve external packages ("Cannot find package 'x'"). Closed "not planned"; the real fix is the `--compile-autoload-package-json` flag (or `compile: { autoloadPackageJson: true }` in bunfig), which the maintainer says should have been the default. **Action item**: if the Harness CLI is compiled with `--compile` and dynamically requires packages at runtime, set this flag explicitly rather than relying on default behavior, since the maintainer called the "enabled by default" state a bug they removed.
  - [#20109](https://github.com/oven-sh/bun/issues/20109) / [#10574](https://github.com/oven-sh/bun/issues/10574) — code-signing a Windows-compiled Bun executable breaks it. Relevant if the Harness binary is ever signed for distribution.
  - [#10344](https://github.com/oven-sh/bun/issues/10344) — crash compiling with embedded binary files plus `--minify --sourcemap` on Windows.
- **Binary size**: one data point from #43446 — a baseline Windows x64 compiled executable was ~114 MB. Single binaries are not small; this matters if the plugin ever considers vendoring a prebuilt binary instead of requiring the user's own Bun install.

## Shipping with a Claude Code plugin

Current plugin manifest (`plugin.json`) and component model, per `code.claude.com/docs/en/plugins-reference` (redirect target of `docs.claude.com/en/docs/claude-code/plugins-reference`):

- **`bin/` directory**: files here are put on the Bash tool's `PATH` while the plugin is enabled, so Claude can run them as bare commands. **Critically: "claude.ai and Cowork don't install a plugin that has this directory"** — a top-level `bin/` is an all-or-nothing blocker for those distribution channels, not just a CLI-only feature. If the Harness plugin needs to work when synced from claude.ai/Cowork as well as the Claude Code CLI, a `bin/`-based CLI is a non-starter for that audience; scripts called from `hooks/` or skill content (via `${CLAUDE_PLUGIN_ROOT}`) don't have this restriction.
- **`${CLAUDE_PLUGIN_ROOT}`**: resolves to the absolute path of the plugin's *installed* version. Substituted inline in hook `command`/`args`, MCP server `command`/`args`/`env` (stdio servers), LSP server fields, and anywhere in skill/command/agent Markdown body text. It is **not** present in the environment of commands Claude runs via the Bash tool itself (main session or subagent) — only in the dedicated component processes (hooks, MCP stdio servers, LSP servers get it exported; skill/command/agent content gets it substituted inline, not exported as an env var). It changes on every plugin update, so nothing should persist state there — use `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins/data/<id>/`, kept across updates) for that instead.
- **Hooks**: exec-form (`args` array) is preferred for passing `${CLAUDE_PLUGIN_ROOT}`-derived paths as single arguments without quoting problems; shell-form needs the path double-quoted. On Windows, substituted paths mostly use forward slashes except in exec-form hooks and hooks run through PowerShell (the Windows default when Git Bash isn't installed), where native backslashes are kept — a real cross-platform-scripting gotcha for a Harness that ships hook scripts calling a Bun binary.
- **MCP servers**: a plugin can declare `mcpServers` inline or via `.mcp.json`, with `${CLAUDE_PLUGIN_ROOT}` substituted into `command`/`args`/`env` for stdio servers. This is a clean way to ship a Bun-based long-running process (e.g. a Store query server) without touching `bin/` or its claude.ai/Cowork restriction.
- **Skills calling scripts**: skills reference `${CLAUDE_PLUGIN_ROOT}/scripts/...` directly in their Markdown body (substituted inline, not exported as env var), then presumably invoke it via the Bash tool. This path is unaffected by the `bin/` restriction since it's not the `bin/` directory.
- **Practical shipping options for the Harness CLI**, in order of distribution-compatibility: (1) a script under e.g. `scripts/` invoked from skill content or hooks via `${CLAUDE_PLUGIN_ROOT}` — works everywhere; (2) an MCP stdio server — works everywhere, good for long-lived processes; (3) `bin/` — works for Claude Code CLI only, blocks claude.ai/Cowork installs entirely. None of these ship Bun itself; all assume the user's environment already has `bun` on `PATH` (a declared dependency, consistent with the map's "Bun is the tool language (a declared dependency)" framing) or that the script is a `bun build --compile` standalone binary bundled under `${CLAUDE_PLUGIN_ROOT}` that doesn't need a system Bun at all.
- **Install friction for users without Bun**: not directly documented by Claude Code's plugin docs (out of scope for that reference). The practical options are (a) require Bun as a stated prerequisite and fail fast with a clear error/install pointer if absent, or (b) ship a `bun build --compile` standalone binary per platform inside the plugin so the end user never needs Bun installed at all — at the cost of ~100 MB+ per platform binary (see size note above) and the Windows `--compile` risks already listed.

## Libraries

- **Markdown & YAML now have first-class built-ins in Bun itself**, which changes the library question:
  - **`Bun.YAML.parse()`** (via `import { YAML } from "bun"`): Rust-based parser passing the official YAML test suite, implements YAML 1.2. Supports multi-document input (`---`-separated, returns an array), anchors/aliases (including cyclic objects from `parse()`, though not through module imports), core tags (`!!str/!!int/!!float/!!bool/!!null`), `%YAML`/`%TAG` directives. `.yaml` files can be `import`ed/`require`d directly as modules (default + named exports per top-level key), with dynamic-import support and `bun build` compiling YAML to a module at build time (enables tree-shaking of unused keys). Bun 1.4 changed boolean parsing to strict YAML 1.2 (`yes/no/on/off` are now strings, not booleans) — a breaking change from 1.1-style parsers like `js-yaml` v3 or older `gray-matter` defaults. **No stringify/dump API is documented** — parsing only, no serialization. [Source: bun.sh/docs/runtime/yaml, bun.sh/blog/bun-v1.4]
  - **`Bun.markdown.*`** (`html()`, `render()` for custom per-element callbacks, `react()` for React/RSC output): Rust parser, GFM tables/strikethrough/task-lists on by default, autolinks/heading-IDs/wiki-links/LaTeX-math opt-in, `tagFilter`/`noHtmlBlocks`/`noHtmlSpans` for restricting raw HTML. **Explicitly marked an unstable API, under active development, subject to change** — and separately, Bun's own 1.4 blog notes HTML output is **not sanitized** (raw HTML, event-handler attributes, `javascript:` hrefs pass through verbatim), which matters a lot for anything rendering skill-authored or third-party Markdown. Shipped in 1.3.8, improved in 1.4.0. [Source: bun.sh/docs/runtime/markdown, bun.sh/blog/bun-v1.4]
  - **Implication for the Harness**: for YAML parsing (e.g. skill frontmatter, config), `Bun.YAML.parse()` is likely sufficient and removes a dependency — but note the YAML-1.2-strict boolean change if any existing frontmatter relies on 1.1-style `yes/no`. For Markdown, the *parsing* unstable-API warning plus unsanitized HTML output means it's not yet safe as the sole tool for anything that renders untrusted or mixed-author Markdown to HTML without a sanitization step of your own.
- **npm ecosystem fallbacks**, if built-ins fall short of a specific need (e.g. YAML stringify/dump, which Bun doesn't provide): `js-yaml` (has a load/dump split; note the 3→4 API break many frameworks still trip over), `yaml` (eemeli's package, YAML 1.2, has `stringify`), `gray-matter` (frontmatter splitter + parser, defaults historically tied to older js-yaml; a drop-in-compatible, zero-dependency alternative called `mdmatter` exists and explicitly targets modern runtimes including Bun, following the YAML-1.2/js-yaml-v4 default schema gray-matter doesn't). All of these install and run under Bun via `bun add` — Bun's npm compatibility is not in question; the compatibility nuance is entirely about *which YAML spec version/boolean parsing* a given library defaults to, which can silently disagree with `Bun.YAML`.

## CI

- **`oven-sh/setup-bun@v2`**: installs Bun in GitHub Actions. Inputs: `bun-version` (defaults from `package.json`'s `packageManager`/`engines.bun`, or `latest`; accepts `canary`, exact versions, or ranges like `1.0.x`), `bun-version-file`, `bun-download-url` (override), `registry-url`/`scope`/`registries`/`token` for private-package auth, `no-cache` (default caching can be disabled). Outputs: `bun-version`, `bun-revision`, `bun-path`, `bun-download-url`, `cache-hit`. The README itself doesn't enumerate supported runner OSes explicitly (only a Linux download-URL example is shown), but combined with the Windows-specific issues below, treat `windows-latest` as supported-but-fragile rather than first-class. [Source: github.com/oven-sh/setup-bun]
- **Compile targets in CI**: per the #13513/#43446 findings above, **cross-compile Windows targets from a Linux (or macOS) runner, not from `windows-latest`** — this avoids both the drive-letter cache bug and the local-extraction failure.
- **`bun test` in CI**: auto-detects CI and emits GitHub Actions annotations with no extra config; `--reporter=junit` is the integration point for anything that isn't GitHub-native. `--shard`/`--timings` map directly onto a matrix-build sharding strategy if the Harness's Evals run gets large.

## Risks

1. **Windows is the load-bearing risk surface for every Bun feature the Harness needs** — `bun:sqlite` (file locking, WAL cleanup, tilde-path handling), `bun build --compile` (CI caching, local extraction, code-signing), and even `bun test --isolate` stability (fixed only as of 1.4). None of these are individually fatal, but together they mean "pin a Bun version ≥1.4, test the actual Windows path explicitly in CI, don't just trust Linux CI green."
2. **`bun:sqlite` has no official migrations story.** The Harness's per-user Store will need a hand-rolled or third-party migration mechanism; this is Harness design work, not something Bun hands you.
3. **FTS5 support in `bun:sqlite` is unconfirmed by official docs** — works in principle (ordinary SQLite SQL) and no bug reports surfaced, but should be smoke-tested on all three OSes before the Store's self-diagnosis/search features depend on it, especially given the macOS/system-SQLite vs. Linux+Windows/bundled-SQLite split.
4. **`Bun.markdown` is explicitly unstable and its HTML output is unsanitized.** Do not use it alone for anything rendering untrusted Markdown (including skill-authored content you don't fully control) without adding sanitization; the API shape itself may also change before a stable release.
5. **`Bun.YAML`'s strict YAML-1.2 boolean parsing** (`yes/no/on/off` as strings, not booleans, as of 1.4) is a silent behavior difference from `js-yaml` v3/`gray-matter` defaults — worth an explicit regression test if any existing or migrated frontmatter relies on 1.1-style boolean coercion.
6. **The plugin `bin/` directory is incompatible with claude.ai/Cowork distribution entirely**, not just discouraged — this is a hard architectural constraint on how the Harness CLI can be exposed if those channels matter for this plugin's audience.
7. **The canonical `bun build --compile` docs URL (`bun.sh/docs/bundler/executables`) 404'd during this research pass**; content was reconstructed from search snippets and `bun.com/docs/bundler/executables.md` mirrors. Re-fetch the live docs page directly before treating the target list or limitations as final.
8. **`setup-bun`'s own README doesn't document supported runner OSes** — Windows support is inferred from the download-URL pattern and the separate GitHub issues, not stated as a guarantee by the action itself.

## Sources

- bun.sh/docs/api/sqlite — `bun:sqlite` API, WAL, platform notes
- bun.sh/docs/cli/test — `bun test` API, flags, CI behavior
- bun.com/docs/bundler/executables (mirror; canonical `bun.sh/docs/bundler/executables` 404'd at research time) — `bun build --compile`, cross-compile targets
- bun.sh/docs/installation — install methods, Windows minimum version (10 1809+), PATH gotcha
- bun.sh/docs/runtime/yaml — `Bun.YAML.parse()`, module imports, bundler support, conformance
- bun.sh/docs/runtime/markdown — `Bun.markdown.html/render/react()`, GFM options, unstable-API notice
- bun.sh/blog/bun-v1.4 — 1.4 release notes: `Bun.markdown` origin (1.3.8) and 1.4 improvements, `bun test --isolate` stability fixes, `--compile` additions (`--asset`, `--target=browser`, `--bytecode --format=esm`)
- github.com/oven-sh/setup-bun — GitHub Action inputs/outputs/caching
- code.claude.com/docs/en/plugins-reference (redirect target of docs.claude.com/en/docs/claude-code/plugins-reference) — plugin manifest, `bin/`, hooks, MCP servers, `${CLAUDE_PLUGIN_ROOT}`/`${CLAUDE_PLUGIN_DATA}`/`${CLAUDE_PROJECT_DIR}`, standard layout
- github.com/oven-sh/bun/issues/16119 — `bun:sqlite` "database is locked" on Windows, closed not-planned
- github.com/oven-sh/bun/issues/25964 — SQLite WAL file can't be deleted on Windows after `close()`
- github.com/oven-sh/bun/issues/5417 — `bun:sqlite` can't open tilde (`~`) paths
- github.com/oven-sh/bun/issues/18456 — statement binding by position vs. name gives different outcomes
- github.com/oven-sh/bun/issues/13513 — Windows baseline `--compile` caching fails on `windows-latest` (drive-letter cache bug), closed as duplicate of #11198
- github.com/oven-sh/bun/issues/43446 — Windows baseline `--compile` fails to extract runtime locally on Windows x64; cross-compile from macOS works
- github.com/oven-sh/bun/issues/27058 — compiled executables (1.3.4–1.3.9) can't resolve external modules; `--compile-autoload-package-json` is the fix
- github.com/oven-sh/bun/issues/20109, github.com/oven-sh/bun/issues/10574 — code-signing breaks Windows-compiled executables
- github.com/oven-sh/bun/issues/10344 — crash compiling with embedded binaries + `--minify --sourcemap` on Windows
- nenufm.com/posts/bun-yaml-markdown-replace-gray-matter-marked — worked example replacing `gray-matter`/`marked` with `Bun.YAML`/`Bun.markdown`
- github.com/ckgiri/mdmatter — zero-dependency, modern-runtime-targeted `gray-matter` alternative following YAML-1.2/js-yaml-v4 defaults
