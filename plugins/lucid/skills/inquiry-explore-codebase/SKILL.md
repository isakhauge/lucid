---
name: inquiry-explore-codebase
description: Explores code. Internal to lucid:inquiry.
user-invocable: false
metadata:
  task-type: mixed
  deliverable: a map of how an area of code works (symbols, call paths, data flow)
  version: 0.4.2
  status: active
  requires: lucid:workspace
---
## North star

The user can follow the behavior from where it starts to what it does, and open the code at every step.

## Moves

Input: an area of code, a feature, or a question about how code in this project works.

1. Check the input. If it does not ask how this project's code works, or it asks why something fails, say what it is instead and stop: the Front Door routes the request. Done when the input is a question about this project's code.
2. If a Mission for this work is open in this session, or the request names one or goes on with earlier work, Delegate to `lucid:workspace` to resume it, checking each saved step against the current code. Read the project's domain documents as [the domain document reference](references/domain-docs.md) says. Then find the entry points: the commands, routes, handlers, jobs or exported functions where the behavior starts. If the project has a code graph or symbol index, query it first. Otherwise search for the names the user gave, then for their callers. Done when each entry point has a file and line.
3. Trace each call path from its entry point to its effects, one hop at a time. Read the code at every hop, and record the symbol and its `file:line`. Where a call is dynamic, such as a callback, an event or an interface, find the code that runs and say how it is chosen. Done when every path ends at an effect, such as a write, a response, an external call or a return to the caller.
4. Follow the data: where each key value is created, how it changes, and where it is stored or sent. Done when each key value has its source and its sink, and the key types are named.
5. Note the edges of the area: configuration, external services, side effects, and the tests that cover it. Done when each edge has a file and line.
6. Check the map. Go over every hop and every data step. Done when each step is confirmed or marked as inferred.
7. Deliver the map: a summary in three sentences, the entry points, the call paths as lists of `file:line` steps, the data flow, the key types, the tests, and the open questions. Save the same seven parts to the Workflow File `code-<area>.md` through `lucid:workspace`, when the rule on saving below asks for it. Done when the reply holds all seven parts, and so does the Workflow File, if one is saved.

## Invariants

- Change no project file.
- Save the result only when one of these is true: a Mission for this work is open in this session or named in the request; the user asks to save, or says that the work goes on later or goes to someone else; the job stops unfinished; another skill needs the file; helper agents were used. Otherwise write no file, and end the reply with "Say 'save this' to keep it." If the user then says so, save the result as the reply gives it, and do none of the work again.
- Every hop and every data step comes from code you read, not from a name. Mark the ones you inferred.

## Definition of done

A map of how an area of code works, in seven parts: a summary in three sentences, the entry points, the call paths, the data flow, the key types, the tests and the open questions. Stop when the reply holds all seven parts, and so does the Workflow File, if one is saved.
