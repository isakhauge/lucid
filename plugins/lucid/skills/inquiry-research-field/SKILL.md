---
name: inquiry-research-field
description: Researches a field, broad then deep. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a map of a research field, and findings from the sources picked from it
  version: 0.1.0
  status: active
  requires: lucid:workspace
---
Input: a whole field or topic to learn in breadth, then in depth.

1. Check the input. If it is not a field to survey in outside sources, say what it is instead and stop: the Front Door routes the request. Done when the input is a field.
2. Delegate to `lucid:workspace` to resume the topic's workflow, and save each file below through it. If the topic has files, resume at the first phase whose file is missing or `open`, unless the user says it is finished. Otherwise, state the field, its boundary and the user's goal. Done when the phase to run is known.
3. Map. Run a *systematic mapping study* in three bands: *established* (consensus knowledge, mature practice), *frontier* (emerging work) and *speculative* (fringe science, protoscience, unproven ideas). Find 5 to 10 papers or other primary sources per band, with one subagent each if available, and read their abstracts. Record URL, date, band, subtopic and main claim. Save `research-<topic>-map.md`: a grid of subtopics by band, with the thin cells marked. Done when each band has its sources, or a reason for fewer.
4. Pick two sets of three sources, with none in both. *Gap analysis*: search once more in each thin cell worth pursuing, because it may only be undersampled. Add the results to the map, and pick from the cells that stay thin. *Information foraging*: pick the strongest *information scent*: the most expected yield for the effort. Save `research-<topic>-picks.md` as `open`, with reasons. Show the map and the picks, and ask the user to confirm or change them. Set `done` only after that. Done when the user confirmed.
5. Dive. Read each pick in full, with one subagent per set if available. Record its question, method, result, limits and effect on the map. If the full text is closed, mark its claims as abstract-only. Done when each pick is read or marked.
6. Cross-check. Band each key claim by its own support, not its source's band. Mark claims that rest on one source as single-source, and keep both sides of a conflict. Done when each key claim has its band.
7. Deliver what is settled, moving and speculative, then the findings per source, the conflicts, the remaining gaps and the sources. Cite only sources you opened, give each claim its link and band, and never word a speculative claim as settled. Save it all to `research-<topic>-findings.md`. Done when the reply and the file hold every part.
