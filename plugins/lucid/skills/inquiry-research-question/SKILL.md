---
name: inquiry-research-question
description: Researches a question. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: findings from high-trust primary sources, with citations
  version: 0.7.0
  status: active
  requires: lucid:workspace
---
## North star

The question is answered in the first lines, and each claim behind the answer says exactly what its source says.

## Moves

Input: a question whose answer lies outside the conversation, such as in the docs of a product, a standard, a paper or a data set.

1. Check the input. If it is not one question, narrow or broad, whose answer lies in outside sources, say what it is instead and stop: the Front Door routes the request. Done when the input is a question for outside sources.
2. Delegate to `lucid:workspace` to resume the question's Mission if one is saved. If its `research-<topic>.md` is `open`, go on from the saved sources and reports, as [the research file rule](references/research-files.md) says what counts as saved: read none of those again, and take only the sub-questions that they leave open. Then restate the question in one sentence, split it into sub-questions, and say what a complete answer looks like. Done when each sub-question has a form of answer, such as a number, a yes or no with its conditions, or a list.
3. When the work is to be kept, save its start before you search or open anything, also a list of sources: have `lucid:workspace` save `research-<topic>.md` as `open`, with the question, its sub-questions, and a line `Given: <what the user said>` for each limit or address that they gave for the sources, in their words. The work is to be kept when the user says so or goes on with it later, when a Mission for it is open or named, or when another skill sent it with a Mission. Otherwise save nothing yet. Done when the file is there, or no reason is.
4. Search for primary sources first, and only where the `Given:` lines allow: the official docs, specs and standards, source code, release notes, papers and the data that the publisher itself gives. Use secondary sources, such as well-known references, to find primary ones. Done when each sub-question has a primary source to read, or is marked as having none.
5. Read each source. One command opens one source, and the next one waits until this one is saved. For each claim you take from it, record the URL, the section, and the version or date it applies to. Keep the text of each source that you will cite and a report on it, as [the research file rule](references/research-files.md) says, which also says when. With the first one that you save before the end, save `research-<topic>.md` as step 3 says, if it is not there yet. A source that answers one small question needs only a short report. Done when every claim has its source, and every such source its report, and its text if it is open.
6. Follow the trail from the two or three best sources. First read the references that they rest on for a key claim, then search for later work that cites, updates or replaces them. Stop after a round that changes no answer, or after two rounds, and say which. If a source settles its sub-question by itself, such as the standard in question, only check whether something later replaces it. Done when the stopping point is reached.
7. Cross-check. Back each key claim with one primary source, or with two secondary sources that do not copy each other. If sources disagree, keep both claims, and say which version or date each one applies to. Done when every key claim is confirmed, or is marked unconfirmed.
8. Check each key claim against its source before you deliver, also a claim from a saved file. Open the passage behind it again, and compare the number, the unit, the date, the scope and the strength. A source on the right subject can still not say what you claim. Correct the claim to what the passage states, mark it unconfirmed, or remove it. Done when each key claim says no more than its passage.
9. Deliver these five parts, in this order:
   - The answer, in the first lines.
   - The findings for each sub-question, with inline citations.
   - The conflicts, with each claim from a saved file or the user that its source did not support.
   - What stays unknown, and where the search stopped.
   - The sources, as a list at the end: each with its link, its version or date, and the path of its report. Write it out, also when the links stand in the text above.

   Save the same five parts to the Workflow File `research-<topic>.md` through `lucid:workspace`, and add the sources that you opened and rejected, with the reasons. If it is there already, complete it and set it `done`. Save each text and report that is not saved yet with it, in one step. Done when the reply and the file hold all five parts.

## Invariants

- Cite only sources you opened and read.
- Each key claim says no more than its passage: "may" is not "must", and one group is not everyone.
- Mark every unconfirmed claim.
- Use a forum or a blog only when a primary source confirms it.

## Definition of done

Findings from high-trust primary sources, with citations, in five parts: the answer, the findings for each sub-question, the conflicts, what stays unknown, and the sources. Stop when the reply and the file hold all five parts.
