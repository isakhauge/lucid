---
name: inquiry-research-question
description: Researches a question in primary sources. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: findings from high-trust primary sources, with citations
  version: 0.3.0
  status: active
  requires: lucid:git
---
Input: a question whose answer lies outside the conversation, such as in the docs of a product, a standard, a paper or a data set.

1. Check the input. If it is not one question, narrow or broad, whose answer lies in outside sources, say what it is instead and stop: the Front Door routes the request. Done when the input is a question for outside sources.
2. Read [the workflow file reference](references/workflow-files.md), and resume the question's workflow if one is saved. Then restate the question in one sentence, split it into sub-questions, and say what a complete answer looks like. Done when each sub-question has a form of answer, such as a number, a yes or no with its conditions, or a list.
3. Search for primary sources first: the official docs, specs and standards, source code, release notes, papers and the data that the publisher itself gives. Use secondary sources, such as well-known references, to find primary ones. Use a forum or a blog only when a primary source confirms it. Done when each sub-question has a primary source to read, or is marked as having none.
4. Read each source. For each claim you take from it, record the URL, the section, and the version or date it applies to. Cite only sources you opened and read. Done when every claim has its source.
5. Cross-check. Back each key claim with one primary source, or with two secondary sources that do not copy each other. If sources disagree, keep both claims, and say which version or date each one applies to. Done when every key claim is confirmed, or is marked unconfirmed.
6. Deliver. Give the answer first. Then give the findings for each sub-question with inline citations, the conflicts, what stays unknown, and the list of sources. Mark every unconfirmed claim. Save the same five parts to the Workflow File `research-<topic>.md`. Done when the reply and the file hold all five parts.
