import type { Database } from "bun:sqlite";
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import type { HarnessConfig } from "../core/config";
import { unknownCost } from "../core/money";
import { type EvalReport, runEvals, TURN_LIMIT } from "../eval/run";
import { stageTriggers } from "../eval/stage";
import { contentHash } from "../store/fingerprint";

/** Runs per case. No case steps up, so the number of runs is known before the start. */
const RUNS = 3;
/** Where each run stops. A request reaches its skill in the first turns; the work after that costs money and tells nothing about the trigger. */
export const TRIGGER_TURNS = 3;

/** The share of a Front Door's plain trigger requests that go to the right skill, for one exact text. It is no Baseline. */
export interface TriggerScore {
  skill: string;
  textHash: string;
  mean: number;
  cases: number;
  runs: number;
  /** The concrete models that ran. */
  models: string[];
  costUsd: number;
  measuredAt: number;
}

const files = (dir: string): string[] =>
  existsSync(dir) ? readdirSync(dir).sort().flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)).map((x) => `${f}/${x}`) : [f])) : [];

/** The hash of a skill's trigger cases. */
export function casesHash(skillsDir: string, skill: string): string {
  const dir = join(skillsDir, skill, "evals", "trigger");
  return contentHash(files(dir).map((f) => `${f}\0${readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n")}`).join("\0"));
}

/** The hash of what a trigger score measures: the skill's SKILL.md and its trigger cases. */
export function triggerHash(skillsDir: string, skill: string): string {
  const md = join(skillsDir, skill, "SKILL.md");
  return contentHash(`${existsSync(md) ? readFileSync(md, "utf8").replace(/\r\n/g, "\n") : ""}\0${casesHash(skillsDir, skill)}`);
}

export function saveScore(db: Database, s: TriggerScore): void {
  db.query("INSERT INTO trigger_scores (skill, text_hash, mean, cases, runs, models, cost_usd, measured_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    s.skill, s.textHash, s.mean, s.cases, s.runs, JSON.stringify(s.models), s.costUsd, s.measuredAt,
  );
}

/** The latest score of the skill's text as it is now. */
export function currentScore(db: Database, skillsDir: string, skill: string): TriggerScore | undefined {
  const r = db.query("SELECT * FROM trigger_scores WHERE skill = ? AND text_hash = ? ORDER BY measured_at DESC, id DESC LIMIT 1").get(skill, triggerHash(skillsDir, skill)) as
    | { skill: string; text_hash: string; mean: number; cases: number; runs: number; models: string; cost_usd: number; measured_at: number }
    | null;
  return r ? { skill: r.skill, textHash: r.text_hash, mean: r.mean, cases: r.cases, runs: r.runs, models: JSON.parse(r.models) as string[], costUsd: r.cost_usd, measuredAt: r.measured_at } : undefined;
}

/** What one run cost on average in the tests that are in the Store. */
export function costPerRun(db: Database): number | undefined {
  const r = db.query("SELECT SUM(cost_usd) AS usd, SUM(runs) AS runs FROM trigger_scores").get() as { usd: number | null; runs: number | null };
  return r.runs ? r.usd! / r.runs : undefined;
}

export interface TriggerPlan {
  skills: { skill: string; cases: number; agentRuns: number }[];
  models: number;
  agentRuns: number;
  capUsd: number;
}

interface PlanOptions {
  pluginRoot: string;
  skills: string[];
  config: HarnessConfig;
  capUsd: number;
}

/** What a test would run, for free. A skill with no fitting case has 0. */
export function planTriggers(o: PlanOptions): TriggerPlan {
  const staged = stageTriggers(o.pluginRoot, o.skills, TRIGGER_TURNS);
  rmSync(staged.root, { recursive: true, force: true });
  const models = o.config.targetModels.length;
  const skills = o.skills.map((skill) => {
    const cases = staged.cases.filter((c) => c.skill === skill).length;
    return { skill, cases, agentRuns: cases * RUNS * models };
  });
  return { skills, models, agentRuns: skills.reduce((n, s) => n + s.agentRuns, 0), capUsd: o.capUsd };
}

const usd = (x: number) => `$${x.toFixed(2)}`;

export function formatPlan(p: TriggerPlan, perRun?: number): string {
  return [
    ...p.skills.map((s) => `${s.skill}: ${s.cases} case(s) x ${RUNS} run(s) on ${p.models} model(s) = ${s.agentRuns} agent run(s)`),
    `Each run stops after ${TRIGGER_TURNS} turns. There is no step-up and no judge.`,
    `${p.agentRuns} agent run(s) in all. The cap is ${usd(p.capUsd)}, checked before each run, so the most it can cost is ${usd(p.capUsd)} plus the run that is under way.`,
    perRun === undefined
      ? `No earlier test shows what a run costs. The cap leaves $${(p.capUsd / Math.max(1, p.agentRuns)).toFixed(3)} for each; a test that the cap stops gives no score.`
      : `Earlier tests cost $${perRun.toFixed(3)} a run, so expect about ${usd(perRun * p.agentRuns)}.`,
  ].join("\n");
}

export interface MeasureOptions extends PlanOptions {
  repoRoot?: string;
  outDir: string;
  claude?: string[];
}

export interface MeasureReport {
  results: { skill: string; score?: TriggerScore; /** Why there is no score. */ reason?: string; /** The cap is the reason. */ capped?: true }[];
  capUsd: number;
  /** With `unknownUsd`, the most that can be spent. */
  spentUsd: number;
  /** The part of `spentUsd` that nobody knows, because a run gave no cost. */
  unknownUsd?: number;
  outDir: string;
}

/** Why a report is no score, or undefined when every planned run counts. */
function flaw(r: EvalReport): string | undefined {
  const cases = r.skills.flatMap((s) => s.cases);
  const error = r.invocations.find((i) => i.error)?.error ?? cases.find((c) => c.error && !TURN_LIMIT.test(c.error))?.error;
  if (error) return error.split("\n")[0]!.slice(0, 200);
  if (r.partial || cases.length === 0 || r.invocations.some((i) => i.status !== "ran") || cases.some((c) => c.runs !== RUNS)) return `the run is not complete${r.capped ? ": the cap stopped it" : ""}`;
  if (r.invocations.some((i) => !i.resolvedModels?.length)) return "no trace names the model that ran";
  return undefined;
}

/** Runs the trigger test of each skill, one after the other under one cap. Only a complete run gives a score. It costs money. */
export function measureTriggers(o: MeasureOptions): MeasureReport {
  const report: MeasureReport = { results: [], capUsd: o.capUsd, spentUsd: 0, outDir: o.outDir };
  const skillsDir = join(o.pluginRoot, "skills");
  for (const skill of o.skills) {
    if (report.unknownUsd) {
      report.results.push({ skill, reason: "nobody knows what an earlier run cost, so no other one started" });
      continue;
    }
    const left = o.capUsd - report.spentUsd;
    if (left <= 0) {
      report.results.push({ skill, reason: "the cap was spent before its turn", capped: true });
      continue;
    }
    const textHash = triggerHash(skillsDir, skill);
    const r = runEvals({
      pluginRoot: o.pluginRoot, repoRoot: o.repoRoot, skills: [skill], config: { ...o.config, budgetUsd: { ...o.config.budgetUsd, local: left } }, budget: "local",
      kinds: ["trigger"], runs: RUNS, triggerTurns: TRIGGER_TURNS, outDir: join(o.outDir, skill), claude: o.claude,
    });
    report.spentUsd += r.spentUsd;
    if (r.unknownUsd) report.unknownUsd = r.unknownUsd;
    const reason = flaw(r) ?? (triggerHash(skillsDir, skill) === textHash ? undefined : "its text changed during the test");
    if (reason) {
      report.results.push({ skill, reason, ...(r.capped ? { capped: true as const } : {}) });
      continue;
    }
    const cases = r.skills[0]!.cases;
    const models = [...new Set(r.invocations.flatMap((i) => i.resolvedModels ?? []))].sort();
    report.results.push({
      skill,
      score: {
        skill, textHash, mean: cases.reduce((n, c) => n + c.score, 0) / cases.length, cases: new Set(cases.map((c) => c.name)).size, runs: cases.reduce((n, c) => n + c.runs, 0),
        models, costUsd: r.spentUsd, measuredAt: Date.parse(r.startedAt),
      },
    });
  }
  return report;
}

export function formatMeasure(r: MeasureReport): string {
  return [
    ...r.results.map(({ skill, score, reason }) =>
      score ? `${skill}: trigger score ${score.mean.toFixed(2)} over ${score.cases} case(s), ${score.runs} run(s), on ${score.models.join(", ")}; $${score.costUsd.toFixed(4)}` : `${skill}: no score: ${reason}`),
    `$${(r.spentUsd - (r.unknownUsd ?? 0)).toFixed(4)} spent of the ${usd(r.capUsd)} cap${r.unknownUsd ? `, and a run gave no result: ${unknownCost(r.unknownUsd)}` : ""}.`,
    `Results: ${r.outDir}`,
  ].join("\n");
}
