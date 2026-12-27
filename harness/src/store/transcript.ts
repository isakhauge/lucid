import { noUsage, type Usage, USAGE_KEYS } from "./cost";
import { simhash } from "./fingerprint";

/**
 * Parses one transcript (`~/.claude/projects/<project>/<session>.jsonl`) into content-free rows.
 * The text is read in memory only: what comes out holds tool and skill names, counts, times
 * and Fingerprints, and no prompt, file or tool-argument text.
 */

export interface ParsedInvocation extends Usage {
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
  /** The model of its replies. Undefined without a reply, and with replies of more than one model: no one price fits them. */
  model?: string;
  /** The version of the plugin that the skill was loaded from, or "unversioned" for any other folder, such as a checkout. */
  pluginVersion?: string;
  /** Time in which the skill stood still for the user: a question, or a permission prompt with the call that it was about. */
  waitUserMs: number;
  /** Time in which the session stood still for something else: watched checks, a pause, a helper agent or a background job. */
  waitBackgroundMs: number;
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
  /** `good` and `bad` are what the user said of the result; the others are read from what happened. */
  kind: "interrupt" | "denial" | "correction" | "retry" | "good" | "bad";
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
  totals: Usage & { costUsd?: number; toolMs?: number; linesAdded?: number; linesRemoved?: number };
  /** The tokens of the replies outside every span, and their model by the rule of an Invocation's. */
  outside: Usage & { model?: string };
  /** What Claude Code itself says that the session cost, per model. */
  modelCosts: ModelCost[];
  invocations: ParsedInvocation[];
  toolCalls: ParsedToolCall[];
  feedback: ParsedFeedback[];
  agents: ParsedAgent[];
  prompts: ParsedPrompt[];
}

export interface ModelCost extends Usage {
  model: string;
  webSearches: number;
  costUsd: number;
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
  /** Who or what let a tool call run. Its source starts with "user" when a person answered the permission prompt. */
  permissionDecision?: { source?: unknown } | null;
  toolUseResult?: unknown;
  totalCostUSD?: number;
  totalToolDuration?: number;
  totalLinesAdded?: number;
  totalLinesRemoved?: number;
  modelUsage?: Record<string, { inputTokens?: number; outputTokens?: number; cacheReadInputTokens?: number; cacheCreationInputTokens?: number; cacheCreationEphemeral1hInputTokens?: number; webSearchRequests?: number; costUSD?: number }>;
  message?: {
    id?: string;
    model?: string;
    stop_reason?: string | null;
    content?: string | Block[];
    usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; cache_creation?: { ephemeral_1h_input_tokens?: number } | null };
  };
};

const COMMAND = /<command-name>\/?([^<\s]+)<\/command-name>/;
/** The tools that start a subagent: `Agent`, called `Task` in older transcripts. */
const AGENT_TOOLS = new Set(["Agent", "Task"]);
const INTERRUPT = /^\[Request interrupted by user/;
/** Text Claude Code writes into user records that the user did not type as a prompt. */
const NOT_A_PROMPT = /^\s*<(local-command-|command-|system-reminder|bash-|task-notification)/;

/** Claude Code's own messages, such as an error, carry this in place of a model. */
const NO_MODEL = "<synthetic>";
/** The first line of the record that holds a started skill's text. */
const SKILL_FOLDER = /^Base directory for this skill: (.+)/;
/** The end of a skill's folder in an installed plugin: its version, `skills` and the skill. */
const VERSIONED = /[\\/](\d+\.\d+\.\d+)[\\/]skills[\\/][^\\/]+[\\/]?$/;
/** The tools that ask the user something. */
const QUESTION_TOOLS = new Set(["AskUserQuestion", "ExitPlanMode"]);
/** A shell command that only waits: for the checks on GitHub, or for ten seconds or more. */
const WAITING_COMMAND = /\bgh\s+run\s+watch\b|\bgh\s+pr\s+checks\b[^\n;|&]*\s--watch\b|\bsleep\s+\d{2,}/;
const NOTIFICATION = /^\s*<task-notification/;
/** The whole message with which a person rates the last skill use. */
const RATINGS = new Map<string, "good" | "bad">([["+", "good"], ["-", "bad"]]);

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

/** The tokens in a reply's usage record. */
function usageOf(u: NonNullable<NonNullable<TranscriptRecord["message"]>["usage"]>): Usage {
  const written = u.cache_creation_input_tokens ?? 0;
  const hour = Math.min(written, u.cache_creation?.ephemeral_1h_input_tokens ?? 0);
  const read = u.cache_read_input_tokens ?? 0;
  return { inputTokens: (u.input_tokens ?? 0) + written + read, cacheWrite5mTokens: written - hour, cacheWrite1hTokens: hour, cacheReadTokens: read, outputTokens: u.output_tokens ?? 0 };
}

function modelCosts(r: TranscriptRecord): ModelCost[] {
  return Object.entries(r.modelUsage ?? {}).map(([model, m]) => ({
    model,
    ...usageOf({
      input_tokens: m.inputTokens, output_tokens: m.outputTokens, cache_read_input_tokens: m.cacheReadInputTokens, cache_creation_input_tokens: m.cacheCreationInputTokens,
      cache_creation: { ephemeral_1h_input_tokens: m.cacheCreationEphemeral1hInputTokens },
    }),
    webSearches: m.webSearchRequests ?? 0,
    costUsd: m.costUSD ?? 0,
  }));
}

interface Wait {
  from: number;
  to: number;
}

/** The time that the waits cover between two moments. Waits that overlap count once. */
function covered(waits: Wait[], start: number, end: number): number {
  let ms = 0;
  let upTo = start;
  for (const w of [...waits].sort((a, b) => a.from - b.from)) {
    const from = Math.max(w.from, upTo);
    const to = Math.min(w.to, end);
    if (to > from) ms += to - from;
    upTo = Math.max(upTo, to);
  }
  return ms;
}

export function parseTranscript(text: string, opts: { isSubagent?: boolean; withText?: boolean } = {}): ParsedTranscript {
  const out: ParsedTranscript = {
    isSubagent: opts.isSubagent ?? false,
    totals: noUsage(),
    outside: noUsage(),
    modelCosts: [],
    invocations: [],
    toolCalls: [],
    feedback: [],
    agents: [],
    prompts: [],
  };
  const byToolUseId = new Map<string, ParsedToolCall>();
  /** Per reply: Claude Code writes one record for each block of it, and repeats the usage of the whole reply in each. */
  const replies = new Map<string, { usage: Usage; model?: string; span?: ParsedInvocation }>();
  const waits = new Map<ParsedInvocation, { user: Wait[]; background: Wait[] }>();
  const wait = (span: ParsedInvocation | undefined, kind: "user" | "background", from: number, to: number) => {
    if (span) (waits.get(span) ?? waits.set(span, { user: [], background: [] }).get(span)!)[kind].push({ from, to });
  };
  /** The calls whose command only waits. */
  const waiting = new Set<ParsedToolCall>();
  /** Claude ended its turn, and nothing came after it yet. */
  let idle = false;
  let open: ParsedInvocation | undefined;
  let pendingCommand: { skill: string; at: number; version?: string } | undefined;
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
      ...noUsage(), waitUserMs: 0, waitBackgroundMs: 0, toolCalls: 0, errors: 0, denials: 0, corrections: 0, interrupted: false,
    };
    out.invocations.push(open);
    return open;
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
      if (r.modelUsage) out.modelCosts = modelCosts(r);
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
    const before = lastAt;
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
        if (sameSkill(r.attributionSkill, pendingCommand.skill)) start(pendingCommand.skill, "user", "typed_command", pendingCommand.at, true).pluginVersion = pendingCommand.version;
        pendingCommand = undefined;
      }
      for (const b of blocks) {
        if (b.type !== "tool_use" || !b.name) continue;
        const skill = b.name === "Skill" ? b.input?.skill : undefined;
        if (typeof skill === "string" && skill) start(skill, "claude", "skill_tool_use", lastAt, false);
        const call: ParsedToolCall = { seq: out.toolCalls.length, invocation: current(), tool: b.name, isError: false, denied: false, at: lastAt };
        out.toolCalls.push(call);
        // Read here and kept nowhere, like all text.
        if (AGENT_TOOLS.has(b.name) || (b.name === "Bash" && WAITING_COMMAND.test(String(b.input?.command ?? "")))) waiting.add(call);
        if (b.id) byToolUseId.set(b.id, call);
        if (open) open.toolCalls++;
      }
      if (open) {
        if (sameSkill(r.attributionSkill, open.skill)) open.confirmed = true;
        open.endedAt = lastAt;
      }
      idle = r.message?.stop_reason === "end_turn";
      if (r.message?.usage && r.message.model !== NO_MODEL) {
        const id = r.message.id ?? r.uuid ?? `record ${replies.size}`;
        const reply = replies.get(id) ?? { usage: noUsage() };
        replies.set(id, reply);
        const now = usageOf(r.message.usage);
        for (const k of USAGE_KEYS) reply.usage[k] = Math.max(reply.usage[k], now[k]);
        reply.model = r.message.model;
        // The reply that starts a skill belongs to that skill, also when a text comes before the start.
        reply.span = open;
      }
      continue;
    }

    // A user record: tool results, a typed command, an interrupt, or a prompt.
    if (r.isMeta) {
      const folder = blocks.map((b) => SKILL_FOLDER.exec(b.text ?? "")?.[1]).find(Boolean);
      if (folder) {
        const version = VERSIONED.exec(folder)?.[1] ?? "unversioned";
        const skill = folder.split(/[\\/]/).filter(Boolean).at(-1);
        if (pendingCommand) pendingCommand.version = version;
        else {
          const span = out.invocations.findLast((i) => i.pluginVersion === undefined && sameSkill(skill, i.skill));
          if (span) span.pluginVersion = version;
        }
      }
      continue;
    }
    if (idle && (r.origin?.kind === "task-notification" || NOTIFICATION.test(blocks[0]?.text ?? ""))) wait(open, "background", before, lastAt);
    idle = false;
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
        if (call) {
          const asked = QUESTION_TOOLS.has(call.tool) || r.toolDenialKind === "user-rejected" || String(r.permissionDecision?.source ?? "").startsWith("user");
          if (asked) wait(inv, "user", call.at, lastAt);
          else if (waiting.has(call)) wait(inv, "background", call.at, lastAt);
        }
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
    const rating = prompt && r.origin?.kind === "human" && !out.isSubagent && blocks.length === 1 ? RATINGS.get(blocks[0]!.text!.trim()) : undefined;
    if (rating && out.invocations.length > 0) {
      // A rating is no request, so it leaves no prompt behind. The last one for a use counts.
      close("turn_end");
      const rated = out.invocations.length - 1;
      out.feedback = out.feedback.filter((f) => f.invocation !== rated || (f.kind !== "good" && f.kind !== "bad"));
      feedback(rating, lastAt, rated);
      continue;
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

  const models = new Map<Usage, Set<string | undefined>>();
  for (const { usage, model, span } of replies.values()) {
    const owner = span ?? out.outside;
    for (const k of USAGE_KEYS) {
      out.totals[k] += usage[k];
      owner[k] += usage[k];
    }
    (models.get(owner) ?? models.set(owner, new Set()).get(owner)!).add(model);
  }
  for (const [owner, used] of models) if (used.size === 1) (owner as ParsedTranscript["outside"]).model = [...used][0];
  for (const [inv, w] of waits) {
    inv.waitUserMs = covered(w.user, inv.startedAt, inv.endedAt);
    inv.waitBackgroundMs = covered([...w.user, ...w.background], inv.startedAt, inv.endedAt) - inv.waitUserMs;
  }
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
