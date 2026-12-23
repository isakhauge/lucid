---
name: language-define-term
description: Defines a term. Internal to lucid:language.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a settled Glossary entry with _Avoid_ aliases and flagged conflicts
  version: 0.4.1
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The term has one meaning that the user accepts, written where the project keeps its terms, and no other entry quietly disagrees with it.

## Principles

- The uses in the repo are the evidence. A definition that ignores them only adds one more meaning.
- One meaning, one term. If an entry already holds the meaning, a second entry makes the Glossary worse, so recommending the existing term is a full result.
- The user settles a disagreement, because the repo shows which meanings are in use and not which one is right.

## Moves

Input: a term, and optionally the meaning the user has in mind. Check it first. If the user has a concept and needs a name for it, or the input is text to shorten or to make easier to read, say so and stop: the Front Door routes the request.

Locate and Collect first, Write after every conflict is shown, and Report last.

- **Locate** the Glossary: `GLOSSARY.md` at the repo root, or the file the project uses for its terms, such as `CONTEXT.md` or `docs/glossary.md`. If there is none, ask the user where it goes, and offer `GLOSSARY.md` at the root. Read it, and note its sections and the form of an entry. In this form, a `**Term**:` line opens an entry, the next line defines it, and an `_Avoid_:` line lists its aliases.
- **Collect** the uses. Search the repo for the term and for words that might mean the same thing, and read each use in context. List the meanings in use, with one file for each.
- **Settle** the meaning. Write one or two sentences that say what the term is, and how it differs from its nearest neighbor in the Glossary. If the uses disagree, or disagree with the user's meaning, show the user the meanings side by side and ask which one holds.
- **Choose** the aliases. Put each other word in use for the same meaning on the `_Avoid_:` line. Leave out everyday words that also have other meanings in the project.
- **Flag** the conflicts. A conflict is an existing entry with an overlapping meaning, an alias that is already another entry's term, or the new term already on another entry's `_Avoid_:` line. Show each one to the user. If an existing entry already holds the meaning, recommend that term, write nothing and go to Report. If the Glossary has a section for flagged ambiguities, add a line there for each conflict the user resolved.
- **Write** the entry. Settle the checkout as [the worktree reference](references/worktrees.md) says, and make a new worktree now if one is needed. Put it into the right section of the Glossary there, in its form. Commit as the worktree reference says, through `lucid:git`.
- **Report** the entry, or the existing term you recommended instead, the conflicts and how each was resolved, and the number of files that still use an avoided alias. For a new entry, give the full path of the Glossary and the branch. In a worktree of a Mission, end with the question what happens to the branch, as the reference says.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Leave the user's checkout as it is, unless they asked for edits there. Merge or push only after a yes.
- Ask one question at a time.
- The definition says what the term is, not how to use it, in one or two sentences.
- Every alias names only this meaning.
- Change no other entry unless the user agrees.
- Change none of the files that still use an avoided alias.

## Definition of done

One settled entry in the Glossary, in its form, with its `_Avoid_` aliases, or the existing term recommended and nothing written. One meaning stands and the user did not object to it. Every conflict is shown, and each is resolved or left open by the user. Stop when the report is given.

## Boundaries

- Finding which concepts a person, a text or a codebase uses is a search for knowledge. This skill starts from a term already in hand.

In that case, stop and hand back to the Front Door.
