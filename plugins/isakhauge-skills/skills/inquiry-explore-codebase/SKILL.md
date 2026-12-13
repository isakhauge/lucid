---
name: inquiry-explore-codebase
description: Explores an area of code and maps how it works, by its symbols, call paths and data flow. Not for a map of skills, see authoring-explore-skills.
disable-model-invocation: true
argument-hint: "[the area, feature or question about the code]"
metadata:
  domain: inquiry
  task-type: mixed
  deliverable: a map of how an area of code works (symbols, call paths, data flow)
  version: 0.1.0
  status: active
---
Input: an area of code, a feature, or a question about how code in this project works.

1. Classify the input. If something is broken and the user needs the cause, name `inquiry-diagnose-bug` and stop. If the answer lies outside this project, name `inquiry-research-question` and stop. Done when the input is a question about this project's code.
2. Find the entry points: the commands, routes, handlers, jobs or exported functions where the behavior starts. If the project has a code graph or symbol index, query it first. Otherwise search for the names the user gave, then for their callers. Done when each entry point has a file and line.
3. Trace each call path from its entry point to its effects, one hop at a time. Read the code at every hop, and record the symbol and its `file:line`. Where a call is dynamic, such as a callback, an event or an interface, find the code that runs and say how it is chosen. Done when every path ends at an effect, such as a write, a response, an external call or a return to the caller.
4. Follow the data: where each key value is created, how it changes, and where it is stored or sent. Done when each key value has its source and its sink.
5. Note the edges of the area: configuration, external services, side effects, and the tests that cover it. Done when each edge has a file and line.
6. Check the map. Every hop and every data step must come from code you read, not from a name. Mark the ones you inferred. Change no code. Done when each step is confirmed or marked as inferred.
7. Deliver the map: a summary in three sentences, the entry points, the call paths as lists of `file:line` steps, the data flow, the key types, the tests, and the open questions. Done when the reply holds all seven parts.
