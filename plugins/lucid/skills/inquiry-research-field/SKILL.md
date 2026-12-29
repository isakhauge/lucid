---
name: inquiry-research-field
description: Researches a field. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a map of a research field, and findings from the sources picked from it
  version: 0.4.0
  status: active
  requires: lucid:workspace
---
## North star

The user sees the whole field with its thin spots, and can trust each claim about it exactly as far as its marks say.

## Moves

Input: a whole field or topic to learn in breadth, then in depth.

1. Check the input. If it is not a field to survey in outside sources, say what it is instead and stop: the Front Door routes the request. Done when the input is a field.
2. Delegate to `lucid:workspace` to resume the topic's Mission, and save each file below through it. If the topic has files, resume at the first phase whose file is missing or `open`, unless the user calls it done. Otherwise, state the field, its boundary and the user's goal, and save them in `research-<topic>-map.md` as `open` before the first search, with the `Given:` lines of [the research file rule](references/research-files.md), also for each subagent. Done when the phase to run is known.
3. Map. Run a *systematic mapping study* in three bands: *established* (consensus knowledge, mature practice), *frontier* (emerging work) and *speculative* (fringe science, protoscience, unproven ideas). Find 5 to 10 papers or other primary sources per band, with one subagent per band if available, and read their abstracts. If you can choose a subagent's model, give these the cheapest one: they collect, and you judge. A subagent's band is only where it searched, so set the band and the subtopic of each source yourself. Record URL, date, band, subtopic and main claim. Then follow the trail from the two or three best sources of each band: first their references, then later work that cites them. Stop after a round that adds no new subtopic or main claim, or after two rounds, and say which in the map. Save `research-<topic>-map.md`: a grid of subtopics by band, with the thin cells marked, and the model that read the abstracts if it was not yours. Done when each band has its sources, or a reason for fewer, and the trail reached its stopping point.
4. Pick two sets of three sources, with none in both. *Gap analysis*: search once more in each thin cell worth pursuing, as it may only be undersampled. Add the results to the map, and pick from the cells that stay thin. *Information foraging*: pick the strongest *information scent*: the most expected yield for the effort. Save `research-<topic>-picks.md` as `open`. For each pick, give the reason, its closest other source on the map, and what it adds to that one. List the other sources of the map as rejected, each with its reason in one line, as [the research file rule](references/research-files.md) says. The reply shows the map in its three bands, then the picks under two headings, `Gap analysis` and `Information foraging`, with the reason beside each pick. Then ask the user to confirm or change the picks. Set `done` only after that. Done when the user confirmed.
5. Dive. Read each pick in full, with one subagent per set if available, on the session's model, because reading in full needs judgment. Keep the text of each source and a full report on it, as [the research file rule](references/research-files.md) says, with the effect on the map in the report. A saved report is not made again. Do the same for any other source that you will cite. If the full text is closed or a fetch fails, look for an open copy once. Without one, go on with what you have, and mark its claims `abstract only`. Steps 6 and 7 follow either way. If the user brought the picks, save them in `research-<topic>-picks.md` too. Done when every source that you will cite has its report, and its text if it is open.
6. Cross-check. Band each key claim by its own support, not its source's band. Mark claims that rest on one source as single-source, and keep both sides of a conflict. Then check each key claim against its source, also one that a subagent or a saved file gave you. Open the passage behind it again, and compare the number, the unit, the date, the scope and the strength. A source on the right subject can still not say what you claim. Correct the claim to what the passage states, mark it unconfirmed, or remove it. Done when each key claim has its band and says no more than its passage.
7. Deliver what is settled, moving and speculative, then the findings per source, the conflicts, the remaining gaps and the sources. Write every claim in this form:

   `- <claim> (<source, as a link>; <band>; <support>; <access>)`

   - _Band_: `established`, `frontier` or `speculative`. Word a speculative claim as what its source reports, such as "the authors report".
   - _Support_: `single source`, or the number of sources that back it, each with its link.
   - _Access_: `full text`, `passages only` or `abstract only`.

   A line that holds two claims becomes two lines. The marks stand on each line, also in a short reply, a summary or a table: one remark such as "all single source" does not replace them. Give each source the path of its report. Save it all to `research-<topic>-findings.md` first. Then build the reply from that file: copy its claim lines as they stand, each with its link and its three marks, and retell none of them in other words. If the reply must be shorter, copy fewer lines. Done when the reply and the file hold every part, and every claim has its link and its three marks.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Cite only sources you opened.
- Write every claim about the field as `- <claim> (<source, as a link>; <band>; <support>; <access>)`, one claim for each line, in every part of the reply.
- Set the picks to `done` only after the user confirmed them.
- Each key claim says no more than its passage: "may" is not "must", and one group is not everyone.
- A source that you cannot read in full never stops the study.

## Definition of done

A map of a research field, and findings from the sources picked from it: what is settled, moving and speculative, the findings per source, the conflicts, the remaining gaps and the sources. Every claim has its link and its three marks. Stop when the reply and the file hold every part.
