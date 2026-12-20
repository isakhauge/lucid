---
name: inquiry-diagnose-bug
description: Diagnoses a bug's root cause, with evidence. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a root cause with evidence, and no fix
  version: 0.3.0
  status: active
  requires: lucid:git lucid:workspace
---
Input: a symptom: something that behaves differently from what the user expects.

Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.

1. Check the input. If nothing is broken, or the cause lies in a system the user cannot show you, such as a third-party service or another machine, say so and stop: the Front Door routes the request. Code the user pasted counts as input. Done when the input is a symptom to diagnose.
2. Delegate to `lucid:workspace` to resume the symptom's Mission if one is saved. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then state the symptom: what the user expects, what happens instead, how to make it happen, where, and since when. Ask the user for any of these you cannot find. Done when the symptom is stated in those five parts.
3. Build the failing check before any theory: one command that fails because of this exact symptom and would pass without it. Read [the failing check reference](references/failing-check.md) for ways to build one, for a bug that comes and goes, and for a slow program. Write no file to the project but the Workflow File: run a snippet inline from the shell, such as `node -e '…'`, or keep a script in the system's temporary folder. Done when you ran the command and have its failing output, or you said what you tried and have the logs, inputs and versions that stand in for it.
4. Shrink the case. Take away one input, setting or step at a time, and run the check after each cut. Done when every part that is left is needed for the failure.
5. List three to five hypotheses that could explain the symptom, most likely first. For each one, write the check that would prove it wrong. Show the list to the user, who may know something that changes the order, and go on without waiting. Done when each hypothesis has a check.
6. Run the checks, most likely first, and change one thing at a time. Read the code, run commands, use a debugger, and compare with the last version that worked. Delegate to `lucid:git` to find what changed since then, or the commit that broke it, with the check from your failing case. Add temporary logging only with the user's agreement, start each line with one unique tag, such as `[DEBUG-a4f2]`, and afterwards search for the tag and remove every line. Done when every hypothesis but one is proved wrong, or all of them are and you return to step 5.
7. Confirm the root cause. Explain the chain from the cause to the symptom, one link at a time, each with its evidence: a `file:line`, an output or a commit. Tell the root cause apart from the trigger that exposed it. Done when every link has its evidence.
8. Deliver the diagnosis: the symptom, the root cause, the evidence chain, how you confirmed it with the command that fails, and one line on where a fix would go. Follow [the secrets rule](references/secrets.md) in the output you show or save. Change no code. If the user asks for the fix, give the diagnosis first, then leave the fix to the skill that sent the request, to the user or to a separate request. Save the same five parts to the Workflow File `diagnosis-<symptom>.md` through `lucid:workspace`. Done when the reply and the file hold all five parts.
