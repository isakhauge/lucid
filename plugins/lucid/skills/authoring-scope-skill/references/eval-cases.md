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
/isakhauge-skills:<name> <the input, phrased as a person would type it>
```

- Tag trigger cases `trigger` and quality cases `quality`. Also tag a case `repo` when it needs this repo: the Eval Runner then runs it in a copy of the repo at its working state.
- A User-invoked Skill loads only by its slash command, so every case starts with it. A trigger case then tests what the skill does with the input: a positive case does the job, and a near-miss negative, with input that belongs to a sibling skill, names that sibling and writes nothing.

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

A near-miss negative asserts the redirect and the absence of writes:

```markdown
---
type: tool_used
tool: Write
min: 0
max: 0
---
```
