# How a Skill Domain is opened

The user has agreed to its id, concern, Layer and Identity Hook.

1. Add the idea with the Harness MCP tool `skills-harness:suggest_add` (or `bun run harness suggest add "<idea>"`), find its id in the list that `bun run harness suggest` prints, then run `bun run harness suggest accept <id> --name <name> --text "<deliverable>" --concern "<concern>" --layer <n>`.
2. That adds a planned entry to `layers.yaml`, the Skill Domain's Glossary term and the planned capability. If the Harness sends the idea to the Improvement Loop or the scope bar refuses it, report why and stop.
3. End the new Glossary entry with the line `Its Identity Hook is _<hook>_.`, with the hook the user agreed to.
4. Write the Front Door's Skill Brief at `plugins/lucid/skills/<sd>/SKILL.md`, named with the Skill Domain's id, in the form that [the Skill Brief reference](skill-brief.md) gives, with a description by `FM-006` of at most 300 characters: the hook and a definition of intent, then "Use when …". It has no routing table yet.
