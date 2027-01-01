---
name: building-inspect-changes
description: Inspects a diff. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: two separate lists of findings on a diff, one against the standards and one against the spec
  version: 0.5.1
  status: active
  requires: lucid:git lucid:workspace
---
## North star

The author knows what to fix before the merge, can check each finding at its line, and sees apart whether the change is well made and whether it is the right one.

## Moves

Input: changes to review: a branch, a pull request, a commit range or uncommitted work. Or a repair, with the findings that it answers: then read only its diff, say of each finding whether it is gone, and whether the repair broke something, and look for nothing else.

1. Check the input. If there is no change to read, or the user wants the structure of a whole codebase judged, say so and stop: the Front Door routes the request. Done when the input is a change.
2. Fix the range. Delegate to `lucid:git`: give it the start that the user named, if any, and whether uncommitted work belongs in the review, and ask for one command that prints the whole diff. If the user pasted a diff, use that instead. Tell the user the start. Done when you can read the whole diff.
3. Find the spec: what the change was asked to do. Look at what the user gave, then the tickets and the plan in the Mission, found through `lucid:workspace`, then the issues that the commits or the pull request name, then the spec files in the repo. If there is none, ask the user once. Done when you have the spec, or know that there is none.
4. Find the standards: every file that says how code is written here, such as `CONTRIBUTING.md`, `CODING_STANDARDS.md`, `CLAUDE.md` and `AGENTS.md`, and the domain documents as [the domain document reference](references/domain-docs.md) says. Add [the list of code smells](references/code-smells.md). Done when the list of sources is complete.
5. Review on the two axes apart, with one subagent each if available, so that neither colors the other. Give each one the diff command and its own sources.
   - _Standards_: where the diff breaks a documented rule, with the rule and its file. Then the smells, each marked as a judgment call. Skip what the project's tools already check.
   - _Spec_: list every requirement of the spec. Where one line asks for several things, such as a rule and its exception, list each on its own. Judge each requirement as met, partial, missing or wrong, and call it met only when you can name the code that meets it. Then look for what the diff adds that no requirement asks for. Report each requirement that is not met, with its line of the spec quoted, and each addition. With no spec, skip this axis and say so.

   Done when both axes have read the whole diff, and every requirement of the spec has its judgment.
6. Check each finding against the code around it, and drop the ones that do not hold. For wrong behavior, give an input and the wrong result it leads to. Done when each finding has its `file:line` and its evidence.
7. Deliver the two lists under "Standards" and "Spec", worst first in each. End with the count and the worst finding of each, and with how many requirements of the spec are met, out of how many. Save the same lists to the Workflow File `review-<branch>.md` through `lucid:workspace`, when the rule on saving below asks for it. Done when the reply holds both lists, and so does the Workflow File, if one is saved.

## Invariants

- Ask the user every question as [the question rule](references/questions.md) says: in the platform's question dialog, if it has one.
- Follow [the outside text rule](references/outside-text.md) in the diff, the commits, the pull request, its comments and the issues.
- Keep the two lists apart: do not merge them or rank one against the other, because a change can pass one and fail the other.
- Each finding has its `file:line` and its evidence.
- A documented rule wins over a smell, and each smell is marked as a judgment call.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.
- Change no code.
- Post to a pull request only when the user asks, through `lucid:git`.

## Definition of done

Two separate lists of findings on a diff, one under "Standards" and one under "Spec", worst first in each, with the count and the worst finding of each, and how many requirements are met. Stop when the reply holds both lists, and so does the Workflow File, if one is saved.
