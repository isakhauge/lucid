# Lucid is neutral to agent and model

Agents differ in the keys, tools and variables that they give a skill, and models change often. A skill that relies on one of them works in one place only. So Lucid is a set of plain skills that any agent can read, with any model:

- The frontmatter has three keys, `name`, `description` and `compatibility`, all of the open [Agent Skills](https://agentskills.io) format.
- A skill asks for an ability, such as subagents, and says what to do without it. It names no model, no agent and no tool that only one agent has.
- An Internal Skill is a reference file of its Front Door, and a skill Delegates with a relative link. An agent lists the Front Doors and nothing else. A Front Door with a single job holds it itself.
- The manifests in `.claude-plugin/` only install and update Lucid where that form is supported. No skill depends on them.
- The repo has free checks and no tool of its own that measures a skill with a model.

## Considered Options

- **Write for one agent, and generate a neutral copy**: rejected. It needs a generator and two forms of each text.
- **List every Internal Skill as a skill**: rejected. About 50 helpers would stand among the skills that a user can choose, and could start without the checks of their Front Door.
- **No manifests**: rejected. People who install Lucid as a plugin would get no updates.

## Consequences

- Nothing measures how well a model follows a skill. `tests/requests.yaml` shows that a route exists, not that a model takes it. A claim that a text is better needs a trial.
- An Internal Skill has no permissions, model or context of its own.
- The skills have to be installed together, and a link in one can lead to another. The Agent Skills format takes paths from the skill's root, so each `SKILL.md` says that Lucid's links are relative to the file they stand in.
- Front Doors have short names, such as `git`, which can clash where an agent has no namespaces.
