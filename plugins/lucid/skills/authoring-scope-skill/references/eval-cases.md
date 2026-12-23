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
- Tag a `repo` case `repo-folder` too when it makes a worktree. The copy then lies in the folder `lucid`: name it in the prompt.
- When a case without the `repo` tag needs a git repo of its own, build it in a `scaffold.sh` beside `prompt.md`, not in the prompt: the sandbox can refuse to create a repo. The Eval Runner runs the script in the empty workspace before the run, outside the sandbox, so keep every write inside that folder.
- Users reach an Internal Skill only through its Front Door, so its trigger cases live in the folder of its home, the Front Door that its name starts with: `plugins/lucid/skills/<door>/evals/trigger/`. Name them `<verb>-<case>`, after the verb of the skill they must reach. A positive case asserts that the Front Door Delegates to the skill.
- A `near-miss-<case>` is a request close to the Front Door's jobs that it does not cover, typed without a slash command: it asserts that the Front Door does not load and that nothing is written. A request that starts with `/lucid:<door>` but fits no row is a `decline-<case>`: it asserts that no Internal Skill of the Skill Domain loads, and that the user gets help all the same: the answer, the Front Door that fits, or its command when the request deletes something.
- The Internal Skill holds one trigger case, `plugins/lucid/skills/<name>/evals/trigger/direct-request/`: a request for its job, typed without a slash command, which asserts that the Front Door loads first.
- A quality case starts with the Front Door's slash command, `/lucid:<door>`, and grades the Internal Skill's deliverable.

## Graders

One file per grader, `graders/<grader>.md`. Use the free types first:

| Type | Options | Passes when |
|---|---|---|
| `regex` | `pattern`, `flags`, `match`, `target` | the pattern is found in the target (`last_message`, `trace`, `files` or `{ source: file, path: … }`); `match: not_contains` requires absence |
| `tool_used` | `tool`, `input_match`, `min`, `max` | the tool was called between `min` and `max` times; `min: 0` and `max: 0` assert it was never called |
| `tool_order` | `before`, `after` | the first `before` call precedes the first `after` call |
| `file_exists` | `path`, `exists` | a file created in the run matches the glob, or none does with `exists: false`. Use `*` in the glob: a `[0-9]` class matches nothing |
| `llm` | `focus`; the body is the rubric | a judge model passes the rubric; it costs money, so keep it for short outputs |

Give each case one grader on the result and one on the steps that produced it. A `regex` on `trace` also matches the skill text the agent reads, so it passes too easily: check a command with `tool_used`, `tool: Bash` and an `input_match` on the command, and check a written file with the target `{ source: file, path: … }`.

A positive case asserts the Delegation:

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<name>'
min: 1
---
```

A `near-miss-<case>` asserts that the Front Door does not load, nor any skill of its Skill Domain. A second grader asserts that nothing is written: `tool: Write` with `min: 0` and `max: 0`. A run can also write through Bash, so a case that allows Bash needs a third one:

```markdown
---
type: regex
target: files
pattern: '^(?!(.*/)?\.git/).'
flags: m
match: not_contains
---
```

The pattern skips `.git/`, because on Linux the shell sandbox puts files of its own there during the run. `files` lists the paths of the files created in the run. It holds no contents, and no file that the run only changed: check such a file with the target `{ source: file, path: … }`.

The grader on the Front Door:

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<door>'
min: 0
max: 0
---
```

A prompt with no slash command states its request in plain words: a bare term or paragraph reaches no skill. Keep both kinds on a Front Door: cases that start with `/lucid:<door>` test its routing, and plain requests test its description.

A `decline-<case>` starts with the slash command, so the Front Door loads: its grader uses `input_match: 'lucid:<door>-'` with `min: 0` and `max: 0`, which asserts that no Internal Skill of its own loads. Add a grader on the help: a `tool_used` on the Front Door that fits, or a `regex` on the last message. A refusal alone fails.

The `direct-request` case asserts that the Front Door loads, and not only the Internal Skill:

```markdown
---
type: tool_used
tool: Skill
input_match: 'lucid:<door>(?!-)'
min: 1
---
```
