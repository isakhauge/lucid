# Spec

How Lucid is built. The [ADRs](adr/) give the reasons behind the decisions that are hard to reverse, and the [Glossary](../GLOSSARY.md) defines the terms. What a user needs is in the [README](../README.md) and the [guide](guide.md).

## 1. Principles

- **Neutral.** A skill is plain text in the open [Agent Skills](https://agentskills.io) format. It names no model, no agent and no tool that only one agent has. It asks for an ability, such as subagents, and says what to do without it ([ADR 0031](adr/0031-lucid-is-neutral-and-has-no-harness.md)).
- **One verb, one deliverable.** Every skill does one job and belongs to one Skill Domain.
- **Users see only Front Doors.** A Front Door sends each request to an Internal Skill of its own, or to a Front Door of a lower Layer. One with a single job, such as `ask`, does it itself, so that the agent reads one file less.
- **Dependencies point downward.** A skill links only to its own Skill Domain and to Front Doors of lower Layers ([ADR 0008](adr/0008-domain-layering.md)).
- **A human decides.** A merge, a deletion and a new finish line wait for a yes. In a plan, each choice that the user would notice or mind is asked, with no limit on questions, until none is left or the user says "enough", and the user confirms the summary.
- **One source of truth.** Terms are in the Glossary, Skill Domains and Layers in `layers.yaml`, and decisions in ADRs.

## 2. Repository layout

| Path | Holds |
|---|---|
| `plugins/lucid/skills/<door>/` | one Front Door: everything that is installed |
| `plugins/lucid/.claude-plugin/`, `.claude-plugin/` | the manifests for installing Lucid as a plugin. The version of Lucid is in `plugin.json` |
| `shared/` | the source of each file that two or more Front Doors need |
| `scripts/` | tools for work on Lucid: `skills.ts`, `npm.ts` and `pictures.ts` |
| `tests/` | tests of the texts, the release and the scripts. The tests of one script lie beside it |
| `docs/` | this spec, the guide, the ADRs and the pictures |

## 3. Anatomy of a Front Door

```
plugins/lucid/skills/<door>/
├── SKILL.md                            the Front Door: its routing table and how it composes the result
├── references/<door>-<verb>-<object>.md  one Internal Skill each
├── references/<topic>.md               a rule or a form that Internal Skills link to
├── scripts/                            Bun scripts without packages, and their tests
└── assets/                             files that a script serves
```

- **Frontmatter** holds `name`, which is the folder's name, `description` and, when a script needs a program, `compatibility`. No other key is allowed.
- **The description** opens with the Front Door's Identity Hook and a definition of intent, then "Use when …". It aims for at most 300 characters. An agent chooses a skill by this text alone.
- **An Internal Skill** has no frontmatter: a title with its name, one line that says what it does, and its body.
- **Every body** follows [the body template](../plugins/lucid/skills/authoring/references/body-template.md).
- **A link** is relative to the file it stands in, and points to a file in `plugins/lucid/skills/`. The Agent Skills format takes paths from the skill's root, so each `SKILL.md` says which base Lucid uses, and so does the brief of a subagent that starts in a reference. So the folders work wherever they are copied together, and Delegating needs no more than reading a file.
- **A script** runs as `bun --cwd=/ "<full path>"`, so that Bun runs no code of the project in the working folder. Where a script saves steps and is not needed, the skill also says how to go on without Bun.
- **The session ID** comes from `LUCID_SESSION_ID`, or else from a variable that the agent sets and `mission.ts` lists.

## 4. Skill Domains and Layers

[`layers.yaml`](../plugins/lucid/skills/inventory/assets/layers.yaml) lists each Skill Domain with its Layer, its concern, its extra Front Doors and the `card` that the skill map shows to users. The skill map reads it, and a test fails on a link that breaks the Layer rule.

Where a new skill goes, by its output: knowledge in `inquiry`, decisions in `planning`, insight in `thinking`, words in `language`, code and findings about code in `building`, git work in `git`, Tickets in `tracking`, and saved work in `workspace`. Skills about skills go in `authoring`.

## 5. Shared files

A file that two or more Front Doors need has its source in `shared/`, and a copy in each, so that a skill links to its rules in its own folder. A copied folder still does not work alone: the skills hand work to each other, and have to be installed together. The copy's first line names the source, and tells an agent that has read one copy that it can skip the others. `bun run skills sync` writes the copies again, and also the catalog that `ask` reads, from the descriptions.

## 6. Checks

`bun run skills check` uses no model and fails on:

- a frontmatter key outside the three, a name that is not the folder's, or a description without "Use when …";
- a known name of a model, an agent, or a tool or command that only one agent has, in any Markdown file of a skill. The list is `VENDOR` in `scripts/skills.ts`, and a name that is not on it passes;
- a `SKILL.md` without the line that says how links resolve, and an Internal Skill that its Front Door does not link;
- a link to a file that does not exist or is not installed with the skills, and a reference that nothing links to;
- a copy that differs from its source.

[`tests/requests.yaml`](../tests/requests.yaml) lists requests with the Front Door and the Internal Skill that each should reach. `bun run test` fails when one of them is gone or not routed, when an Internal Skill has no request, and when a description loses the word that a request relies on. It runs no model, so it cannot say whether an agent picks that skill. To find out, give the requests to an agent and compare.

`bun run test` also tests the scripts, the sentences that several skills rely on, the release and the skill map. No check says how well a model follows a text. To see that, try the skill, as `authoring` offers to do.

## 7. Releases

1. Set the same version in `plugins/lucid/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`, and turn `## Unreleased` in `CHANGELOG.md` into `## <version> - <date>`.
2. When `layers.yaml`, or the look or the words of the map or the gallery changed, run `bun run pictures`. It takes the pictures of both again, and needs Chrome or Chromium.
3. Open a pull request with the title `release: v<version>`, and merge it.

`release.yml` then tags the commit, publishes the GitHub Release with that section of the changelog, and puts the package `lucid-skills` on npm. It can run again after a failure. Lucid has one version: a skill has none of its own.
