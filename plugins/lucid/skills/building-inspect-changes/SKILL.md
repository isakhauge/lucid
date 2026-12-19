---
name: building-inspect-changes
description: Inspects a diff against standards and spec. Internal to lucid:building.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: two separate lists of findings on a diff, one against the standards and one against the spec
  version: 0.1.0
  status: active
---
Input: changes to review: a branch, a pull request, a commit range or uncommitted work.

1. Check the input. If there is no change to read, or the user wants the structure of a whole codebase judged, say so and stop: the Front Door routes the request. Done when the input is a change.
2. Fix the range. Take the start that the user named. Otherwise use the point where the branch left the main branch, and say so. Check that the start exists and that the diff is not empty. Include uncommitted work when the user asks for it or when it is all there is. Done when one command prints the whole diff.
3. Find the spec: what the change was asked to do. Look at what the user gave, then the tickets and the plan in `.lucid/`, found as [the workflow file reference](references/workflow-files.md) says, then the issues that the commits or the pull request name, then the spec files in the repo. If there is none, ask the user once. Done when you have the spec, or know that there is none.
4. Find the standards: every file that says how code is written here, such as `CONTRIBUTING.md`, `CODING_STANDARDS.md`, `CLAUDE.md` and `AGENTS.md`, and the domain documents as [the domain document reference](references/domain-docs.md) says. Add [the list of code smells](references/code-smells.md). Done when the list of sources is complete.
5. Review on the two axes apart, with one subagent each if available, so that neither colors the other. Give each one the diff command and its own sources.
   - _Standards_: where the diff breaks a documented rule, with the rule and its file. Then the smells, each marked as a judgment call. A documented rule wins over a smell. Skip what the project's tools already check.
   - _Spec_: what was asked for and is missing or partial, what was added and not asked for, and what looks done and is wrong. Quote the line of the spec for each. With no spec, skip this axis and say so.

   Done when both axes have read the whole diff.
6. Check each finding against the code around it, and drop the ones that do not hold. For wrong behavior, give an input and the wrong result it leads to. Done when each finding has its `file:line` and its evidence.
7. Deliver the two lists under "Standards" and "Spec", worst first in each. Do not merge them or rank one against the other, because a change can pass one and fail the other. End with the count and the worst finding of each. Save the same lists to the Workflow File `review-<branch>.md`. Change no code, and post nothing to a pull request unless the user asks. Done when the reply and the file hold both lists.
