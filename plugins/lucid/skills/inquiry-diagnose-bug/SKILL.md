---
name: inquiry-diagnose-bug
description: Diagnoses a bug's root cause, with evidence. Only loaded when Delegated by lucid:inquiry; not for direct use.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a root cause with evidence, and no fix
  version: 0.2.0
  status: active
---
Input: a symptom: something that behaves differently from what the user expects.

1. Check the input. If nothing is broken, or the cause lies in a system the user cannot show you, such as a third-party service or another machine, say so and stop: the Front Door routes the request. Code the user pasted counts as input. Done when the input is a symptom to diagnose.
2. State the symptom: what the user expects, what happens instead, how to make it happen, where, and since when. Ask the user for any of these you cannot find. Done when the symptom is stated in those five parts.
3. Reproduce it. Run the failing test, command or request, and keep the output as evidence. Write no file to the project: run a snippet inline from the shell, such as `node -e '…'`. If it does not reproduce, say so, and collect logs, inputs and versions instead. Done when you have the failing output, or the evidence that stands in for it.
4. List the hypotheses that could explain the symptom, most likely first. For each one, write the check that would prove it wrong. Done when each hypothesis has a check.
5. Run the checks, most likely first. Read the code, run commands, compare with the last version that worked (`git log`, `git diff`, `git bisect`), and shrink the input that triggers the bug. Add temporary logging only with the user's agreement, and remove it afterwards. Done when every hypothesis but one is proved wrong, or all of them are and you return to step 4.
6. Confirm the root cause. Explain the chain from the cause to the symptom, one link at a time, each with its evidence: a `file:line`, an output or a commit. Tell the root cause apart from the trigger that exposed it. Done when every link has its evidence.
7. Deliver the diagnosis: the symptom, the root cause, the evidence chain, how you confirmed it, and one line on where a fix would go. Change no code. If the user asks for the fix, give the diagnosis first, then leave the fix to them or to a separate request. Done when the reply holds all five parts.
