# Lucid

The language of this repo: Lucid, a set of agent skills that are tied to no agent and no model.

An `_Avoid_` alias is wrong everywhere in Lucid. Everyday words with other meanings (prompt, command, plugin, cache, patch) are never listed.

## Plugin

**Skill**:
A folder with a `SKILL.md` (frontmatter plus instructions) that an agent loads on demand to do one job.
_Avoid_: agent prompt, prompt file

**Plugin**:
Lucid as a whole: every skill it ships. Lowercase "plugin" stays an everyday word for the form in which some agents install it.
_Avoid_: Collection, skill library, skill pack, skill suite

**Authoring Skill**:
A skill in the `authoring` Skill Domain: it scopes, drafts, checks, refines, reshapes or retires other skills.
_Avoid_: meta-skill

**Skill Brief**:
A scoped skill before its body is written: its deliverable, its planned row and its example requests, with no steps.
_Avoid_: skill spec, skill stub

**Skill Domain**:
A named, cohesive group of skills that share one concern. Every skill belongs to exactly one Skill Domain, and each Skill Domain has one Layer, one main Front Door named after it, and any extra Front Doors that the **Layer Registry** lists for it.
_Avoid_: skill category, skill bucket

**Front Door**:
A skill that a user can invoke, named with one word. It routes each request to Internal Skills of its own Skill Domain or to Front Doors of lower Layers, and does no domain work itself. One that has a single job has no Internal Skills, and does that job itself. The main one of a Skill Domain also routes to the extra ones there.
_Avoid_: index skill, hub skill

**Internal Skill**:
A file in the `references/` of its home that does one job. An agent does not list it, and it is reached only when a skill of its own Skill Domain Delegates to it. Its home is the one Front Door that its name starts with.
_Avoid_: private skill, hidden skill

**Delegate**:
One skill telling the agent to read another skill at a link, and to follow it.

**Reference**:
One skill naming another skill, or naming a file, term or output format that another skill owns.

**Layer**:
The integer rank of a Skill Domain. A higher Layer is more abstract and orchestrating; a skill may Delegate to or Reference only Front Doors of lower Layers, besides its own Skill Domain.

**Layer Registry**:
The file that lists every Skill Domain with its Layer, its concern and its extra Front Doors.

**Shared File**:
A reference, script or asset written once in `/shared` and copied by `bun run skills sync` into every Front Door that needs it, so that each folder is complete.
_Avoid_: common file

## Skill Domains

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
The old name of **exploring**. An expedition in an older Mission is a log of stages, where the user picked each next question.

**dream**:
The Skill Domain of settling what the user wants and when it is done. Without a goal, it draws out what the user cares about and offers goals from modest to wildly ambitious. Its output is one goal with a **finish line**. Unlike **planning**, it settles where to go and not how. Its Identity Hook is _moonshot catalyst_.

**git**:
The Skill Domain of all git work: commits, branches, worktrees, merges, history and pull requests. No other skill gives a git command; it Delegates to this Front Door. Its Identity Hook is _version-control steward_.

**language**:
The Skill Domain of words: their meaning (vocabulary, glossaries) and their wording (prose quality, compression, tone). Its Identity Hook is _lexicographer-editor_.
_Avoid_: writing domain

**inventory**:
The Skill Domain of looking at a set of skills from the outside: what it holds (skills and scripts) and how its parts link. It reads and never changes. Its Identity Hook is _read-only cataloguer_.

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
The one line that opens each reply of Dream, Explore, Plan and Build: where the phase stands, how many checks pass and what waits for the user. A script counts it from the files.

**Workflow File**:
A document that a skill saves in a **Mission**, so that a later skill or session can go on from it. It lasts until the user deletes the Mission. An ADR or a Glossary entry is permanent, and is not one.

**Artifact**:
One version of an answer to a question that needs something to look at or to try, kept in the `artifacts/` folder of a **Mission** with a note that holds the question, the verdict and what it was made from. It is not a page that an agent publishes, which some apps also call an artifact.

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

**Red**:
The state of a test or a check that fails for the reason you expect: the behavior is missing or broken. One that fails for another reason, such as a typo or a missing package, is not red.

**Cold reader**:
A session, agent or person who was not there and has only the text in front of them. A handoff, a Ticket, an ADR, a pull request and a saved result are written for one.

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

**Glossary**:
This file: the single source of meaning for terms used in skills.
_Avoid_: vocabulary list

**Release**:
A version of Lucid: a number in `plugin.json`, its section in `CHANGELOG.md` and a tag.
_Avoid_: version cut

## Flagged ambiguities

Append-only. Each entry records a word that meant two things and how it was resolved.

- **research** was both a planned Domain and an activity. Resolved: the Domain is **inquiry**; "research" is an activity inside it.
- **router** described both the Front Door and any skill that dispatches work. Resolved: the Domain-level router is the **Front Door**; "router" stays an everyday word.
- **plugin** was both an everyday word and the name for this one. Resolved: **Plugin** (capitalized) is Lucid; lowercase "plugin" is the form in which some agents install it. The former name for the set of skills is now an `_Avoid_` alias of **Plugin**.
- **User-invoked Skill** and **Model-invoked Skill** named who may start a skill. Resolved: retired. A **Front Door** can be started by a user and by the agent; an **Internal Skill** only by a skill that Delegates to it.
- **grilling** a person on a plan was listed under **inquiry**, whose output is knowledge, but it settles decisions. Resolved: it belongs to **planning**. Asking a person for the concepts they use stays in **inquiry**.
- **session** was proposed as the name for a goal and its saved state, and it already means one sitting with an agent. Resolved: the goal and its state are a **Mission**; "session" stays an everyday word for one sitting.
- **clear** meant to delete Missions and handoffs for good, and in some agents a command of that name only empties the chat. Resolved: Lucid says "delete" to a user. `clear` stays in the names of skills, and a user who says it still gets there, with the same question before anything is deleted.
- **drop** and **toss** sound like deleting, and both keep the files. Resolved: a user "gives up" a Mission, an expedition, a plan or a **Ticket**, and "sets aside" a version (**Set aside**). Files keep the value `dropped`, and the skill keeps `toss` in its name.
- **release** meant both a plugin version and to end the claim on a Ticket. Resolved: a **Release** is the version, and a Ticket is "given back". A claim is no longer called quiet, nor its session gone: Lucid asks "Is it still open in another window?"
- **rival** meant a second version of a design and a second answer to a question. Resolved: "the other versions" and "possible answers". Older logs still have the word.
- **harness** meant Lucid's own linter and eval runner, and also the program around a model. Resolved: Lucid has no harness of its own any more, and the program around a model is the "agent" or the "platform".
