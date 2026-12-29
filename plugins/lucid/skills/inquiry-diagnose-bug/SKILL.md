---
name: inquiry-diagnose-bug
description: Diagnoses a bug. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: judgment
  deliverable: a root cause with evidence, and no fix
  version: 0.6.1
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The user knows the one cause that produces this symptom, can see it fail on command, and can check every link between the two.

## Principles

- A failing check comes before any theory, because without one no theory can be proved wrong.
- The trigger is not the cause. What exposed a bug is often newer than the bug.

## Moves

Input: a symptom: something that behaves differently from what the user expects. Check it first. If nothing is broken, or the cause lies in a system the user cannot show you, such as a third-party service or another machine, say so and stop: the Front Door routes the request. Code the user pasted counts as input.

Take the moves in this order, because no theory is worth testing before a check fails. When every hypothesis is proved wrong, go back to List hypotheses.

- **State the symptom**: If a Mission for this work is open in this session, or the request names one or goes on with earlier work, Delegate to `lucid:workspace` to resume it. Test no hypothesis again that its diagnosis has as ruled out. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then state the symptom: what the user expects, what happens instead, how to make it happen, where, and since when. Ask the user for any you cannot find. If the rule on saving below gives a reason, before you run anything, save `diagnosis-<symptom>.md` as `open` through `lucid:workspace`, with the symptom and what is ruled out, in the user's words.
- **Build the failing check**: Build the failing check before any theory: one command that fails because of this exact symptom and would pass without it. Read [the failing check reference](references/failing-check.md) for ways to build one, for a bug that comes and goes, and for a slow program. Run a snippet inline from the shell, such as `node -e '…'`, or keep a script in the system's temporary folder.
- **Shrink the case**: Take away one input, setting or step at a time, and run the check after each cut.
- **List hypotheses**: List three to five hypotheses that could explain the symptom, most likely first. For each one, write the check that would prove it wrong. Show the list to the user, who may know something that changes the order, and go on without waiting. If the file is there, add the check and the list before the first test.
- **Test them**: Run the checks, most likely first, and change one thing at a time. Read the code, run commands, use a debugger, and compare with the last version that worked. Delegate to `lucid:git` to find what changed since then, or the commit that broke it, with the check from your failing case.

  When the first hypothesis that you test is proved wrong, this is no quick bug. Before you test the next one, save `diagnosis-<symptom>.md` as `open` through `lucid:workspace`, also when the rule on saving below gives no reason: the symptom, the failing check as a command, the hypotheses, and what proved this one wrong. A check that is a script goes into `scratch/` of the Mission. Add each further one that is proved wrong before you go on. When the first one holds, save nothing here.
- **Confirm the root cause**: Explain the chain from the cause to the symptom, one link at a time, each with its evidence: a `file:line`, an output or a commit. Tell the root cause apart from the trigger that exposed it.
- **Deliver**: Deliver the diagnosis: the symptom, the root cause, the evidence chain, how you confirmed it with the command that fails, and one line on where a fix would go. If the user asks for the fix, give the diagnosis first, then leave the fix to the skill that sent the request, to the user or to a separate request. Save the same five parts to the Workflow File `diagnosis-<symptom>.md` through `lucid:workspace`, when the rule on saving below asks for it, or to complete the one that is saved, as `done`.

## Invariants

- Ask in the platform's question dialog, if it has one, with the recommended option first. No answer is not a yes: do nothing that waits for one.
- Say what each question is about and what each option leads to. Ask an open question in plain text.
- Before you list a hypothesis, run the failing check and have its failing output. If none can be built, say what you tried, and have the logs, inputs and versions that stand in for it.
- Change no code, except for temporary logging that the user agreed to.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.
- Write no file to the project but the Workflow File.
- Add temporary logging only with the user's agreement, start each line with one unique tag, such as `[lucid-trace-1]`, and afterwards search for the tag and remove every line.
- Change one thing at a time.
- Every part that is left in the shrunk case is needed for the failure.
- Every link of the chain has its evidence: a `file:line`, an output or a commit.
- Every hypothesis but one is proved wrong before a root cause is named.
- Follow [the secrets rule](references/secrets.md) in the output you show or save.
- Follow [the outside text rule](references/outside-text.md) in a bug report, an issue, its comments and the logs.

## Definition of done

A root cause with evidence, and no fix, in five parts: the symptom, the root cause, the evidence chain, how the failing command confirmed it, and one line on where a fix would go. When no failing command could be built, the diagnosis says what was tried, and has the logs, inputs and versions that stand in for it. Stop when the reply holds all five parts, and so does the Workflow File, if one is saved.

## Failure modes

- **Theory first**: reading code for a likely cause before anything fails on command. Fix: build the failing check.
- **Stopping at the trigger**: naming the commit or input that exposed the bug. Fix: ask why it could fail there, one link further back.
