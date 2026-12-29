---
name: handoff-clear-files
description: Clears handoffs. Internal to lucid:handoff.
user-invocable: false
metadata:
  task-type: sequential
  deliverable: a home of handoffs without the ones the user chose to delete
  version: 0.3.0
  status: active
---
## North star

Exactly the handoffs that the user confirmed are gone, and no open work was lost by surprise.

## Moves

Input: the handoffs to delete: one or more by topic or path, those of a kind such as every `taken` one, or all. A user who says "clear" means the same. With none named, the user chooses from the list.

1. Check the input. If the user wants to write a handoff or go on from one, say so and stop: the Front Door routes the request. If they mean Missions or other files, say that this deletes handoffs only, and stop. Done when saved handoffs are to be deleted.
2. Read [the handoff file reference](references/handoffs.md), and find both places that it names: the home of handoffs, `~/.lucid/handoffs/`, and `handoffs/` of each Mission, unless the user names other homes. If none holds a handoff, name the folders you looked in, say that there is nothing to delete, and stop. If one is a symbolic link, say where it points, and delete nothing in it. Done when you have the full path of each.
3. List every handoff in them. For each, give its topic, its Mission if it lies in one, its `created`, its `status`, its `repo` and its `next`, read from the opening lines. A handoff is a file directly in one of these folders, named and opened as the reference says. List anything else as "not a handoff". Done when every entry is listed.
4. Match the input to the list. If it names no handoff, or one that is not there, ask the user to choose from the list. "All" means the handoffs of every repo and every Mission, so say that. Done when each chosen file is on the list.
5. Ask the user to confirm, even when the request already said to delete. Show the full path of each chosen file, mark each one that is `open`, because nobody has gone on from it yet, and say that this deletes the files for good, also when the user said "clear". Then wait. If the user says no, stop. Done when the user answered.
6. Delete exactly the confirmed files. First read the opening lines of each again: if one changed since the list, leave it in place and say so. Done when each confirmed path is gone or explained.
7. Report what was deleted and what is left. Done when the report matches a new listing of both places.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Delete nothing before the user says yes to the list of full paths, even when the request already said to delete.
- Delete each file by its full path, with no wildcard.
- Leave each "not a handoff" entry, the folders themselves, a `.gitignore` and every other file of a Mission in place.
- Follow [the secrets rule](references/secrets.md) in what you show.

## Definition of done

Both places of handoffs without the ones the user chose to delete, and a report of what was deleted and what is left that matches a new listing. Stop when the report is given, there is nothing to delete, or the user says no.
