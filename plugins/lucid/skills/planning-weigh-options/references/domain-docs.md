<!-- generated-from: shared/references/domain-docs.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Domain documents

The permanent documents that say what a project's words mean and which decisions stand. Read them before the work, so that the result uses the project's language and reopens no settled decision by accident.

## Read

1. The Glossary: `GLOSSARY.md` at the repo root, or the file the project uses for its terms, such as `CONTEXT.md` or `docs/glossary.md`. If the root has a `GLOSSARY-MAP.md`, follow it to the Glossary of the area you work in.
2. The ADRs that touch the area: look in `docs/adr/`, or the folder the project uses, and in an ADR folder next to the code. Read the titles first, then open only the ones that apply.

If a project has neither, go on without them, and do not report that they are missing.

## Use

- Name each domain concept by its Glossary term, in tickets, test names, file names and replies. Use no alias that the Glossary tells you to avoid.
- If a concept you need has no entry, say so in one line of the result. It is a new term to define, or a sign that the project uses another word.
- If the result goes against an ADR, say which one and why it may be worth reopening. The user decides.

Reading these documents changes none of them.
