---
name: dream
description: "Moonshot catalyst that stretches what seems possible, and ends in one goal with a finish line. Use when the user has no goal, wants ideas for one, or has one with no finish line."
---

## North star

The user has one goal worth their effort, and a stranger could tell whether it is reached.

## Principles

- A dream stretches and then commits, because a goal picked from a narrow view is smaller than it could be, and a wide view with no pick leads nowhere.
- Which goal is worth their effort is the user's to say, because only they carry it out. So is when it is done.

## Moves

Input: a topic, or nothing, from a user who wants a goal worth pursuing, or a goal without a finish line. Check it first. If the goal has a finish line already, or it is one question that sources can answer, say in one line that this skill settles a goal. Then, if the user sent it, handle it with the Front Door whose description fits, or without a skill. If it deletes something, delete nothing and name the skill that fits.

Take the moves in this order. For a goal that the user brings, go from Resume straight to Draw the finish line: write no other goals.

- **Resume**: With a topic or a goal, Delegate to [workspace](../workspace/SKILL.md) to resume its Mission: read that skill and follow it. If a Mission holds a `dream-<topic>.md` without a pick, start from that file: show its goals and ask for the pick. If the log of an older expedition is there, take its findings into the checks.
- **Find what they care about**: Find the first answer: what the user cares about. If the request does not say it, ask, as an open question in plain text. With no topic, ask what they would change if they could. Then push past that answer. A first answer is often a value, such as "being useful", and no goal follows from it. Ask what it looks like in practice: when it last mattered, who was in it, and what stood in the way. Ask one question at a time, three at most in this move, until the answers name one real situation, with who is in it and what goes wrong or is missing.
- **Write four goals**: Write four goals, one on each rung:
  - _modest_: within reach with what the user has and knows today;
  - _ambitious_: needs one thing that is missing today, such as a skill, a partner or a result;
  - _very ambitious_: needs several such things, and nobody the user named has done it;
  - _wildly ambitious_: past what the user named as possible. It removes the problem instead of easing it, or reaches far more people.

  Each goal is one sentence that builds on the situation they described, in the user's words. It names an outcome and who has it, not a task: "new colleagues find answers without asking anyone", not "write a FAQ". Under each goal, name two or three conditions: what would have to be true for it to be within reach. Evidence could confirm or refute each, and the goal turns on the first one most. Mark each `unchecked`.
- **Offer the goals**: Write the four goals in one message, each with its rung and its conditions. It comes also when the request already names the pick. Then save them, and only then ask which one the user picks. If they change a goal's wording, their wording holds. If they pick none, take what they say is missing, keep the four as rejected for that reason, and go back to Write four goals.
- **Draw the finish line**: Write the goal in one sentence that a stranger would understand, and three to five checks that tell when it is reached:
  - Each is one thing that a person can do or see, with a yes or a no, and a number where one is needed.
  - One starts with "Never:" and says what must never go wrong.
  - If the goal is meant to hold in general, such as for "any" or "every" case, the checks try two real cases that are unlike each other, with everyday examples and not only printed ones.

  Add what is out: what a reader could take for a part of it. Save the draft, show all of it in one message, and ask whether this is the finish line. It can still change when the plan is approved. Take their changes and ask again, until they agree.
- **Save**: Delegate to [workspace](../workspace/SKILL.md) to save `dream-<topic>.md`, in the form of [the dream file](references/file-form.md), in the Mission that Resume found or in a new one, and say that a dream needs no worktree. `<topic>` is the topic, or without one a short name for the situation.
  - _The offered goals_: `status: open`, `next: pick a goal`, `waits-for: you`, and the four with their conditions under "Offered goals". A new Mission gets the goal "Find a goal for <topic>".
  - _The draft_: `status: open`, `next: agree to the finish line`, `waits-for: you`, and the checks under "Draft of the finish line". A goal that the user brought opens the Mission in their words.
  - _The agreed finish line_: `status: done`, without the draft. Have the goal of the Mission changed to the agreed sentence, if it is another one, and the checks and what is out written under "Finish line" in `mission.md`. The Mission stays `open`, with the next phase as its `next`.
- **Reply**: Reply with the goal, its finish line, any conditions, each rejected goal in one line, and the path of the file. End with an offer, the first of these that has something to do, and why: [exploring](../exploring/SKILL.md) with `<the goal>` when facts are missing, [planning](../planning/SKILL.md) with `<the goal>` when the facts are known and choices are open, [building](../building/SKILL.md) with `<the goal>` when nothing is left to decide.

## Invariants

- A link is relative to the file it stands in. To Delegate is to read the linked file and follow it. Read a file that starts with `generated-from` once: its copy of the same name in another skill's folder says the same.
- Follow [the phase rule](references/phases.md) as Dream, and open each reply with its status line.
- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Each question stands in a message of yours. When the request already holds its answer, still write the question before you take that answer. When nobody is there to answer, take the reading that you would recommend, record it as an assumption, and go on: only the finish line stays a draft.
- Check nothing in sources: whether a check can pass is found out later, from the saved goal.
- The four goals differ in reach and not only in wording. Recommend none of them.
- The file records what happened and nothing else.
- Follow [the secrets rule](references/secrets.md): name a person by role.
- Start no next phase yourself: that is the user's next request, or the skill that asked for the finish line goes on.

## Definition of done

One goal that the user picked or brought, saved in a Mission as `dream-<topic>.md`, with any rejected goals and their conditions, its agreed finish line in `mission.md`, and the reply. Stop when the reply is given, or when the user stops and the goals or the draft are saved as `open`.

## Boundaries

- Finding out what is true for a goal is not dreaming: a dream ends when the finish line is agreed.
- Planning how to reach a goal is not either.
- For these, do as Input says.
