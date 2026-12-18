# Eval cases

The Eval Runner wraps `claude plugin eval`. Each case is a folder that holds `prompt.md` and one or more files in `graders/`.

## prompt.md

The frontmatter sets the run, and the body is the message a person types:

```markdown
---
tags: [trigger, repo]
max_turns: 20
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
<the request, phrased as a person would type it>
```

- Tag trigger cases `trigger` and quality cases `quality`. Also tag a case `repo` when it needs this repo, or when it holds a `skills/` fixture folder: the Eval Runner then runs it in a copy of the repo at its working state.
- Users reach an Internal Skill only through its Front Door, so its trigger cases live in the Front Door's `evals/trigger/`. Name them `<verb>-<case>`, after the verb of the skill they must reach. A positive case asserts that the Front Door Delegates to the skill. A `near-miss-<verb>-<case>` is a request close to the skill's job that the Skill Domain does not cover: it asserts that the Front Door Delegates to no skill and writes nothing.
- The Internal Skill holds one trigger case, `evals/trigger/direct-request/`: a request for its job, typed without a slash command, which asserts that the Front Door loads first.
- A quality case starts with the Front Door's slash command, `/lucid:<sd>`, and grades the Internal Skill's deliverable.

## Graders

One file per grader, `graders/<grader>.md`. Use the free types first:

| Type | Options | Passes when |
|---|---|---|
| `regex` | `pattern`, `flags`, `match`, `target` | the pattern is found in the target (`last_message`, `trace`, `files` or `{ source: file, path: … }`); `match: not_contains` requires absence |
| `tool_used` | `tool`, `input_match`, `min`, `max` | the tool was called between `min` and `max` times; `min: 0` and `max: 0` assert it was never called |
| `tool_order` | `before`, `after` | the first `before` call precedes the first `after` call |
| `file_exists` | `path`, `exists` | a file created in the run matches the glob, or none does with `exists: false` |
| `llm` | `focus`; the body is the rubric | a judge model passes the rubric; it costs money, so keep it for short outputs |

Give each case one grader on the result and one on the steps that produced it.

A positive case asserts the Delegation:

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<name>'
min: 1
---
```

A near-miss case asserts that no skill of the Skill Domain loads. A second grader asserts that nothing is written: `tool: Write` with `min: 0` and `max: 0`.

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<sd>-'
max: 0
---
```

The `direct-request` case asserts that the Front Door loads, and not only the Internal Skill:

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<sd>(?!-)'
min: 1
---
```
