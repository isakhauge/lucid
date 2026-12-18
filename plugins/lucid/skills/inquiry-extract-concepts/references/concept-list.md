<!-- generated-from: shared/references/concept-list.md by `harness vendor`. Edit the source, then run `harness vendor`. -->
# Concept list

A concept list holds the Concepts of one domain, each with enough detail to tell it from its neighbors.

## Form

One entry per Concept, most central first. A word with two meanings gets two entries, each named with its context, such as "Account (Sales)" and "Account (Billing)":

- **Name**: the word its source uses. When the source has no word for it, write a short descriptive phrase and add "(not named in the source)".
- **Meaning**: one sentence that says what it is.
- **Boundary**: what it is not, against its nearest neighbor in the list.
- **Example**: one concrete case from the source. If you made it up, add "(invented)".
- **Relations**: its links to other Concepts in the list, each as a verb phrase, such as "an Order contains Lines".
- **Evidence**: where it comes from, such as a `file:line`, a quote from the text, or the person's own words. Where an entry goes beyond its evidence, mark that part "(inferred)".
- **Other words**: the synonyms the source uses for it, when there are any.

After the entries come two short lists: **Conflicts**, where one word has two meanings or two words may share one, and **Open questions**, which the source does not answer.

## Tests for an entry

- It is a Concept, not only a word: it has a meaning that someone in the domain relies on.
- Two entries differ in meaning, and not only in name. Merge them when no example fits one and not the other.
- One entry has one meaning. Split it when two examples need different rules.
