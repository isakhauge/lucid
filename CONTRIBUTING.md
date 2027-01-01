# Contribute to Lucid

Lucid is plain text and a few scripts. This page follows one small change from start to end.

## 1. Set up

You need [Bun](https://bun.sh) 1.3.8 or newer, and any agent that reads [Agent Skills](https://agentskills.io) to try a skill. Fork the repo on GitHub, then:

```sh
git clone https://github.com/<you>/lucid.git
cd lucid
bun install
git switch -c fix/ask-wording
```

## 2. Edit the skill

Each folder in `plugins/lucid/skills/` is one skill. `SKILL.md` chooses the job, and each job has a file of its own in `references/`, such as `git/references/git-commit-changes.md`. A skill with one job, such as `ask`, holds it in `SKILL.md`.

Keep the text neutral: name no model, no agent and no tool that only one agent has. Ask for the ability, and say what to do without it, such as "one subagent each, if available".

Some files are copies. If the first line says `generated-from`, edit the file that it names, then run `bun run skills sync`. Run it also when you change a description.

If you add a job, or change what a skill is for, add a request for it to `tests/requests.yaml`.

To write a new skill, ask your agent to use the `authoring` skill in this checkout. The [Glossary](GLOSSARY.md) holds the terms.

Leave the version alone: a release sets it. If users will notice your change, add a line about it under `## Unreleased` at the top of [CHANGELOG.md](CHANGELOG.md), and add that heading if it is missing.

## 3. Try it

Copy the folders in `plugins/lucid/skills/` to the folder that your agent reads skills from, or point the agent at your checkout if it can do that. Start a new session, and ask for the job that you changed. Say in the pull request which agent and model you tried it with.

## 4. Run the checks

CI runs these on every pull request. They use no model and cost nothing:

```sh
bun run check
bun run skills check
bun run test
```

- `check` checks the types, and `skills check` the form of the skills, their links and their copies. [The spec](docs/spec.md#6-checks) lists what it looks for.
- `test` can take a minute. Name a file to run only that one: `bun test ./tests/pieces.test.ts`.
- The tests of the wall around prototypes run only with `LUCID_TEST_WALL=1` and the optional program `srt`. CI runs them on Ubuntu.

## 5. Commit and open a pull request

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), with the name of the skill as scope:

```sh
git commit -am "fix(ask): say that it suggests a skill and starts none"
git push -u origin fix/ask-wording
```

Open the pull request against `main`. Say what changes for the user, and how you checked it. A maintainer reviews and merges it.

## Find your way

[The spec](docs/spec.md) describes how Lucid is built, with [the layout of the repo](docs/spec.md#2-repository-layout). The [ADRs](docs/adr/) give the reasons behind decisions that are hard to reverse. If your change makes one of these wrong, correct it in the same pull request.
