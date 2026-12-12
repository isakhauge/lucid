# Research: Claude Code signals available for skill telemetry

Issue: [#7](https://github.com/isakhauge/skills/issues/7) — "Research: Claude Code signals available for skill telemetry"

## Summary

Claude Code exposes three independent channels a local Harness could read to learn how a Skill performed: the session transcript JSONL files on disk, the hook system (synchronous callbacks fired at defined lifecycle points), and an opt-in OpenTelemetry (OTel) export of metrics, events and traces. All three carry enough structural signal — which tool ran, who invoked it, whether it errored, how long it took, whether the user interrupted it — to build the usage/eval/diagnostic data the Glossary assigns to the **Store**, without needing to read or retain prompt or file content. Two hook events, `UserPromptExpansion` and `PreSkillShellCommand`, are purpose-built around skill invocation and are the most direct signal available. The transcript schema already carries a dedicated `attributionSkill` string field that names which Skill produced a given assistant message, and per-session rollup fields (`totalCostUSD`, `totalToolDuration`, `totalLinesAdded`/`totalLinesRemoved`) that a Harness would otherwise have to derive by hand. Every channel defaults to recording metadata, not content; raw prompt and tool-body capture are each behind their own explicit opt-in flag.

## Transcript schema

Session transcripts are append-only JSONL files at `~/.claude/projects/<project>/<session>.jsonl` (on Windows, under the user's home directory in the same relative layout). Each line is one JSON record. Field names observed below come from inspecting the real schema of local transcript files on this machine; all example values in this document are synthetic — no transcript content, file path beyond this generic pattern, project name, or person/company name is reproduced here.

Top-level record `type` values seen: `assistant`, `user`, `system`, plus session-management record kinds (e.g. a record carrying session/title metadata, a record carrying which tools were used, a queue-operation record, a cost/mode-state record). Common fields present across most record types: `uuid`, `parentUuid`, `sessionId`, `timestamp`, `cwd`, `gitBranch`, `version`, `userType`, `isSidechain`, `entrypoint` (observed values: a CLI entrypoint, and two SDK entrypoints for the CLI-embedded and TypeScript SDK integrations).

**Assistant records** (`type: "assistant"`) additionally carry:
- `madeBy` (observed value: a model-generated marker, distinguishing model output from other synthetic records)
- `attributionAgent`, `attributionMcpServer`, `attributionMcpTool`, `attributionPlugin`, `attributionSkill` — attribution fields naming which agent, MCP server/tool, plugin, or **Skill** produced the message. `attributionSkill` is a string field: its presence and non-null value on an assistant message is the most direct transcript-native signal of skill attribution, independent of parsing tool-call names.
- `requestId`, `requestRef`, `requestedModel`, `effort`, `perTurnEffort`, `thinkingDisplay`, `thinkingDurationMs`, `promptCacheRequested`, `toolInputStreamMs`, `apiBlockIndex`
- `message` object with keys `role`, `type`, `model`, `content` (array of content blocks), `stop_reason`, `stop_details`, `stop_sequence`, `usage`, `context_management`, `container`, `diagnostics`, `input_transformations`

Content blocks inside `message.content[]` carry their own `type`. Observed types: `text`, `thinking`, `tool_use`. A `tool_use` block carries `id`, `name`, `input`, `caller`, `type`. The **Skill** tool appears here as `name: "Skill"` with an `input` object whose only key is `skill` (the skill identifier). Other tool names observed in the same sample: `Read`, `Bash`, `Edit`, `Grep`, `Glob`, `Write`, `WebSearch`, `WebFetch`, `Agent`, `AskUserQuestion`, `ToolSearch`, `SubagentHandback`, `StructuredOutput`, and MCP tools under an `mcp__<server>__<tool>` naming pattern.

**User records** (`type: "user"`) carry `message.content[]` blocks of type `text` or `tool_result`. A `tool_result` block carries `type`, `tool_use_id`, `content`, and `is_error` — the primary transcript-native error/failure signal for a tool call, including a Skill's own tool calls. User records also carry `promptId`, `promptSource`, `turnOrigin`, `turnPosition`, `turnPromptId`, `permissionMode`, `rowSource`, `sentAtMs`.

**System records** (`type: "system"`) carry `level`, `subtype` (an observed value summarizes a Stop hook's outcome), `hookCount`, `hookInfos`, `hookErrors`, `failedHookErrorIndexes`, `hookAdditionalContext`, `stopReason`, `preventedContinuation`, `toolUseID`, `hasOutput` — i.e. hook execution outcomes are themselves written back into the transcript, not only delivered live to a hook handler.

A `toolUseResult` field appears on some records carrying tool-call outcome detail; its shape is tool-specific. Observed key sets include: `{allowedTools, commandName, success}` (a command/skill invocation outcome), `{answers, questions}` (a question-asking tool), `{backgroundOutputPath, backgroundTaskId, interrupted, isImage, noOutputExpected, stderr, stdout}` (a backgrounded command, with an explicit `interrupted` boolean), `{content, filePath, originalFile, structuredPatch, type, userModified}` (an edit result, with a `userModified` flag — a direct correction/override signal), and `{content, filenames, mode, numFiles, numLines, totalLines, appliedLimit}` (a read-style result).

Other fields of note for permission and denial telemetry: `permissionDecision` is itself an object (not a bare string) carrying `decision` (`accept`/`reject`), `reasonType` (e.g. a classifier, a hook, a permission mode, a rule, or subcommand analysis), `reasonCode` (specific miss/match reasons), `ruleSource`, `source`, and `grantScope`. `toolDenialKind` (observed value: a permission-rule denial) and `isMeta` (a boolean marking synthetic/internal records) also appear.

Session-level rollup fields observed (likely on a session-summary or cost-state record rather than every line): `totalCostUSD`, `totalAPIDuration`, `totalAPIDurationWithoutRetries`, `totalDuration`, `totalToolDuration`, `totalLinesAdded`, `totalLinesRemoved`, `modelUsage`. These mean a Harness does not need OTel just to get per-session cost and tool-time totals; they are already in the transcript.

Subagent transcripts: a subagent's own transcript is stored in a nested `subagents/` folder beside the parent session file (confirmed by the Hooks reference's documentation of `agent_transcript_path` on `SubagentStop`, cf. Sources). Messages produced inside a subagent's context carry `parentUuid`/`isSidechain` plus (per the Agent SDK) a `parent_tool_use_id` and `agent_id` pairing them back to the invoking tool call.

## Hook events and payloads

Hooks are configured in JSON settings files (project, user, or managed scope) and receive JSON on stdin (command hooks) or as a POST body (HTTP hooks); every hook input shares common fields `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name` (source: Hooks reference, "Hook input and output" → "Common input fields").

Events most relevant to skill telemetry:

- **`UserPromptExpansion`** — fires when a user-typed slash command (including a Skill invoked by name) expands into a prompt before reaching Claude. This is the event that covers direct `/skillname` invocation, which bypasses `PreToolUse` entirely. Input adds `expansion_type` and `command_name`; the hook can block the expansion or inject `additionalContext`. This is the single most direct "a Skill was invoked by the user" signal Claude Code exposes.
- **`PreToolUse`** matched on the `Skill` tool name — fires only when Claude itself (not the user) decides to call the Skill tool. Input adds `tool_name`, `tool_input`, `tool_use_id` (plus `mcp_server` for MCP tools). The hook can return a `permissionDecision` of `allow`/`deny`/`ask`, optionally rewriting `updatedInput`, attaching `additionalContext`, or giving `permissionDecisionReason`.
- **`PostToolUse`** — fires after the Skill tool (or any tool) completes. Input adds `tool_input`, `tool_response` (the tool's own result — a string for a failed call), `tool_use_id`, `duration_ms`. This is the natural place to log a Skill's wall-clock duration and success/failure without touching the transcript file directly.
- **`PreSkillShellCommand`** — fires before a shell command injected by a loading skill or command (the `` !`command` `` / ` ```! ` syntax in `SKILL.md`) runs; `PreToolUse` does not fire for these injected commands, so this is the only hook that sees them. Input adds `tool_name` (`Bash` or `PowerShell`), `tool_input.command`, `tool_use_id`, `command_name` (the skill/command name, e.g. `my-plugin:deploy`), `command_source` (`userSettings`, `projectSettings`, `policySettings`, `plugin`, or `builtin`), and — directly useful for a Skill Standard/Harness — `invoked_by`: `"user"` (typed the skill name, or an SDK app sent it), `"claude"` (Claude or a scheduled task invoked it), or `"other"` (e.g. a subagent that preloads the skill).
- **`Stop`** / **`SubagentStop`** — fire when Claude's (or a subagent's) turn ends. `SubagentStop` input adds `stop_hook_active`, `agent_id`, `agent_type`, `agent_transcript_path` (the subagent's own nested transcript), `last_assistant_message`.
- **`Interrupt`** — fires when a turn stops before Claude finished. Input adds `source` (`user`, `session`, or `system`) and `reason` (`stop` for Esc/Ctrl-C/a stop request, or `permission_denied` for a denial that ended the turn). This is the primary abandonment signal: an `Interrupt` with `source: "user"` immediately after a Skill tool call started is a strong "the user gave up on this skill" signal.
- **`SessionStart`** / **`SessionEnd`** — per-session bookends. `SessionEnd`'s `reason` field (`clear`, `resume`, `logout`, `prompt_input_exit`, `other`) gives the session's termination mode.
- **`PermissionRequest`** — can allow/deny a tool call outright; its decision object (`behavior`, `updatedInput`, `updatedPermissions`, `message`, `interrupt`) is a second, policy-level denial signal distinct from `PreToolUse`'s.

All hooks share a JSON output contract: exit code `0` (or no JSON) is non-blocking; exit code `2` (or a top-level `"decision": "block"`) blocks the action for events that support blocking; a `hookSpecificOutput` object carries event-specific fields such as `permissionDecision`/`permissionDecisionReason`/`additionalContext`/`updatedInput`.

## OpenTelemetry

OTel export is fully opt-in (`CLAUDE_CODE_ENABLE_TELEMETRY=1`), with metrics and logs/events exporters configured independently (`OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` — each one of `otlp`, `prometheus`, `console`, `none`) and the destination set via `OTEL_EXPORTER_OTLP_ENDPOINT`/`_PROTOCOL`/`_HEADERS`.

Metrics exported: `claude_code.session.count`, `claude_code.lines_of_code.count`, `claude_code.pull_request.count`, `claude_code.commit.count`, `claude_code.cost.usage` (USD), `claude_code.token.usage` (tokens).

Events exported include (names paraphrased from the doc's event tables) a per-prompt event, a per-tool-call decision event (`tool_decision`, carrying `decision`, `source`, `classifier_verdict`, `permission_mode`, `tool_name`, and — opt-in via `OTEL_LOG_TOOL_DETAILS=1` — `tool_parameters`), and a `safety_event` whose `category` names which check acted (`managed_policy`, `permission_rule`, `hook`, `auto_mode_block`) with `decision`, `reason_code`, `rule_source`, `tool_name`, `tool_use_id`. Events carry a `prompt.id` (UUID v4) correlation attribute linking every event produced while processing one user prompt, plus a per-process `event.sequence` counter for ordering.

A separate, beta trace-span data path exists (`OTEL_LOG_TOOL_CONTENT`, distinct from the event-level `OTEL_LOG_TOOL_DETAILS`), and under `OTEL_LOG_USER_PROMPTS=1` a `claude_code.system_prompt` event and `user_prompt` events with literal `prompt`/`prompt_text` attributes become available — opt-in only, and documented as something a collector-side processor should strip if unwanted.

## Derivable signals for skill quality

Combining the transcript schema and hook payloads above, a Harness could derive, without ever persisting prompt or file content:

- **Invocation**: a `Skill` `tool_use` block (Claude-initiated) or a `UserPromptExpansion`/`PreSkillShellCommand` event with `command_name` set (user- or schedule-initiated) and `invoked_by` telling which. `attributionSkill` on the following assistant messages confirms which Skill's "turn" is running.
- **Outcome**: the paired `tool_result` block's `is_error`, or the hook-visible `tool_response`/`duration_ms` from `PostToolUse`.
- **Abandonment**: an `Interrupt` event with `source: "user"`, or a `toolUseResult.interrupted: true` on a backgrounded command, occurring while a Skill's invocation is still open.
- **Correction**: a `toolUseResult.userModified: true` flag on an edit result produced during a Skill's run; more generally, a user text turn that follows a Skill's output within the same `promptId`/turn window without an intervening successful `Stop`.
- **Retry**: repeated `Skill` `tool_use` blocks (or repeated `UserPromptExpansion` records) naming the same skill within one session, especially in immediate succession or after an `is_error`/denial.
- **Denial/friction**: `permissionDecision.decision: "reject"` or `toolDenialKind` on a Skill's own tool calls, or a `PermissionRequest`/`PreToolUse` hook returning `deny`/`ask` for it.
- **Cost/efficiency**: session-level `totalCostUSD`, `totalToolDuration`, `totalLinesAdded`/`totalLinesRemoved` already in the transcript, or `claude_code.cost.usage`/`claude_code.token.usage` via OTel for cross-session aggregation.
- **Reach**: `command_source` on `PreSkillShellCommand` (or the plugin/skill naming convention on `tool_use.input.skill`) to tell a collection's own skills apart from a plugin's or another source's.

## Privacy risks and mitigations

The repo is public and the Store is explicitly scoped to derived, anonymised findings only (per Issue #1's Notes). Risks and matching mitigations, drawn from the sources below:

- **Transcript files hold full conversation content** (prompts, file contents, tool inputs/outputs) at a predictable per-user path. A Harness reading transcripts directly must extract only the field names and derived booleans/numbers described above — never raw `content`, `tool_input`, or `tool_response` values — and must never commit a transcript file, a real file path beyond the generic pattern, or any project/person/company name into the public repo.
- **OTel events are metadata-only by default**: raw file contents and code snippets are excluded from metrics/events unless `OTEL_LOG_TOOL_DETAILS` or `OTEL_LOG_RAW_API_BODIES` is set; prompt content is excluded unless `OTEL_LOG_USER_PROMPTS=1` is set (only prompt *length* is recorded by default). A Harness should leave these unset and rely on the metadata-only event stream.
- **Identity leakage**: with OAuth, `user.email` is attached to every OTel event sent to the configured backend (never to Anthropic). `OTEL_RESOURCE_INCLUDE_HOST=1` adds `host.name`/`host.id`, and a host name often contains a person's name; this is off by default and should stay off for any collector a Store feeds.
- **Hook handlers see everything a tool sees**, since they receive the same `tool_input`/`tool_response` payloads. A Harness-side hook must aggregate into counters/booleans/durations at the point of receipt and discard the payload rather than writing it to its SQLite Store.
- **Anthropic's own operational telemetry** is a separate channel from user-configured OTel export and has its own disable mechanism (see Data usage, Sources); it's out of scope for a self-hosted Store but worth distinguishing in the Standard so "disable telemetry" isn't ambiguous between the two.

## Sources

- Hooks reference — https://docs.claude.com/en/docs/claude-code/hooks
- Settings files and precedence — https://docs.claude.com/en/docs/claude-code/settings
- Monitoring (OpenTelemetry) — https://docs.claude.com/en/docs/claude-code/monitoring-usage
- Run Claude Code programmatically (headless mode) — https://docs.claude.com/en/docs/claude-code/headless
- CLI reference — https://docs.claude.com/en/docs/claude-code/cli-reference
- Agent SDK overview — https://docs.claude.com/en/docs/claude-code/sdk/sdk-overview
- Agent SDK reference (TypeScript) — https://code.claude.com/docs/en/agent-sdk/typescript
- Agent SDK — Agent loop / message types — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Agent SDK — Streaming output / message flow — https://code.claude.com/docs/en/agent-sdk/streaming-output
- Agent SDK — Subagents (detecting invocation) — https://code.claude.com/docs/en/agent-sdk/subagents
- Extend Claude with skills — https://code.claude.com/docs/en/skills
- Transcript JSONL schema — observed directly from local session transcript files under `~/.claude/projects/<project>/<session>.jsonl` on this machine (field names only; no transcript content reproduced)
