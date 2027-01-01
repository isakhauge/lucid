# Record the answers of a grilling

## Entries in `plan.md`

Add one entry for each answer and each assumption, under its heading, and mark the `Open:` entry of a question that is answered or deferred as superseded. End a `Decided:` or an `Assumed:` from a decision ticket with its file, as in `(decisions/02-store.md)`:

```markdown
- <YYYY-MM-DD>: Decided: <the decision>. Why: <the reason>. Rejected: <each other option>, because <why it lost>.
- <YYYY-MM-DD>: Assumed: <the assumption>. Why: <the reason>.
- <YYYY-MM-DD>: Open: <a question that is still to ask>
- <YYYY-MM-DD>: Deferred: <the question>, until <the date or the trigger>.
```

Name every option that the user saw and did not take. Give the user's own reason. If they gave none, write "no reason given", with the one that came with the option they took. When an answer changes an earlier decision or corrects an assumption, mark the old entry as superseded, as the rules for Workflow Files say, and add the new one.

## What outlives the plan

These documents outlive `plan.md`:

- When an answer settles what a project term means, or goes against the Glossary, offer to define it. If the user agrees, Delegate it to [language](../../language/SKILL.md).
- When a decision is hard to reverse, would surprise a later reader, and chose one real option over another, offer an ADR. If the user agrees, Delegate it to [planning-record-decision](planning-record-decision.md).

Offer each one once, in the next round, and save the answer with that round.
