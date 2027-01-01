# Lucid

The language of this repo: the Lucid Plugin, a set of agent skills governed by a written standard, checked by a harness, and improved through a human-gated loop.

An `_Avoid_` alias is wrong everywhere in this Plugin, and the Linter rejects it in every file. Everyday words with other meanings (prompt, command, plugin, cache, patch) are never listed.

## Plugin

**Skill**:
A folder with a `SKILL.md` (frontmatter plus instructions) that an agent loads on demand to do one job.
_Avoid_: agent prompt, prompt file

**Plugin**:
Lucid as a whole: the `lucid` plugin and every skill it ships. Lowercase "plugin" stays an everyday word for any Claude Code plugin.
_Avoid_: Collection, skill library, skill pack, skill suite

**Authoring Skill**:
A skill in the `authoring` Skill Domain: it scopes, drafts, checks, refines, reshapes or retires other skills.
_Avoid_: meta-skill

**Skill Brief**:
A scoped skill before its body is written: a `SKILL.md` with full frontmatter and only its deliverable in the body, plus its evals.
_Avoid_: skill spec, skill stub

**Skill Domain**:
A named, cohesive group of skills that share one concern. Every skill belongs to exactly one Skill Domain, and each Skill Domain has one Layer, one main Front Door named after it, and any extra Front Doors that the **Layer Registry** lists for it.
_Avoid_: skill category, skill bucket

**Front Door**:
A skill that a user can invoke, named with one word. It routes each request to Internal Skills of its own Skill Domain or to Front Doors of lower Layers, and does no domain work itself. The main one of a Skill Domain also routes to the extra ones there.
_Avoid_: index skill, hub skill

**Internal Skill**:
A skill that a user cannot invoke. It is reached only when a skill of its own Skill Domain Delegates to it. Its home is the one Front Door that its name starts with.
_Avoid_: private skill, hidden skill

**Delegate**:
One skill telling the agent to load and follow another skill through the Skill tool, by its Qualified Name.

**Reference**:
One skill naming another skill, or naming a file, term or output format that another skill owns.

**Qualified Name**:
A skill's `name` with the plugin namespace in front: `lucid:<name>`.
_Avoid_: full name, namespaced name

**Layer**:
The integer rank of a Skill Domain. A higher Layer is more abstract and orchestrating; a skill may Delegate to or Reference only Front Doors of lower Layers, besides its own Skill Domain.

**Layer Registry**:
The file that lists every Skill Domain with its Layer, its concern and its extra Front Doors.

**Shared File**:
A reference, script or asset written once in `/shared` and vendored by the Harness as a committed copy into every skill that needs it.
_Avoid_: common file

**Portable Export**:
The copy of a Skill Domain the Harness generates for surfaces outside Claude Code: one skill whose `SKILL.md` is the main Front Door and whose references hold the Skill Domain's other skills, stripped to the six open-standard frontmatter keys.
_Avoid_: compiled skill, skill build

## Skill Domains

**Taxonomy**:
The planned capabilities of each Skill Domain and the closed verb list for skill names.
_Avoid_: skill catalog, skill registry

**Gap**:
A planned capability in the Taxonomy that no skill covers yet.
_Avoid_: missing skill

**Prior Art**:
A public skill outside this Plugin that already does a planned capability. The Taxonomy links it, and the own skill must not lose to it in a head-to-head Eval.
_Avoid_: competitor skill

**ask**:
The Skill Domain at the top Layer that knows every Front Door and suggests which ones fit a request. It suggests and does not Delegate. Its Identity Hook is _Lucid concierge_.

**authoring**:
The Skill Domain of the skill lifecycle: skills about skills. Its Identity Hook is _skill foundry_.

**inquiry**:
The Skill Domain of finding knowledge by asking or searching: asking a person for the concepts they use, searching a codebase, researching primary sources. Its output is knowledge. Its Identity Hook is _evidence-first detective_.
_Avoid_: research domain, discovery domain

**building**:
The Skill Domain of writing and reviewing code in the user's project. Its output is code, and findings about code. Its Identity Hook is _master builder_.

**planning**:
The Skill Domain of turning goals into decisions, maps, tickets and ADRs, and of grilling a person until a plan is settled. Its output is decisions. Its Identity Hook is _wayfinder_.

**exploring**:
The Skill Domain of finding what is true and what is possible for a goal, in at most three rounds of questions that its **finish line** waits for. Its output is facts and possible ways, with none chosen. Unlike **inquiry**, which answers the question it is given, it finds the questions too. Its Identity Hook is _basecamp-to-summit expedition_.

**expedition**:
The old name of **exploring**, whose command leads there. An expedition in an older Mission is a log of stages, where the user picked each next question.

**dream**:
The Skill Domain of settling what the user wants and when it is done. Without a goal, it draws out what the user cares about and offers goals from modest to wildly ambitious. Its output is one goal with a **finish line**. Unlike **planning**, it settles where to go and not how. Its Identity Hook is _moonshot catalyst_.

**git**:
The Skill Domain of all git work: commits, branches, worktrees, merges, history and pull requests. No other skill gives a git command; it Delegates to this Front Door. Its Identity Hook is _version-control steward_.

**language**:
The Skill Domain of words: their meaning (vocabulary, glossaries) and their wording (prose quality, compression, tone). Its Identity Hook is _lexicographer-editor_.
_Avoid_: writing domain

**inventory**:
The Skill Domain of looking at a set of skills from the outside: what it holds (skills, scripts, MCP servers) and how its parts link. It reads and never changes. Its Identity Hook is _read-only cataloguer_.

**thinking**:
The Skill Domain of reasoning tools applied to any problem, such as first principles, critique and pre-mortem. Its output is insight that no one has to act on. Its Identity Hook is _reasoning multitool_.
_Avoid_: reasoning domain

**tracking**:
The Skill Domain of keeping track of pieces of work: filing Tickets or issues, listing the ones that are ready, and claiming and closing them. What the Tickets are is decided in **planning**. Its Identity Hook is _ticket dispatcher_.

**workspace**:
The Skill Domain of work that is saved and picked up later. Its main Front Door resumes a Mission, saves its results as Workflow Files, and gives it up or deletes it, and **handoff** is its extra one. Skills of other Skill Domains save and resume only through the main one. Its Identity Hook is _Mission archivist_.

**handoff**:
The Front Door of the **workspace** Skill Domain for passing work from one session or agent to another: writing one file that a reader with no context can go on from, picking a saved one up, and deleting old ones. Unlike a **Mission**, which keeps the state of a goal while the work goes on, a handoff carries one session's work across. Its Identity Hook is _relay runner_.

**Mission**:
The folder for one goal, big or small, such as a bug to fix, an idea to test or a skill to write. It holds the goal with its records, research, handoffs, scratch files and worktrees, over as many sittings as the work needs, so that any agent can go on from it, and it lists those sittings by their session IDs, each with the date of its latest work. A Mission is open until its goal is reached, and then done, or until the user gives the goal up, and then `dropped` in its file. A pause is open, and one that has ended can be opened again. Its home is `~/.lucid/missions/`, unless the user names another.

**Finish line**:
The 3 to 5 checks that tell when a goal is reached, with what is not part of it. One of them says what must never go wrong. It stands in the `mission.md` of the **Mission**, and only the user changes it.

**Later list**:
What came up and no check of the **finish line** needs, each entry with what goes wrong if it waits. It stands in `mission.md`.

**Status line**:
The one line that opens each reply of Dream, Explore, Plan and Build: where the phase stands, how many checks pass and what waits for the user. A script counts it from the files, and the **Mission pane** with the same code.

**Mission pane**:
The pane beside the chat that shows the goal of the open **Mission**, its phase and how far it is, what waits for the user, the next step, the open questions, the **finish line** and the **Later list**. It reads the files of the Mission, changes none and sends nothing. It is code, and not a skill.

**Workflow File**:
A document that a skill saves in a **Mission**, so that a later skill or session can go on from it. It lasts until the user deletes the Mission. An ADR or a Glossary entry is permanent, and is not one.

**Artifact**:
One version of an answer to a question that needs something to look at or to try, kept in the `artifacts/` folder of a **Mission** with a note that holds the question, the verdict and what it was made from. It is not a page that Claude publishes, which some apps also call an artifact.

**Gallery**:
The local page that shows the **Artifacts** of one Mission, with the question that was worked on last on top. A script writes it from the notes.

**Wall**:
The limits that the operating system puts on a running prototype, such as writing only in its own folder. A script asks for them and tries them before each start. It is optional, and a prototype without one starts only after a yes.

**Set aside**:
To reject one version of an **Artifact** and keep it with the reason. Its page and its note stay, and code stays on its branch, so it can come back. Only the user sets a version aside, by name. The skill that does it is still called `toss`.

**Ticket**:
One unit of work with its own file or issue: a build ticket delivers one change in behavior, and a decision ticket settles one question of a map. A session claims a Ticket before it works on it.

**Seam**:
The place where a test attaches: a public interface where the test uses the code as any caller would, and sees the result there.

## Language

**Task Type**:
A skill's declared degree of freedom, `sequential`, `mixed` or `judgment`, which sets how the Moves section of its body is shaped.
_Avoid_: freedom level

**Leading Word**:
A compact concept the model already knows from pretraining (such as _fog of war_ or _tight_) that a skill repeats to anchor a behavior in few tokens. A skill marks it in italics. A leading word that two or more skills use is a Glossary term.

**Identity Hook**:
The Leading Word that opens a Front Door's description and names what it is, as a metaphor. Each Front Door has its own.
_Avoid_: persona

**Terms**:
The body section that defines the words a skill uses with a local meaning. A word that two or more skills use moves to the Glossary.
_Avoid_: Concepts (for the section)

**Concept**:
An idea that a domain treats as one thing, with its own meaning and boundary. It can exist before it has a name, and one word can stand for two Concepts.

**Output Register**:
The style of the text a skill tells the agent to write for people, such as docs, pull requests, issues and commit messages. It is named apart from the body's register and is never terse.

## Governance

**Skill Standard**:
The written, versioned rules every skill must meet: structure, frontmatter, size, scope, atomicity, naming, vocabulary, language and reuse. Each rule has an id, and its rule tables are generated from the Harness's rule registry.
_Avoid_: skill guidelines, skill conventions, style guide

**Glossary**:
This file: the single source of meaning for terms used in skills and in the Harness.
_Avoid_: vocabulary list

**Profile**:
A named set of frontmatter rules the Linter checks a skill against: `claude-code` for source skills, `portable` for the Portable Export.
_Avoid_: lint mode, lint target

**Release**:
A plugin version, cut by merging a Release PR: it bumps every changed skill's version, writes the changelog and tags the plugin.
_Avoid_: version cut

**Release PR**:
The pull request `harness release` opens on a `release/vX.Y.Z` branch. It bumps versions, writes `CHANGELOG.md` and re-records Baselines. Merging it tags the plugin and publishes the Release.
_Avoid_: bump PR

## Harness

**Harness**:
The Bun tooling that enforces the Skill Standard and feeds the Improvement Loop: Linter, Eval Runner and Store.
_Avoid_: skill framework, skill toolkit

**Linter**:
The deterministic part of the Harness that checks a skill against the Skill Standard without calling a model.
_Avoid_: skill validator, skill checker

**Eval**:
A model-run test of a skill's behavior, such as whether it triggers when it should or whether its output meets a rubric.
_Avoid_: skill benchmark, skill test

**Eval Runner**:
The part of the Harness that runs Evals by wrapping `claude plugin eval`, and adds per-skill tags, Baselines, Verdicts and Store writes.
_Avoid_: eval harness

**Baseline**:
The committed record of a skill's last accepted scores, in `evals/baseline.json`: a hash-gated static entry for Linter scores and a judged entry with mean, confidence interval and minimum detectable effect, over all cases and for each kind of case.
_Avoid_: score snapshot

**Smoke Set**:
The fixed list of one plain request per Front Door that a run of changed skills adds, each run once, to notice a Front Door that broke.
_Avoid_: smoke test, sanity check

**Verdict**:
The Eval Runner's call on a judged score change against the Baseline: no regression, inconclusive (below the minimum detectable effect) or confirmed.

**Control**:
The Eval arm that sends a quality case's request as plain words, with no skill visible.
_Avoid_: no-skill arm, baseline arm

**Uplift**:
A skill's score minus the Control's score over the same cases: what the skill adds to plain Claude.
_Avoid_: skill gain, score delta

**Capability Skill**:
A skill whose value is a better result than plain Claude gives. It must show Uplift.

**Preference Skill**:
A skill whose value is a result in the form the user wants, such as a fixed table or an ADR line. It needs no Uplift, but it must do no harm.

**Store**:
The per-user SQLite database, outside the repo, that holds usage, eval and diagnostic data. Never committed.
_Avoid_: telemetry DB, telemetry database

**Invocation**:
One run of a skill as the Store counts it: from its anchor (a Skill tool call or a typed `/skill`) to the next anchor, the end of the user's turn, or the end of the session. Its parent is the Invocation that Delegated to it: the span open in the same turn when it anchored, or, for the first span of a subagent transcript, the span open when the Agent tool was called.
_Avoid_: skill span, skill call record

**Routing Miss**:
A Front Door Invocation followed in the same session, within 2 user turns, by an anchor of a different Front Door, with no Delegation in between. A Front Door that hands a request on, in the same turn, to a Front Door it does not declare in `metadata.requires` is one too. It is the only measure the Store judges a Front Door on; a missed trigger is a prompt from a person that started no skill at all, in a session that had the skill. `ask` is not judged on it, because its work is to lead to other Front Doors.
_Avoid_: misroute

**Fingerprint**:
A SimHash or MinHash sketch of a prompt that lets the Store group similar prompts without keeping their text.
_Avoid_: prompt hash

## Improvement

**Improvement Loop**:
The cycle that finds weak skills from Store data, Eval failures and feedback, and turns them into Improvement Proposals.
_Avoid_: self-healing, auto-tuning

**Finding**:
A result of a named Store query, or a confirmed regression, that crosses its threshold. The Improvement Loop queues it, and at most one Improvement Proposal answers it. It leaves the queue by itself when it no longer crosses its threshold.
_Avoid_: alert

**Trigger Score**:
The share of a Front Door's plain trigger requests that reach the right skill, from a short paid test of one exact text. The Improvement Loop compares a fix for a missed trigger with it. It is no Baseline.
_Avoid_: trigger baseline

**Improvement Proposal**:
A pull request that changes an existing skill. A human always merges it.
_Avoid_: auto-fix

**Skill Suggestion**:
A proposed new skill, drawn from Store data, external skill sets or the idea inbox. Accepting one adds a Gap to the Taxonomy.
_Avoid_: skill request, skill idea

## Flagged ambiguities

Append-only. Each entry records a word that meant two things and how it was resolved.

- **research** was both a planned Domain and an activity. Resolved: the Domain is **inquiry**; "research" is an activity inside it.
- **router** described both the Front Door and any skill that dispatches work. Resolved: the Domain-level router is the **Front Door**; "router" stays an everyday word.
- **build** meant both the Portable Export and ordinary software builds. Resolved: the generated Domain copy is the **Portable Export**; "build" stays an everyday word.
- **plugin** was both an everyday word for any Claude Code plugin and the name for this one. Resolved: **Plugin** (capitalized) is Lucid; lowercase "plugin" stays an everyday word. The former name for the set of skills is now an `_Avoid_` alias of **Plugin**.
- **User-invoked Skill** and **Model-invoked Skill** named who may start a skill. Resolved: retired. A **Front Door** can be started by a user and by the agent; an **Internal Skill** only by the agent.
- **grilling** a person on a plan was listed under **inquiry**, whose output is knowledge, but it settles decisions. Resolved: it belongs to **planning**. Asking a person for the concepts they use stays in **inquiry**.
- **session** was proposed as the name for a goal and its saved state, and it already means one sitting with Claude Code. Resolved: the goal and its state are a **Mission**; "session" stays an everyday word for one sitting.
- **clear** meant to delete Missions and handoffs for good, and in Claude Code `/clear` only empties the chat. Resolved: Lucid says "delete" to a user. `clear` stays in the names of skills, and a user who says it still gets there, with the same question before anything is deleted.
- **drop** and **toss** sound like deleting, and both keep the files. Resolved: a user "gives up" a Mission, an expedition, a plan or a **Ticket**, and "sets aside" a version (**Set aside**). Files keep the value `dropped`, and the skill keeps `toss` in its name.
- **release** meant both a plugin version and to end the claim on a Ticket. Resolved: a **Release** is the version, and a Ticket is "given back". A claim is no longer called quiet, nor its session gone: Lucid asks "Is it still open in another window?"
- **rival** meant a second version of a design and a second answer to a question. Resolved: "the other versions" and "possible answers". Older logs still have the word.
