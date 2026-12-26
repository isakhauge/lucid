import type { Database } from "bun:sqlite";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type HarnessConfig, MODEL_ALIASES } from "../core/config";
import { NO_HOOK_ENV } from "../core/home";
import { type AuditReport, auditMissedTriggers, claudeJudge, type Judge } from "./audit";
import { getMeta, setMeta } from "./db";
import { transcriptsRoot } from "./import";
import { mineWorkflows } from "./mining";
import { NAMED_QUERIES, type QueryConfig, type QueryName, runQuery } from "./queries";
import { skillSources, syncRegistry } from "./registry";
import { rollup } from "./rollup";

export const NIGHTLY_EVERY_MS = 24 * 3_600_000;

export interface Recalibration {
  status: "measured" | "skipped";
  reason?: string;
  configured: number;
  measured?: number;
  chars?: number;
  tokens?: number;
}

export interface NightlyReport {
  startedAt: string;
  registry: number;
  rollupRows: number;
  audit: AuditReport;
  workflows: number;
  queries: Record<QueryName, number>;
  recalibration: Recalibration;
}

export type CountTokens = (text: string) => Promise<number>;

/** The id of the newest model of an alias's family in a Models API listing; any other name is an id already. */
export function newestModel(name: string, models: { id: string; created_at: string }[]): string {
  if (!(MODEL_ALIASES as readonly string[]).includes(name)) return name;
  const family = models.filter((m) => m.id.startsWith(`claude-${name}-`)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  if (!family[0]) throw new Error(`models: no ${name} model listed`);
  return family[0].id;
}

/** The aliases belong to Claude Code; the API takes only ids, so the newest one is looked up. */
async function resolveModel(name: string, key: string): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/models?limit=1000", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
  if (!r.ok) throw new Error(`models: HTTP ${r.status}`);
  return newestModel(name, ((await r.json()) as { data: { id: string; created_at: string }[] }).data);
}

/** count_tokens for one user message, with ANTHROPIC_API_KEY. The model is looked up once. */
export function apiCountTokens(model: string, key: string): CountTokens {
  let id: Promise<string> | undefined;
  return async (text) => {
    id ??= resolveModel(model, key);
    const r = await fetch("https://api.anthropic.com/v1/messages/count_tokens", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: await id, messages: [{ role: "user", content: text }] }),
    });
    if (!r.ok) throw new Error(`count_tokens: HTTP ${r.status}`);
    return ((await r.json()) as { input_tokens: number }).input_tokens;
  };
}

/**
 * Measures characters per token on the Plugin's own SKILL.md files, which are public. The result
 * goes to the Store and the report; a human copies it into config, so the nightly pass edits no tracked file.
 */
export async function recalibrate(db: Database, skillsDir: string, configured: number, count?: CountTokens): Promise<Recalibration> {
  if (!count) return { status: "skipped", reason: "no ANTHROPIC_API_KEY", configured };
  const files = existsSync(skillsDir) ? readdirSync(skillsDir).map((d) => join(skillsDir, d, "SKILL.md")).filter(existsSync) : [];
  if (files.length === 0) return { status: "skipped", reason: "no skills", configured };
  let chars = 0;
  let tokens = 0;
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    chars += text.length;
    tokens += await count(text);
  }
  const measured = Math.round((chars / tokens) * 100) / 100;
  setMeta(db, "chars_per_token", String(measured));
  return { status: "measured", configured, measured, chars, tokens };
}

/** Every transcript file under the root. */
export function transcriptFiles(root: string, out: string[] = []): string[] {
  if (!existsSync(root)) return out;
  for (const name of readdirSync(root)) {
    const p = join(root, name);
    if (statSync(p).isDirectory()) transcriptFiles(p, out);
    else if (name.endsWith(".jsonl")) out.push(p);
  }
  return out;
}

export interface NightlyOptions {
  config: HarnessConfig;
  pluginRoot: string;
  /** Default: every transcript under the transcripts root. */
  files?: string[];
  /** Default: `claude -p` with `storeJudgeModel`; pass null to skip the judge. */
  judge?: Judge | null;
  countTokens?: CountTokens;
  now?: number;
}

/** The nightly pass: registry, rollups, missed-trigger audit, workflow mining, the named queries and token recalibration. */
export async function runNightly(db: Database, opts: NightlyOptions): Promise<NightlyReport> {
  const now = opts.now ?? Date.now();
  const cfg = opts.config;
  const registry = syncRegistry(db, skillSources(opts.pluginRoot));
  const rollupRows = rollup(db);
  const judge = opts.judge === undefined ? claudeJudge(cfg.storeJudgeModel) : (opts.judge ?? undefined);
  const audit = await auditMissedTriggers(db, {
    files: opts.files ?? transcriptFiles(transcriptsRoot()),
    windowDays: cfg.improvement.missedTriggerWindowDays!,
    capUsd: cfg.budgetUsd.storeJudge,
    judge,
    judgeModel: cfg.storeJudgeModel,
    now,
  });
  const workflows = mineWorkflows(db, {
    minSessions: cfg.suggestion.minSessions!,
    minDays: cfg.suggestion.minDays!,
    minProjects: cfg.suggestion.minProjects!,
  }).length;
  const qcfg = cfg.improvement as unknown as QueryConfig;
  const queries = Object.fromEntries(NAMED_QUERIES.map((q) => [q, runQuery(db, q, qcfg, now).length])) as Record<QueryName, number>;
  const key = process.env.ANTHROPIC_API_KEY;
  const count = opts.countTokens ?? (key ? apiCountTokens(cfg.targetModels[0]!, key) : undefined);
  const recalibration = await recalibrate(db, join(opts.pluginRoot, "skills"), cfg.tokens.charsPerToken, count).catch(
    (e: Error): Recalibration => ({ status: "skipped", reason: e.message, configured: cfg.tokens.charsPerToken }),
  );
  setMeta(db, "last_nightly", String(now));
  return { startedAt: new Date(now).toISOString(), registry, rollupRows, audit, workflows, queries, recalibration };
}

/** True when the last nightly pass is more than 24 hours old, or there was none. */
export const nightlyDue = (db: Database, now = Date.now()) => now - Number(getMeta(db, "last_nightly") ?? 0) > NIGHTLY_EVERY_MS;

/**
 * Starts `harness store nightly --no-judge` in the background, detached, so the hook returns at once. The judge costs
 * money, so it runs only when a person starts the pass. What this pass finds stays `unjudged` until then.
 */
export function startNightlyInBackground(cliPath: string): void {
  const child = spawn("bun", [cliPath, "store", "nightly", "--no-judge"], { detached: true, stdio: "ignore", env: { ...process.env, ...NO_HOOK_ENV } });
  child.unref();
}

export function formatNightly(r: NightlyReport): string {
  const a = r.audit;
  const lines = [
    `Nightly pass ${r.startedAt}`,
    `registry: ${r.registry} skill(s); rollups: ${r.rollupRows} skill-day row(s); uncovered workflows: ${r.workflows}`,
    `missed-trigger audit: ${a.prompts} prompt(s) without a skill, ${a.candidates} new candidate(s), ${a.judged} judged, $${a.spentUsd.toFixed(4)} spent` +
      (a.unjudged ? `; ${a.unjudged} left unjudged${a.stoppedAtCap ? " (stopped at the judge cap)" : ""}` : ""),
    `named queries: ${Object.entries(r.queries).map(([q, n]) => `${q} ${n}`).join(", ")}`,
    r.recalibration.status === "measured"
      ? `tokens: ${r.recalibration.measured} chars/token measured; config has ${r.recalibration.configured}`
      : `tokens: recalibration skipped (${r.recalibration.reason})`,
  ];
  return lines.join("\n");
}
