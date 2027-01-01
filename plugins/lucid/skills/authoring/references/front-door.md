# How a Front Door is drafted

Write the routing table first: `| Situation | Delegate to | Expect back | Next step |`, with one row for each Internal Skill in its `references/`, from its planned row, as a link to the file. The main Front Door, named with the Skill Domain's id, also has one row for each extra one that `layers.yaml` lists under `doors`; an extra one never names the main one. Then write the steps: match the request to one row, or do what the template says when no row fits; Delegate by reading the linked file and following it; compose the result; name the next step.

The frontmatter holds `name`, which is the folder's name, and `description`: the Identity Hook from its entry in `GLOSSARY.md`, then "Use when …", at most 300 characters. Add `compatibility` when the skill runs a script that needs a program, such as Bun. Use no other key: a key that only one agent reads changes nothing in the others. Keep the body under about 1,200 tokens.
