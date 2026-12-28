---
name: inquiry-elicit-concepts
description: Elicits a person's concepts. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a list of the concepts a person uses in their domain, which they confirmed
  version: 0.2.2
  status: active
  requires: lucid:workspace
---
## North star

The list holds the concepts the person really works with, in their own words, and they recognize it as theirs.

## Principles

- A concept you suggest is a concept you lose. The person takes it over, and the list then shows your view and not theirs.
- Cases beat definitions, because people apply distinctions that they cannot state.

## Moves

Input: a domain the user knows from experience, and optionally material or a concept list to start from. Check it first. If it is not a domain whose concepts are to be drawn out of the user, say what it is instead and stop: the Front Door routes the request.

Set the frame first and Report last. Repeat Listen, Ask the next round and Update the list until a round adds no new Concept and changes no boundary, or the user stops.

- **Set the frame**: Delegate to `lucid:workspace` to resume the domain's Mission if one is saved. Then set the frame: the domain, what the concepts are for, and whose view counts. Read any material the user gave, so that you ask only what it leaves open. State the frame in one or two sentences, with your assumptions marked.
- **Open with a real case**: If the user already told one, go to Listen. Otherwise ask the user to walk through the last time they did the work, step by step, in their own words. Send the question with the frame above it.
- **Listen**: Listen for candidates in what the user said: the nouns they lean on, the distinctions they draw, and the rules they apply without explaining.
- **Ask the next round**: Each question is one sentence about one candidate or gap. Keep a second probe on the same word for the next round, because a person answers a stacked question only in part. Use a question dialog only for a choice between things the user already said. Pick the probe that fits the gap:
  - A distinction is missing: "Of these three, which two are alike, and how does the third differ?"
  - A reason is missing: "Why does that matter?"
  - A detail is missing: "How can you tell?"
  - A boundary is missing: "What looks like this and is not?"
  - A rule is missing: "When did this go wrong, or when did you make an exception?"
- **Update the list**: Update the list after each round, in the form that [the concept list reference](references/concept-list.md) gives. Read it before the first update. Save the list to the Workflow File `concepts-<domain>.md` through `lucid:workspace` each time.
- **Teach it back**: Explain the domain in a short paragraph that uses the Concepts, show the list, and ask the user what is wrong or missing. Correct it and ask again.
- **Report**: Report the confirmed list, with unconfirmed entries marked, the conflicts and the open questions. Save the same report to the same Workflow File, as `done` once the user confirmed it, and as `open` when they stopped before that.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- The questions of Open with a real case, Ask the next round and Teach it back are the exception. Ask them in plain text, because options would suggest an answer.
- Offer no concept, category or example answer of your own.
- Ask at most three questions in a round, and wait for the answers.
- Keep the user's words, with a quote for each candidate.

## Definition of done

A list of the concepts a person uses in their domain, which they confirmed, with unconfirmed entries marked, the conflicts and the open questions. Stop when the user confirms the list or stops, and the reply and the Workflow File hold it.
