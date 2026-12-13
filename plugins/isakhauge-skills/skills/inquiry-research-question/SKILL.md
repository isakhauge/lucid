---
name: inquiry-research-question
description: Researches a question in high-trust primary sources, and answers it with citations.
disable-model-invocation: true
argument-hint: "[the question]"
metadata:
  domain: inquiry
  task-type: mixed
  deliverable: findings from high-trust primary sources, with citations
  version: 0.1.0
  status: active
---
Input: a question whose answer lies outside the conversation, such as in the docs of a product, a standard, a paper or a data set.

1. Classify the input. If the question asks how the code of this project works, name `inquiry-explore-codebase` and stop. If something is broken and the user needs the cause, name `inquiry-diagnose-bug` and stop. If the user wants to talk a plan through, name `inquiry-grill-plan` and stop. Done when the input is a question for outside sources.
2. Restate the question in one sentence, split it into sub-questions, and say what a complete answer looks like. Done when each sub-question has a form of answer, such as a number, a yes or no with its conditions, or a list.
3. Search for primary sources first: the official docs, specs and standards, source code, release notes, papers and the data that the publisher itself gives. Use secondary sources, such as well-known references, to find primary ones. Use a forum or a blog only when a primary source confirms it. Done when each sub-question has at least one primary source to read.
4. Read each source. For each claim you take from it, record the URL, the section, and the version or date it applies to. Cite only sources you opened and read. Done when every claim has its source.
5. Cross-check. Back each key claim with one primary source, or with two secondary sources that do not copy each other. If sources disagree, keep both claims, and say which version or date each one applies to. Done when every key claim is confirmed, or is marked unconfirmed.
6. Deliver. Give the answer first. Then give the findings for each sub-question with inline citations, the conflicts, what stays unknown, and the list of sources. Mark every unconfirmed claim. Done when the reply holds all five parts.
