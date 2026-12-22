---
name: dream-elicit-goal
description: Elicits one goal that the user picks. Internal to lucid:dream.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: one goal that the user picked, saved in a Mission with the rejected goals and the conditions for each
  version: 0.1.0
  status: active
  requires: lucid:workspace lucid:expedition
---
## North star

The user has picked one goal worth their effort, after seeing goals larger than they thought possible, and a stranger would understand it.

## Principles

- A dream stretches and then commits, because a goal picked from a narrow view is smaller than it could be, and a wide view with no pick leads nowhere.
- Which goal is worth their effort is the user's to say, because only they carry it out.

## Moves

Input: a topic, or nothing, from a user who wants a goal worth pursuing. Check it first. If the user already has a goal and wants to pursue or plan it, or asks one question that sources can answer, say so and stop: the Front Door routes the request.

Take the moves in this order. The four goals stand in a message before anything is saved.

- **Resume**: With a topic, Delegate to `lucid:workspace` to resume a dream on it: load that skill with the Skill tool. It knows the home of Missions, so the search for saved files is its work and not yours. If a Mission holds a `dream-<topic>.md` without a pick, start from that file: show its goals and go to Offer the goals.
- **Find what they care about**: Find the first answer: what the user cares about. If the request does not say it, ask, as an open question in plain text. With no topic, ask what they would change if they could. Then push past that answer. A first answer is often a value, such as "being useful", or a field, and no goal follows from either. Ask what it looks like in practice: when it last mattered, who was in it, and what stood in the way. Ask one question at a time, three at most in this move, until the answers name one real situation, with who is in it and what goes wrong or is missing.
- **Write four goals**: Write four goals, one on each rung:
  - _modest_: within reach with what the user has and knows today;
  - _ambitious_: needs one thing that is missing today, such as a skill, a partner or a result;
  - _very ambitious_: needs several such things, and nobody the user named has done it;
  - _wildly ambitious_: past what the user named as possible. It removes the problem instead of easing it, or reaches far more people than the user had in mind.

  Each goal is one sentence that builds on the situation they described, in the user's words. It names an outcome and who has it, not a task: "new colleagues find answers without asking anyone", not "write a FAQ". Under each goal, name two or three conditions: what would have to be true for it to be within reach. A condition is a statement that evidence could confirm or refute, and the first one is the one that the goal turns on most. Mark each `unchecked`.
- **Offer the goals**: Write the four goals in one message, from modest to wildly ambitious, each with its rung and its conditions. This message comes before any save, also when the request already names the pick: the user sees what they chose among. Ask in the same message which one the user picks. Keep that order in the dialog. If they change a goal's wording, their wording holds. If they pick none, take what they say is missing, keep the four as rejected for that reason, and go back to Write four goals. If they stop, go to Save, with `status: open`, the goals under "Offered goals" and `next: pick a goal`.
- **Read it as a stranger**: Read the picked goal as a stranger would. If a word in it can mean two things, or nothing says how to tell that it is reached, settle that with the user and correct the sentence.
- **Save**: Delegate to `lucid:workspace` to save the result as `dream-<topic>.md`, with `status: done` for this file, in the Mission that Resume found, or in a new one whose goal is the picked sentence, word for word. `<topic>` is the topic, or without one a short name for the situation. The Mission itself stays `open`: its goal is not reached yet. Say in the request that a dream needs no worktree, and set `next` to "start an expedition from the goal in `dream-<topic>.md`". Below its opening lines the file holds:

  ```markdown
  # Dream: <topic>

  ## Goal

  <the picked goal, in one sentence>

  - Rung: <rung>
  - Reached when: <how to tell>
  - Picked on <YYYY-MM-DD>: <the user's reason, or "no reason given">

  ## What would have to be true

  1. <the condition that the goal turns on most>. Unchecked.
  2. <condition>. Unchecked.

  ## What the user cares about

  - Asked: <question>. Answered: <the answer, in the user's words>

  ## Rejected goals

  - <rung>: <goal>. Would have to be true: <its conditions>. Rejected because <reason>.

  ## Assumptions

  - <a gap that nobody answered, and what was assumed>
  ```

  The reason for a rejected goal is the user's, or else what the pick has that this goal lacks.
- **Reply**: Reply with the goal, when it counts as reached, its conditions, each rejected goal in one line, and the path of the file. End with an offer in plain text: `/lucid:expedition <the goal>` pursues it, and starts with the condition that the goal turns on most.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Each question stands in a message of yours. When the request already holds the answer to a question, still write the question in a message before you go on, and then take that answer: the user sees which question their words answered. When nobody is there to answer, take the reading that you would recommend, record it as an assumption, and go on to the save.
- Check nothing in sources: whether a goal can be reached is found out later, from the saved goal.
- The four goals differ in reach and not only in wording.
- The picked goal has one line on when it counts as reached.
- Recommend none of the four goals.
- The file records what happened and nothing else: an answer that the request held is recorded as such.
- "Not picked" is no reason for a rejected goal.
- Follow [the secrets rule](references/secrets.md): name a person by role.
- Start no expedition: that is the user's next request.

## Definition of done

One goal that the user picked, saved in a Mission as `dream-<topic>.md` with the rejected goals and the conditions for each, and a reply that ends with the offer of an expedition. Stop when the reply is given, or when the user stops and the offered goals are saved as `open`.
