import { simhash } from "./fingerprint";

/**
 * Parses one transcript (`~/.claude/projects/<project>/<session>.jsonl`) into content-free rows.
 * The text is read in memory only: what comes out holds tool and skill names, counts, times
 * and Fingerprints, and no prompt, file or tool-argument text.
 */

export interface ParsedInvocation {
  seq: number;
  skill: string;
  /** Index into `invocations` of the span open in the same turn when this one anchored, or undefined. */
  parent?: number;
  invokedBy: "user" | "claude";
  anchor: "skill_tool_use" | "typed_command";
  confirmed: boolean;
  startedAt: number;
  endedAt: number;
  endKind: "next_anchor" | "turn_end" | "session_end";
  outcome: "success" | "error" | "denied" | "interrupted";
  inputTokens: number;
  outputTokens: number;
  toolCalls: number;
  errors: number;
  denials: number;
  corrections: number;
  interrupted: boolean;
}

export interface ParsedToolCall {
  seq: number;
  /** Index into `invocations`, or undefined outside every span. */
  invocation?: number;
  tool: string;
  isError: boolean;
  denied: boolean;
  at: number;
}

export interface ParsedFeedback {
  invocation?: number;
  kind: "interrupt" | "denial" | "correction" | "retry";
  at: number;
}

/** An Agent call of the main transcript: the subagent it started, and the span open when it was called. */
export interface ParsedAgent {
  agentId: string;
  invocation?: number;
}

export interface ParsedTranscript {
  sessionId?: string;
  isSubagent: boolean;
  /** A subagent transcript's own agent id. */
  agentId?: string;
  cwd?: string;
  gitBranch?: string;
  entrypoint?: string;
  startedAt?: number;
  endedAt?: number;
  lastUuid?: string;
  totals: { costUsd?: number; toolMs?: number; linesAdded?: number; linesRemoved?: number; inputTokens: number; outputTokens: number };
  invocations: ParsedInvocation[];
  toolCalls: ParsedToolCall[];
  feedback: ParsedFeedback[];
  agents: ParsedAgent[];
  prompts: ParsedPrompt[];
}

export interface ParsedPrompt {
  seq: number;
  fingerprint: string;
  at: number;
  /**
   * What a person wrote in this prompt, without the text they pasted. Set only with `withText`, for in-memory
   * audits; the importer never asks for it. Undefined for every prompt that a person did not send for certain.
   */
  personText?: string;
  /** The skills that the session listed when Claude first answered this prompt. Set only with `withText`; undefined when the transcript has no list. */
  skills?: ReadonlySet<string>;
}

type Block = { type?: string; name?: string; id?: string; input?: Record<string, unknown>; text?: string; tool_use_id?: string; is_error?: boolean };
type TranscriptRecord = {
  type?: string;
  uuid?: string;
  sessionId?: string;
  agentId?: string;
  timestamp?: string;
  cwd?: string;
  gitBranch?: string;
  entrypoint?: string;
  isSidechain?: boolean;
  isMeta?: boolean;
  isCompactSummary?: boolean;
  /** Who sent a user record. Claude Code writes `human` only for what a person sent. */
  origin?: { kind?: string } | null;
  attachment?: { type?: string; names?: unknown; isInitial?: boolean };
  attributionSkill?: string | null;
  toolDenialKind?: unknown;
  toolUseResult?: unknown;
  totalCostUSD?: number;
  totalToolDuration?: number;
  totalLinesAdded?: number;
  totalLinesRemoved?: number;
  message?: { content?: string | Block[]; usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number } };
};

const COMMAND = /<command-name>\/?([^<\s]+)<\/command-name>/;
/** The tools that start a subagent: `Agent`, called `Task` in older transcripts. */
const AGENT_TOOLS = new Set(["Agent", "Task"]);
const INTERRUPT = /^\[Request interrupted by user/;
/** Text Claude Code writes into user records that the user did not type as a prompt. */
const NOT_A_PROMPT = /^\s*<(local-command-|command-|system-reminder|bash-|task-notification)/;

/** What Claude Code writes around text that a person pasted into a prompt. */
const PASTED = /<pasted_content\b[^>]*>[\s\S]*?<\/pasted_content\b[^>]*>/g;

/**
 * The words that a person wrote in a user record, or undefined when the record does not say for certain that
 * a person sent it. Only `origin.kind` "human" says so. It is missing on the prompts of headless runs (Eval
 * graders), on what one agent sends to another, on automatic summaries, on subagent briefs, and on the
 * records of older Claude Code versions.
 */
function personText(r: TranscriptRecord, text: string, isSubagent: boolean): string | undefined {
  if (r.origin?.kind !== "human" || r.isCompactSummary || isSubagent) return undefined;
  return text.replace(PASTED, " ").trim() || undefined;
}

/** True when an `attributionSkill` value names the skill, with or without its plugin namespace. */
export function sameSkill(attribution: string | null | undefined, skill: string): boolean {
  if (!attribution) return false;
  const bare = (s: string) => s.slice(s.lastIndexOf(":") + 1);
  return attribution === skill || bare(attribution) === bare(skill);
}

export function parseTranscript(text: string, opts: { isSubagent?: boolean; withText?: boolean } = {}): ParsedTranscript {
  const out: ParsedTranscript = {
    isSubagent: opts.isSubagent ?? false,
    totals: { inputTokens: 0, outputTokens: 0 },
    invocations: [],
    toolCalls: [],
    feedback: [],
    agents: [],
    prompts: [],
  };
  const byToolUseId = new Map<string, ParsedToolCall>();
  let open: ParsedInvocation | undefined;
  let pendingCommand: { skill: string; at: number } | undefined;
  let lastAt = 0;
  let seq = 0;
  let skills: ReadonlySet<string> | undefined;
  /** Prompts that Claude has not answered yet: a skill list can follow the prompt that it belongs to. */
  let unanswered: ParsedPrompt[] = [];

  const close = (kind: ParsedInvocation["endKind"]) => {
    if (!open) return;
    open.endKind = kind;
    open.endedAt = Math.max(open.endedAt, open.startedAt);
    open = undefined;
  };
  const current = () => (open ? out.invocations.indexOf(open) : undefined);
  const start = (skill: string, invokedBy: ParsedInvocation["invokedBy"], anchor: ParsedInvocation["anchor"], at: number, confirmed: boolean) => {
    const parent = current();
    close("next_anchor");
    open = {
      seq: seq++, skill, parent, invokedBy, anchor, confirmed, startedAt: at, endedAt: at, endKind: "session_end", outcome: "success",
      inputTokens: 0, outputTokens: 0, toolCalls: 0, errors: 0, denials: 0, corrections: 0, interrupted: false,
    };
    out.invocations.push(open);
  };
  const feedback = (kind: ParsedFeedback["kind"], at: number, invocation = current()) => out.feedback.push({ kind, at, invocation });

  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let r: TranscriptRecord;
    try {
      r = JSON.parse(line) as TranscriptRecord;
    } catch {
      continue;
    }
    if (r.type === "cost-state") {
      out.totals.costUsd = r.totalCostUSD ?? out.totals.costUsd;
      out.totals.toolMs = r.totalToolDuration ?? out.totals.toolMs;
      out.totals.linesAdded = r.totalLinesAdded ?? out.totals.linesAdded;
      out.totals.linesRemoved = r.totalLinesRemoved ?? out.totals.linesRemoved;
      continue;
    }
    if (opts.withText && r.type === "attachment" && r.attachment?.type === "skill_listing" && Array.isArray(r.attachment.names)) {
      // The initial list replaces what was known; a later one adds to it.
      skills = new Set([...(r.attachment.isInitial ? [] : (skills ?? [])), ...(r.attachment.names as string[])]);
      for (const p of unanswered) p.skills = skills;
      continue;
    }
    if (r.type !== "user" && r.type !== "assistant") continue;
    const at = r.timestamp ? Date.parse(r.timestamp) : lastAt;
    lastAt = Number.isFinite(at) ? at : lastAt;
    out.sessionId ??= r.sessionId;
    out.cwd ??= r.cwd;
    out.gitBranch ??= r.gitBranch;
    out.entrypoint ??= r.entrypoint;
    if (r.isSidechain) {
      out.isSubagent = true;
      out.agentId ??= r.agentId;
    }
    out.startedAt ??= lastAt;
    out.endedAt = lastAt;
    if (r.uuid) out.lastUuid = r.uuid;
    const content = r.message?.content;
    const blocks: Block[] = typeof content === "string" ? [{ type: "text", text: content }] : Array.isArray(content) ? content : [];

    if (r.type === "assistant") {
      unanswered = [];
      if (pendingCommand) {
        if (sameSkill(r.attributionSkill, pendingCommand.skill)) start(pendingCommand.skill, "user", "typed_command", pendingCommand.at, true);
        pendingCommand = undefined;
      }
      const usage = r.message?.usage;
      const inTokens = (usage?.input_tokens ?? 0) + (usage?.cache_creation_input_tokens ?? 0) + (usage?.cache_read_input_tokens ?? 0);
      const outTokens = usage?.output_tokens ?? 0;
      out.totals.inputTokens += inTokens;
      out.totals.outputTokens += outTokens;
      for (const b of blocks) {
        if (b.type !== "tool_use" || !b.name) continue;
        const skill = b.name === "Skill" ? b.input?.skill : undefined;
        if (typeof skill === "string" && skill) start(skill, "claude", "skill_tool_use", lastAt, false);
        const call: ParsedToolCall = { seq: out.toolCalls.length, invocation: current(), tool: b.name, isError: false, denied: false, at: lastAt };
        out.toolCalls.push(call);
        if (b.id) byToolUseId.set(b.id, call);
        if (open) open.toolCalls++;
      }
      if (open) {
        if (sameSkill(r.attributionSkill, open.skill)) open.confirmed = true;
        open.inputTokens += inTokens;
        open.outputTokens += outTokens;
        open.endedAt = lastAt;
      }
      continue;
    }

    // A user record: tool results, a typed command, an interrupt, or a prompt.
    if (r.isMeta) continue;
    let prompt = false;
    for (const b of blocks) {
      if (b.type === "tool_result") {
        const call = b.tool_use_id ? byToolUseId.get(b.tool_use_id) : undefined;
        const inv = call?.invocation !== undefined ? out.invocations[call.invocation] : undefined;
        const result = (r.toolUseResult && typeof r.toolUseResult === "object" ? r.toolUseResult : {}) as { userModified?: boolean; interrupted?: boolean; agentId?: unknown };
        if (call && AGENT_TOOLS.has(call.tool) && typeof result.agentId === "string" && result.agentId) out.agents.push({ agentId: result.agentId, invocation: call.invocation });
        if (b.is_error && call) {
          call.isError = true;
          if (inv) inv.errors++;
        }
        if (r.toolDenialKind && call) {
          call.denied = true;
          if (inv) inv.denials++;
          feedback("denial", lastAt, call.invocation);
        }
        if (result.userModified) {
          if (inv) inv.corrections++;
          feedback("correction", lastAt, call?.invocation);
        }
        if (result.interrupted && inv) {
          inv.interrupted = true;
          feedback("interrupt", lastAt, call?.invocation);
        }
        if (inv) inv.endedAt = lastAt;
        continue;
      }
      if (b.type !== "text" || typeof b.text !== "string") continue;
      if (INTERRUPT.test(b.text)) {
        if (open) open.interrupted = true;
        feedback("interrupt", lastAt);
        close("turn_end");
        continue;
      }
      const command = COMMAND.exec(b.text);
      if (command) {
        close("turn_end");
        pendingCommand = { skill: command[1]!, at: lastAt };
        continue;
      }
      if (NOT_A_PROMPT.test(b.text)) continue;
      prompt = true;
    }
    if (prompt) {
      close("turn_end");
      const text = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n");
      const p: ParsedPrompt = { seq: out.prompts.length, fingerprint: simhash(text), at: lastAt };
      if (opts.withText) {
        p.personText = personText(r, text, out.isSubagent);
        p.skills = skills;
        unanswered.push(p);
      }
      out.prompts.push(p);
    }
  }
  close("session_end");

  for (const inv of out.invocations) {
    inv.outcome = inv.interrupted ? "interrupted" : inv.denials > 0 ? "denied" : inv.errors > 0 ? "error" : "success";
  }
  // A retry: the same skill anchored again after a span of it that did not succeed.
  out.invocations.forEach((inv, i) => {
    const before = out.invocations.slice(0, i).reverse().find((p) => p.skill === inv.skill);
    if (before && before.outcome !== "success") feedback("retry", inv.startedAt, i);
  });
  return out;
}
