# Lucid is neutral, and has no harness

Lucid was written for one agent. Its skills used frontmatter keys, variables and tools that only Claude Code has, a pane in its interface, and a harness that measured the skills with Claude models. The harness was larger than the skills, and every change of a skill had to satisfy it.

Lucid is now a set of plain skills that any agent can read, with any model:

1. **Three frontmatter keys**: `name`, `description` and `compatibility`, all of the open Agent Skills format.
2. **An Internal Skill is a reference file of its Front Door.** The key that hid Internal Skills from users exists in one agent only. Without it, another agent would list all 68 skills. Now it lists 14.
3. **A skill Delegates with a relative link**, and not through a tool or a namespace.
4. **A skill asks for an ability, and says what to do without it.**
5. **The harness, the Evals, the Skill Standard, the Taxonomy and the Mission pane are gone.** `scripts/skills.ts` keeps the checks that need no model.
6. **The manifests in `.claude-plugin/` stay**, only to install and update Lucid where that form is supported. No skill depends on them.

This supersedes [ADR 0001](0001-source-skills-with-portable-export.md), [0002](0002-domain-is-the-export-unit.md), [0003](0003-repo-only-harness-wrapping-plugin-eval.md), [0004](0004-content-free-store-fed-by-transcript-import.md), [0005](0005-per-skill-semver-without-per-skill-pinning.md) and [0015](0015-invocations-link-to-the-span-that-delegated-them.md), and the parts of [0007](0007-front-doors-delegate-to-internal-skills.md), [0016](0016-front-door-descriptions-open-with-an-identity-hook.md) and [0017](0017-every-skill-body-follows-one-template.md) that name the Skill tool, the Linter or an Eval.

## Considered Options

- **Keep 68 folders, without the key that hides the Internal Skills**: rejected. Helpers would stand among the skills that a user can choose, and could start without the checks of their Front Door.
- **Generate a neutral copy from sources for one agent**, as the Portable Export did: rejected. It needs a generator and two forms of each text, and the copy was never complete.
- **Remove the manifests too**: rejected. People who installed the plugin would get no more updates.

## Consequences

- Nothing measures how well a model follows a skill. `tests/requests.yaml` keeps some requests of the old Evals with the skill that each should reach, and a free test checks that the route exists, not that a model takes it. A claim that a text is better needs a trial, and `authoring` says so.
- A Front Door with a single job, which are `ask`, `dream`, `exploring` and `inventory`, holds it in its `SKILL.md`. Its one Internal Skill only cost another read.
- The Agent Skills format takes paths from the skill's root and advises against long chains of files. Lucid's links are relative to the file they stand in and can lead to another skill, so each `SKILL.md` says so.
- An Internal Skill can no longer be given permissions, a model or a context of its own.
- The skills have to be installed together. A Front Door that is copied alone has links that lead nowhere.
- Front Doors have short names, such as `git`, which can be the same as the name of another skill where the agent has no namespaces.
- `/lucid:<helper>` no longer exists. `/lucid:<door>` still works where Lucid is installed as a plugin.
