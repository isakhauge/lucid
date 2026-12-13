---
name: thinking-decompose-problem
description: Decomposes a problem into its first principles and its smallest independent parts.
disable-model-invocation: true
argument-hint: "[the problem]"
metadata:
  domain: thinking
  task-type: judgment
  deliverable: first principles and the smallest independent parts
  version: 0.1.0
  status: active
---
Input: a problem, as text or as a file.

1. Classify the input. If it is an approved plan that needs tickets, name `planning-slice-plan` and stop. If the user needs to know how existing code works, name `inquiry-explore-codebase` and stop. If it is one idea to judge, name `thinking-critique-idea` and stop. Done when the input is a problem to take apart.
2. State the problem as one question, with its goal and its constraints. Read every file it names. Done when the question, the goal and the constraints are stated.
3. Find the first principles. List what is known to be true: facts, measurements, and hard limits such as physics, law, budget or deadline. List apart from them each convention or assumption, the "how it is usually done", and mark it as one. Done when every item is marked as a fact or as a convention.
4. Split the problem into parts. Split each part again until each one can be solved without first solving another one. When a part needs the output of another part, name that dependency. Done when each smallest part is independent, or its dependency is named.
5. Check the split. The parts together must cover the whole problem, and no two parts may overlap. Done when you find no gap and no overlap.
6. Report the question, the first principles, and the parts as a nested list with their dependencies. Name the part to start with: one with no dependency and the most uncertainty. Done when the reply holds the three parts and the starting part.
