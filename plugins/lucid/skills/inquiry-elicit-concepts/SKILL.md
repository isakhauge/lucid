---
name: inquiry-elicit-concepts
description: Elicits a person's concepts. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a list of the concepts a person uses in their domain, which they confirmed
  version: 0.1.0
  status: active
  requires: lucid:workspace
---
Input: a domain the user knows from experience, and optionally material or a concept list to start from.

The questions of steps 3, 5 and 7 are the exception to [the question rule](references/questions.md). Ask them in plain text, because options would suggest an answer.

1. Check the input. If it is not a domain whose concepts are to be drawn out of the user, say what it is instead and stop: the Front Door routes the request. Done when the input is a domain that the user can speak about.
2. Delegate to `lucid:workspace` to resume the domain's Mission if one is saved. Then set the frame: the domain, what the concepts are for, and whose view counts. Read any material the user gave, so that you ask only what it leaves open. Done when you can state the frame in one or two sentences, with your assumptions marked.
3. Open with a real case. If the user already told one, skip to step 4. Otherwise ask the user to walk through the last time they did the work, step by step, in their own words. Offer no concept, category or example answer of your own, because the user would take it over. Done when the question is sent, with the frame above it, or a case is already there.
4. Listen for candidates in what the user said: the nouns they lean on, the distinctions they draw, and the rules they apply without explaining. Keep their words. Done when each candidate has a quote.
5. Ask the next round: at most three questions, and wait for the answers. Each question is one sentence about one candidate or gap. Keep a second probe on the same word for the next round, because a person answers a stacked question only in part. Use a question dialog only for a choice between things the user already said. Pick the probe that fits the gap:
   - A distinction is missing: "Of these three, which two are alike, and how does the third differ?"
   - A reason is missing: "Why does that matter?"
   - A detail is missing: "How can you tell?"
   - A boundary is missing: "What looks like this and is not?"
   - A rule is missing: "When did this go wrong, or when did you make an exception?"

   Done when the round is sent.
6. Update the list after each round, in the form that [the concept list reference](references/concept-list.md) gives. Read it before the first update. Save the list to the Workflow File `concepts-<domain>.md` through `lucid:workspace` each time. Repeat steps 4 and 5 until a round adds no new Concept and changes no boundary, or the user stops. Done when one of these holds.
7. Teach it back: explain the domain in a short paragraph that uses the Concepts, show the list, and ask the user what is wrong or missing. Correct it and ask again. Done when the user confirms the list, or stops.
8. Report the confirmed list, with unconfirmed entries marked, the conflicts and the open questions. Save the same report to the same Workflow File. Done when the reply and the file hold them.
