# Contribute to Lucid

This page follows one small change from start to end: a clearer argument hint for `/lucid:ask`, the grey text that Claude Code shows after the command. That change is already made, so pick your own: any skill takes the same steps.

## 1. Set up

You need [Bun](https://bun.sh) 1.3.8 or newer and [Claude Code](https://code.claude.com/docs/en/setup). Fork the repo on GitHub, then:

```sh
git clone https://github.com/<you>/lucid.git
cd lucid
bun install
git switch -c fix/ask-hint
```

## 2. Load your checkout

An installed Lucid is a separate copy, so your edits do not show there. Start Claude Code from the repo with your copy instead:

```sh
claude --plugin-dir plugins/lucid
```

For that session, it takes the place of an installed Lucid. Type `/lucid:ask` and a space to see the hint.

## 3. Edit the skill

Each skill is a folder in `plugins/lucid/skills/`, and its text is in `SKILL.md`. The change in `plugins/lucid/skills/ask/SKILL.md`:

```diff
-argument-hint: "[what you want to do]"
+argument-hint: "[what you need a skill for]"
```

Run `/reload-plugins` in the open session, and type `/lucid:ask` and a space again: the new hint is there.

Some files are generated. Edit the source, then run the command:

| You changed | Run |
|---|---|
| a file in `shared/` | `bun run harness vendor` |
| the description of a Front Door, a skill you start yourself such as `ask` | `bun run harness catalog` |
| a rule in `harness/src/lint/rules/` | `bun run harness standard build` |

Leave version numbers alone: a Release sets them. If users will notice your change, add a line about it under `## Unreleased` at the top of [CHANGELOG.md](CHANGELOG.md), and add that heading if it is missing.

To write a new skill, start with `/lucid:authoring` in this checkout, and approve the project MCP server `lucid-harness` when Claude Code asks. The [Skill Standard](standard/README.md) holds the rules for skills, and the [Glossary](GLOSSARY.md) the terms.

## 4. Run the free checks

CI runs these on every pull request. They need no API key and cost nothing:

```sh
bun run check
bun run test
bun run harness lint
bun run harness eval --static
bun run harness eval --load
bun run harness export --repo-bound
```

- `harness lint` checks every skill against the Standard. It must end with 0 errors, and each finding links to its rule.
- Without a denylist of private names, `harness lint` says "No denylist: PRIV-001 did not run". That is normal.
- If you have used the Harness before, its data may still be in `~/.skills-harness`. `bun run harness store move` moves it to `~/.lucid/harness`. Run no lint or commit in an older checkout while it moves.
- `harness eval --load` needs Claude Code, and no login. It loads each Eval case and runs its `scaffold.sh` as a paid run does, with a stand-in for the model. Run it before every paid run.
- `harness eval --static` may say "static Baseline stale" for a skill. That is a note, not a failure.

If you change the Mission pane, in `plugins/lucid/hooks/`, run these two as well:

```sh
bun run test:pane
bunx tsc -p plugins/lucid/tsconfig.json --noEmit
```

- `test:pane` needs Claude Code installed, but no login. CI runs it on Ubuntu. On Windows, some of its tests fail because of their paths.
- CI does not run the second one, which checks the types. Load the plugin once as in step 2 first, because Claude Code then writes the types that it needs.

[harness-test.yml](.github/workflows/harness-test.yml) has the full list of what CI runs.

**Paid Evals are optional.** `bun run harness eval <skill> --paid` runs a model and costs you money. Without `--paid`, it only shows how many runs that would be and the most they can cost. You do not need it for a pull request. In this repo, a maintainer decides whether to run them. If you did not run them, say so in the pull request.

## 5. Commit and open a pull request

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), with the name of the skill as scope:

```sh
git commit -am "fix(ask): say in the hint that it suggests a skill"
git push -u origin fix/ask-hint
```

Use `feat` for something new and `fix` for a correction, because a Release reads the type to choose the next version. Use `docs`, `test`, `refactor` or `ci` for the rest.

Open the pull request against `main`. Say what changes for the user, and how you checked it. A maintainer reviews and merges it.

## Find your way

[The spec](docs/spec.md) describes how everything works, and [its section 2](docs/spec.md#2-repository-layout) shows the layout of the repo. The [ADRs](docs/adr/) give the reasons behind decisions that are hard to reverse. If your change makes one of these wrong, correct it in the same pull request.
