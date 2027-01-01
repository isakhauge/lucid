import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { HarnessConfig } from "../core/config";
import { unknownCost } from "../core/money";
import { BASELINE_FILE, comparable, judgedEntry, parseBaseline, uplift, verdict, type JudgedEntry, type Uplift, type Verdict } from "./baseline";
import { gitEnv } from "./mac-git";
import { type GraderTag, gradersOf, isChosen, KINDS, type Kind, parseCaseName, STAGED_DIR, type Stage, stage, stageControl, stageTriggers } from "./stage";

/** A case whose first `STEP_UP_FROM` runs are mixed (some pass, some fail) is extended to `STEP_UP_TO` runs (decision #102). */
export const STEP_UP_FROM = 3;
export const STEP_UP_TO = 5;
const stepUpRunsOf = (runs: number) => (runs === STEP_UP_FROM ? STEP_UP_TO - STEP_UP_FROM : 0);

export type Budget = "local" | "ci" | "nightly" | "release";

/** The skill arm, or the Control: the same quality cases as plain requests with no skill visible. */
export type Arm = "skill" | "control";

export interface EvalOptions {
  pluginRoot: string;
  /** The repo, for cases tagged `repo` that run in a copy of it. */
  repoRoot?: string;
  skills: string[];
  config: HarnessConfig;
  budget: Budget;
  /** Where the report and the raw results go. */
  outDir: string;
  kinds?: readonly Kind[];
  /** Only the cases with these folder names. */
  cases?: readonly string[];
  /** The Smoke Set, as `<skill>/<trigger case>`: run once each on the first target model, after everything else. The skills in `skills` are left out of it. */
  smoke?: readonly string[];
  /** The share of the cap that trigger cases may not spend while there are quality cases to run (default 0). */
  qualityShare?: number;
  /** The skills that the report's coverage counts (default: `skills`). */
  scope?: readonly string[];
  /** Runs per case (default 3). A mixed case of 3 goes on to 5; no other count steps up. */
  runs?: number;
  /**
   * Runs the trigger test instead of the Evals: see `stageTriggers`. Each run stops after this many turns, and no case steps up.
   * It measures less than a Baseline does, so it gets no Verdict and no judged entry.
   */
  triggerTurns?: number;
  /** The caller replaced the target models, so the run does not measure what a Baseline measures. */
  otherModels?: boolean;
  /** Also run the Control, and give each Internal Skill its Uplift. */
  control?: boolean;
  /** Agent runs at once, 1 to 8 (default 1). */
  concurrency?: number;
  /** The command that starts Claude Code; tests pass a fake. */
  claude?: string[];
}

export interface Invocation {
  /** The model asked for, usually an alias such as `sonnet`. */
  model: string;
  /** The concrete models the alias meant, read from the traces, such as `claude-sonnet-5-6`. Absent when no trace names one. */
  resolvedModels?: string[];
  kind: Kind;
  arm: Arm;
  /** Set on the call that runs the Smoke Set. */
  smoke?: true;
  /** "ran", "partial" (the cap stopped it inside, or a chosen case is not in its result) or "skipped" (the cap was spent before it started). */
  status: "ran" | "partial" | "skipped" | "failed";
  /** With `unknownUsd`, the most it can have cost. */
  costUsd: number;
  /** The part of `costUsd` that nobody knows: a call that gave no cost counts as all that it could spend. */
  unknownUsd?: number;
  exitCode?: number;
  /** What the tool said when it gave no result, or left a case out. */
  error?: string;
  resultFile?: string;
  /** Mixed cases that the cap left at their first runs, with no step-up. */
  stepUpSkipped?: string[];
  /** Trace files kept (copied from each run's `tracePath`) beside the run files, under `<outDir>/<kind>-<model>[-control]/`. */
  transcripts?: number;
  /** Runs with no trace file to keep: no `tracePath`, or the file is gone. */
  tracesMissing?: number;
}

export interface CaseResult {
  name: string;
  kind: Kind;
  model: string;
  score: number;
  runs: number;
  passedRuns: number;
  /** The case was mixed over its first 3 runs and was extended to 5. */
  steppedUp: boolean;
  /** A majority of the runs passed: every Task Grader, and every Format Grader of the skill arm. */
  passed: boolean;
  /** Runs where a Format Grader failed: the skill arm's gate. Such a run still counts in `score` by its Task Graders. */
  formatFailedRuns: number;
  /** Runs that ended in an error, such as a refused start; their score says nothing about the skill. */
  errors: number;
  /** The first run error, if any; one that is not the turn limit goes first. */
  error?: string;
}

export interface SkillResult {
  skill: string;
  cases: CaseResult[];
  /** The case results a full run would give: each trigger case on each target model, and each quality case once. */
  planned: number;
  mean: number;
  /** What a Baseline would record. The trigger test has none. */
  judged?: JudgedEntry;
  /** What the run compares with: the Baseline, or its entry for the one kind that ran. */
  baseline?: JudgedEntry;
  /** Set when the Baseline has no entry for the one kind that ran, so nothing was compared. */
  baselineLacks?: Kind;
  verdict: Verdict;
  /** Present when the Control ran for this skill. */
  uplift?: Uplift;
}

export interface EvalReport {
  startedAt: string;
  budget: Budget;
  capUsd: number;
  /** With `unknownUsd`, the most that can be spent. */
  spentUsd: number;
  /** The part of `spentUsd` that nobody knows, because a call gave no cost. No other call started after it. */
  unknownUsd?: number;
  /** True when a chosen case did not run, or the cap stopped or skipped an invocation; scores are then incomplete. */
  partial: boolean;
  /** Present when the caller chose cases, a run count or models. The Verdicts then say too little to be stored. */
  narrowed?: true;
  /** Present on the trigger test. Its scores are no Eval of the skill, so a Release refuses them. */
  triggersOnly?: true;
  /** True when the cap is a reason for that. */
  capped: boolean;
  /** The chosen cases that have no run, by their staged names, with the model when there are several. */
  missing: string[];
  invocations: Invocation[];
  /** The kinds of case that were chosen. A report from before this field has none. */
  kinds?: Kind[];
  skills: SkillResult[];
  /** The Smoke Set's results. They stay out of `skills`, because one case run once says too little for a Verdict. */
  smoke?: { planned: string[]; cases: CaseResult[] };
  /** How many skills the coverage counts, and which of them had no case run. */
  scope: number;
  notRun: string[];
  reportFile: string;
}

/**
 * Tools a run withholds unless granted: Write and Edit always, and Bash and the web tools only when a case lists them.
 * A shell grant needs a sandbox, and Claude Code refuses every run of the invocation where it has none (Windows).
 */
const LISTED_TOOLS = ["Bash", "WebFetch", "WebSearch"];
export const grants = (cases: { tools: string[] }[]) => ["Write", "Edit", ...LISTED_TOOLS.filter((t) => cases.some((c) => c.tools.includes(t)))];

/** The error of a run that used all its turns. Such a run is still scored on what it did. */
export const TURN_LIMIT = /Reached maximum number of turns/;

interface RunJson {
  costUsd?: number;
  partial?: boolean;
  cases?: { name: string; arms?: { with?: RunJsonRun[] }; aggregates?: { score?: number } }[];
}

/** The result that a call left. Undefined when there is none, or when it was cut off. */
function resultOf(file: string): RunJson | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as RunJson;
  } catch {
    return undefined;
  }
}

interface RunJsonRun {
  score?: number;
  passed?: boolean;
  error?: string;
  graders?: { name: string; passed: boolean; weight?: number; scored?: boolean }[];
  /** The run's trace (JSON lines) at `<temp>/out/trace.jsonl`, in a per-run temp folder `e-*`; `claude plugin eval` reports its path, and keeps the folder only with `--keep-temp`. */
  tracePath?: string;
}

/**
 * Keeps each run of a case as `<dir>/<case>/run-<n>.json` (its score and graders), with a copy of its trace file
 * (the file at `tracePath`) as `run-<n>.trace.jsonl` beside it. The files live in the report folder, so they outlast the temp dirs.
 * Then it removes the run's temp folder, which `--keep-temp` kept for the copy. `first` is the number of the first run.
 * Returns the traces copied, the runs with no trace file to copy, and the concrete models the traces name.
 */
export function keepTranscripts(dir: string, name: string, runs: RunJsonRun[], first = 1): { kept: number; missing: number; models: string[] } {
  const caseDir = join(dir, name);
  mkdirSync(caseDir, { recursive: true });
  let kept = 0;
  const models = new Set<string>();
  runs.forEach((run, i) => {
    const n = first + i;
    writeFileSync(join(caseDir, `run-${n}.json`), `${JSON.stringify(run, null, 2)}\n`);
    if (run.tracePath && existsSync(run.tracePath)) {
      const copy = join(caseDir, `run-${n}.trace.jsonl`);
      copyFileSync(run.tracePath, copy);
      kept++;
      const model = tracedModel(readFileSync(copy, "utf8"));
      if (model) models.add(model);
    }
    if (run.tracePath) removeRunTemp(run.tracePath);
  });
  return { kept, missing: runs.length - kept, models: [...models] };
}

/** The concrete model in a trace's `init` line: an alias in the config does not say which version ran. */
export function tracedModel(trace: string): string | undefined {
  for (const line of trace.split("\n")) {
    if (!line.includes('"init"')) continue;
    try {
      const e = JSON.parse(line) as { type?: string; subtype?: string; model?: string };
      if (e.type === "system" && e.subtype === "init" && e.model) return e.model;
    } catch {
      // A line cut off by a killed run names no model.
    }
  }
  return undefined;
}

const addResolved = (i: Invocation, models: string[]) => {
  if (models.length > 0) i.resolvedModels = [...new Set([...(i.resolvedModels ?? []), ...models])].sort();
};

/**
 * Removes the temp folder `e-*` that holds a run's `out/trace.jsonl`, and nothing else: any other path is left alone.
 * The tool makes the folder and parts of it read-only, so write access is given back first.
 */
export function removeRunTemp(tracePath: string): void {
  const out = dirname(tracePath);
  const temp = dirname(out);
  if (basename(tracePath) !== "trace.jsonl" || basename(out) !== "out" || !basename(temp).startsWith("e-") || !existsSync(temp)) return;
  const writable = (path: string) => {
    if (lstatSync(path).isSymbolicLink()) return;
    chmodSync(path, 0o700);
    if (statSync(path).isDirectory()) for (const entry of readdirSync(path)) writable(join(path, entry));
  };
  try {
    writable(temp);
    rmSync(temp, { recursive: true, force: true });
  } catch {
    // A folder that cannot be removed stays for the OS to clear; the trace is already copied.
  }
}

/** A run's score from its Task Graders alone (untagged ones count as Task); the run's own score when it lists no graders. */
export function taskScore(run: RunJsonRun, tags: Record<string, GraderTag>): number {
  const task = (run.graders ?? []).filter((g) => g.scored !== false && tags[g.name] !== "Format");
  if (task.length === (run.graders ?? []).length) return run.score ?? 0;
  const weight = task.reduce((n, g) => n + (g.weight ?? 1), 0);
  return weight === 0 ? 0 : task.reduce((n, g) => n + (g.passed ? (g.weight ?? 1) : 0), 0) / weight;
}

/** True when a Format Grader of the run failed. */
const formatFailed = (run: RunJsonRun, tags: Record<string, GraderTag>) => (run.graders ?? []).some((g) => g.scored !== false && tags[g.name] === "Format" && !g.passed);

/** What the tool said on stderr, without its notes, and without the path of the staged copy, which is gone after the run. */
function toolMessage(stderr: string, root: string): string {
  const staged = new RegExp(`\\S*${basename(root)}[\\\\/]${STAGED_DIR}[\\\\/]`);
  const lines = stderr.split("\n").filter((l) => l.trim() !== "" && !/^(?:Note|Report): /.test(l));
  return lines.map((l) => l.replace(staged, "")).join("\n").slice(0, 8000);
}

export interface Estimate {
  budget: Budget;
  capUsd: number;
  /** Runs per case. */
  runs: number;
  /** Dollars of the cap that trigger cases leave for quality cases. */
  keptForQualityUsd: number;
  invocations: { model: string; kind: Kind; arm: Arm; smoke?: true; cases: number; agentRuns: number; stepUpRuns: number; graders: GraderCounts }[];
  /** Agent runs in all, worst case: every case mixed, so every case steps up. Each llm grader adds a judge call per run. */
  agentRuns: number;
  /** The part of `agentRuns` that is step-up. */
  stepUpRuns: number;
}

/** Graders by tag; `untagged` ones count as Task when a run is scored. */
export interface GraderCounts {
  Task: number;
  Format: number;
  untagged: number;
}

const countGraders = (graders: GraderCounts, dir: string): GraderCounts => {
  const g = join(dir, "graders");
  if (existsSync(g)) for (const f of readdirSync(g)) {
    const tag = gradersOf(readFileSync(join(g, f), "utf8"));
    graders[tag ?? "untagged"]++;
  }
  return graders;
};

/** Counts the graders a staged case still has by the tags staging recorded; staging strips the `tag` key from the files, and drops the Control's Format Graders. */
const countRecorded = (graders: GraderCounts, dir: string, tags: Record<string, GraderTag>): GraderCounts => {
  const g = join(dir, "graders");
  if (existsSync(g)) for (const f of readdirSync(g)) graders[tags[f.replace(/\.md$/, "")] ?? "untagged"]++;
  return graders;
};

/** What a run would do, for free: the invocations, the cases and agent runs in each, and the cap that bounds the cost. */
export function estimateEvals(opts: Omit<EvalOptions, "outDir" | "claude" | "repoRoot">): Estimate {
  const kinds = opts.kinds ?? KINDS;
  const runs = opts.runs ?? 3;
  const smoke = smokeCases(opts);
  const count = (kind: Kind, skills: readonly string[], only: readonly string[] | undefined) => {
    const graders: GraderCounts = { Task: 0, Format: 0, untagged: 0 };
    let cases = 0;
    for (const skill of skills) {
      const dir = join(opts.pluginRoot, "skills", skill, "evals", kind);
      if (!existsSync(dir)) continue;
      for (const c of readdirSync(dir)) {
        if (!statSync(join(dir, c)).isDirectory() || !isChosen(only, skill, c)) continue;
        cases++;
        countGraders(graders, join(dir, c));
      }
    }
    return { cases, graders };
  };
  const controlCases = () => {
    const s = stageControl(opts.pluginRoot, opts.skills, opts.cases);
    const graders: GraderCounts = { Task: 0, Format: 0, untagged: 0 };
    for (const c of s.cases) countRecorded(graders, join(s.root, STAGED_DIR, c.name), c.graders);
    rmSync(s.root, { recursive: true, force: true });
    return { cases: s.cases.length, graders };
  };
  const invocations = plan(opts.config, kinds, opts.control, smoke.length > 0)
    .map(({ model, kind, arm, smoke: isSmoke }) => {
      const { cases, graders } = isSmoke ? count(kind, smoke.map(skillOf), smoke) : arm === "control" ? controlCases() : count(kind, opts.skills, opts.cases);
      const each = isSmoke ? SMOKE_RUNS : runs;
      const stepUpRuns = cases * stepUpRunsOf(each);
      return { model, kind, arm, ...(isSmoke ? { smoke: isSmoke } : {}), cases, agentRuns: cases * each + stepUpRuns, stepUpRuns, graders };
    })
    .filter((i) => i.cases > 0);
  const agentRuns = invocations.reduce((n, i) => n + i.agentRuns, 0);
  const stepUpRuns = invocations.reduce((n, i) => n + i.stepUpRuns, 0);
  const capUsd = opts.config.budgetUsd[opts.budget];
  const keptForQualityUsd = invocations.some((i) => i.kind === "quality") ? capUsd * (opts.qualityShare ?? 0) : 0;
  return { budget: opts.budget, capUsd, runs, keptForQualityUsd, invocations, agentRuns, stepUpRuns };
}

export function formatEstimate(e: Estimate): string {
  const upTo = e.runs + stepUpRunsOf(e.runs);
  const lines = e.invocations.map((i) => {
    const runs = i.stepUpRuns > 0 ? `${e.runs} run(s), up to ${upTo} on a mixed case = ${i.agentRuns} agent run(s) at most` : `${i.smoke ? SMOKE_RUNS : e.runs} run(s) = ${i.agentRuns} agent run(s)`;
    return `${label(i)} on ${i.model}: ${i.cases} case(s) x ${runs}; ${formatCounts(i.graders)}`;
  });
  lines.push(`${e.agentRuns} agent run(s) in all${e.stepUpRuns > 0 ? `, ${e.stepUpRuns} of them step-up` : ""}. The $${e.capUsd} ${e.budget} cap is checked before each run, so the most it can cost is $${e.capUsd.toFixed(2)} plus the runs that are under way.`);
  if (e.keptForQualityUsd > 0) lines.push(`Trigger cases leave $${e.keptForQualityUsd.toFixed(2)} of the cap for quality cases.`);
  return lines.join("\n");
}

const formatCounts = (g: GraderCounts) => `${g.Task} Task, ${g.Format} Format grader(s)${g.untagged ? `, ${g.untagged} untagged (scored as Task)` : ""}`;

const label = (i: { kind: Kind; arm: Arm; smoke?: true }) => (i.smoke ? "Smoke Set" : i.arm === "control" ? `${i.kind} Control` : i.kind);

/** Each case of the Smoke Set runs once: it looks for a Front Door that broke, and measures no score. */
const SMOKE_RUNS = 1;
const skillOf = (smokeCase: string) => smokeCase.split("/")[0]!;
/** The Smoke Set without the skills that run their own trigger cases. */
const smokeCases = (o: Pick<EvalOptions, "smoke" | "skills" | "kinds">) =>
  (o.kinds ?? KINDS).includes("trigger") ? (o.smoke ?? []).filter((c) => !o.skills.includes(skillOf(c))) : [];

interface Step {
  model: string;
  kind: Kind;
  arm: Arm;
  smoke?: true;
}

/** Trigger cases on every target model, then quality cases on the first, then their Control when asked, then the Smoke Set. */
function plan(config: HarnessConfig, kinds: readonly Kind[], control = false, smoke = false): Step[] {
  const out: Step[] = [];
  if (kinds.includes("trigger")) for (const model of config.targetModels) out.push({ model, kind: "trigger", arm: "skill" });
  if (kinds.includes("quality")) {
    out.push({ model: config.targetModels[0]!, kind: "quality", arm: "skill" });
    if (control) out.push({ model: config.targetModels[0]!, kind: "quality", arm: "control" });
  }
  if (smoke) out.push({ model: config.targetModels[0]!, kind: "trigger", arm: "skill", smoke: true });
  return out;
}

/** Runs the skills' Evals within the budget cap, and gives each skill a Verdict against its Baseline. */
export function runEvals(opts: EvalOptions): EvalReport {
  const kinds = opts.kinds ?? KINDS;
  const smoke = smokeCases(opts);
  const claude = opts.claude ?? ["claude"];
  const capUsd = opts.config.budgetUsd[opts.budget];
  const startedAt = new Date().toISOString();
  mkdirSync(opts.outDir, { recursive: true });

  const stages: Partial<Record<Arm | "smoke", Stage>> = {};
  const invocations: Invocation[] = [];
  const cases: CaseResult[] = [];
  const controls: CaseResult[] = [];
  const smokeResults: CaseResult[] = [];
  const planned = new Map<string, number>();
  const missing: string[] = [];
  let spent = 0;
  /** The part of `spent` that is a guess, at its highest. Once there is one, nothing else starts, so that the cap holds. */
  let unknown = 0;
  let capped = false;
  /** Counts what a call cost. A call that gave no cost can have spent all that it was allowed to. */
  const pay = (to: Invocation, costUsd: number | undefined, limitUsd: number) => {
    const cost = costUsd ?? limitUsd;
    spent += cost;
    to.costUsd += cost;
    if (costUsd !== undefined) return;
    unknown += cost;
    to.unknownUsd = (to.unknownUsd ?? 0) + cost;
  };
  try {
    stages.skill = opts.triggerTurns === undefined
      ? stage(opts.pluginRoot, opts.skills, kinds, opts.repoRoot, opts.cases)
      : stageTriggers(opts.pluginRoot, opts.skills, opts.triggerTurns, opts.repoRoot);
    if (opts.control && kinds.includes("quality")) stages.control = stageControl(opts.pluginRoot, opts.skills, opts.cases);
    if (smoke.length > 0) stages.smoke = stage(opts.pluginRoot, smoke.map(skillOf), ["trigger"], opts.repoRoot, smoke);
    for (const c of stages.skill.cases) planned.set(c.skill, (planned.get(c.skill) ?? 0) + (c.kind === "trigger" ? opts.config.targetModels.length : 1));
    const hasQuality = stages.skill.cases.some((c) => c.kind === "quality");
    for (const step of plan(opts.config, kinds, opts.control, smoke.length > 0)) {
      const { model, kind, arm } = step;
      const staged = stages[step.smoke ? "smoke" : arm]!;
      const chosen = staged.cases.filter((c) => c.kind === kind).map((c) => c.name);
      if (chosen.length === 0) continue;
      /** Notes the chosen cases without a run, and gives them back. */
      const miss = (ran: (name: string) => boolean) => {
        const left = chosen.filter((name) => !ran(name));
        const where = arm === "control" ? " (Control)" : kind === "trigger" && !step.smoke && opts.config.targetModels.length > 1 ? ` on ${model}` : "";
        missing.push(...left.map((name) => name + where));
        return left;
      };
      const runs = step.smoke ? SMOKE_RUNS : (opts.runs ?? 3);
      // Trigger cases come first, so without a limit of their own they could leave nothing for the quality cases.
      const limit = kind === "trigger" && !step.smoke && hasQuality ? capUsd * (1 - (opts.qualityShare ?? 0)) : capUsd;
      const remaining = limit - spent;
      if (remaining <= 0 || unknown > 0) {
        invocations.push({ ...step, status: "skipped", costUsd: 0 });
        capped ||= unknown === 0;
        miss(() => false);
        continue;
      }
      const env = gitEnv(staged.root);
      const invName = step.smoke ? `smoke-${model}` : `${kind}-${model}${arm === "control" ? "-control" : ""}`;
      const resultFile = join(opts.outDir, `${invName}.json`);
      const args = [
        "plugin", "eval", staged.root,
        "--eval-dir", STAGED_DIR,
        "--tag", kind,
        "--model", model,
        "--judge-model", opts.config.judgeModel,
        "--runs", String(runs),
        "--ablation", "none",
        "--threshold", "0",
        "--max-cost-usd", remaining.toFixed(4),
        "--no-publish",
        // The tool's own files stay in the report folder too; its default results folder is inside the staged copy.
        "--output-dir", join(opts.outDir, invName, "_tool"),
        "--trust-plugin",
        // Without it the tool deletes each run's temp folder, and its trace with it, before the traces can be copied.
        "--keep-temp",
        "--json", resultFile,
        ...(opts.concurrency ? ["--concurrency", String(opts.concurrency)] : []),
        ...(staged.scaffold ? ["--scaffold"] : []),
        "--allow-tools", ...grants(staged.cases.filter((c) => c.kind === kind)),
      ];
      const r = Bun.spawnSync([...claude, ...args], { stdout: "pipe", stderr: "pipe", env });
      const json = resultOf(resultFile);
      if (!json) {
        const failed: Invocation = { ...step, status: "failed", costUsd: 0, exitCode: r.exitCode, error: toolMessage(r.stderr.toString(), staged.root) };
        pay(failed, undefined, remaining);
        invocations.push(failed);
        miss(() => false);
        continue;
      }
      const invocation: Invocation = { ...step, status: json.partial ? "partial" : "ran", costUsd: 0, exitCode: r.exitCode, resultFile, transcripts: 0, tracesMissing: 0 };
      pay(invocation, json.costUsd, remaining);
      invocations.push(invocation);
      if (json.partial) capped = true;
      const tagsOf = (name: string) => staged.cases.find((x) => x.name === name)?.graders ?? {};
      /** A run passes by its Task Graders alone; the Format gate is separate. */
      const taskPassed = (run: RunJsonRun, tags: Record<string, GraderTag>) => (Object.values(tags).includes("Format") ? taskScore(run, tags) >= 1 : run.passed === true);
      const found = new Map<string, RunJsonRun[]>();
      const aggregate = new Map<string, number | undefined>();
      for (const c of json.cases ?? []) {
        if (!parseCaseName(c.name)) continue;
        found.set(c.name, c.arms?.with ?? []);
        aggregate.set(c.name, c.aggregates?.score);
        const k = keepTranscripts(join(opts.outDir, invName), c.name, found.get(c.name)!);
        addResolved(invocation, k.models);
        invocation.transcripts! += k.kept;
        invocation.tracesMissing! += k.missing;
      }
      // The tool leaves out a case that it cannot load, and says so only on stderr and by its exit code.
      if (miss((name) => (found.get(name)?.length ?? 0) > 0).length > 0) {
        invocation.status = "partial";
        const said = toolMessage(r.stderr.toString(), staged.root);
        if (said !== "") invocation.error = said;
      }

      // The K=5 step-up: a case that is mixed over its first runs (some pass, some fail, none ended in an error) gets 2 more runs, from the same cap.
      const stepped = new Set<string>();
      if (opts.triggerTurns === undefined && stepUpRunsOf(runs) > 0) {
        const mixed = [...found].filter(([name, rs]) => {
          const passes = rs.map((run) => taskPassed(run, tagsOf(name))).filter(Boolean).length;
          return rs.length === runs && rs.every((run) => !run.error) && passes > 0 && passes < rs.length;
        });
        for (const [name, rs] of mixed) {
          const left = limit - spent;
          // A first call that stopped at the cap already spent it: every mixed case stays at 3 and the report names it.
          if (json.partial || left <= 0 || unknown > 0) {
            (invocation.stepUpSkipped ??= []).push(name);
            invocation.status = "partial";
            capped ||= unknown === 0;
            continue;
          }
          const extraFile = join(opts.outDir, `${invName}.stepup-${stepped.size + 1}.json`);
          // Each call has its own tool folder, so the aggregate of the first call is not overwritten.
          const extraDir = join(opts.outDir, invName, "_tool", `stepup-${name}`);
          const extraArgs = args.map((a, i) => (args[i - 1] === "--runs" ? String(stepUpRunsOf(runs)) : args[i - 1] === "--max-cost-usd" ? left.toFixed(4) : args[i - 1] === "--json" ? extraFile : args[i - 1] === "--output-dir" ? extraDir : a));
          const extra = Bun.spawnSync([...claude, ...extraArgs, "--case", name], { stdout: "pipe", stderr: "pipe", env });
          const more = resultOf(extraFile);
          pay(invocation, more?.costUsd, left);
          if (!more) {
            (invocation.stepUpSkipped ??= []).push(name);
            invocation.status = "partial";
            invocation.error = toolMessage(extra.stderr.toString(), staged.root);
            continue;
          }
          if (more.partial) {
            invocation.status = "partial";
            capped = true;
          }
          const extraRuns = more.cases?.find((c) => c.name === name)?.arms?.with ?? [];
          const k = keepTranscripts(join(opts.outDir, invName), name, extraRuns, rs.length + 1);
          addResolved(invocation, k.models);
          invocation.transcripts! += k.kept;
          invocation.tracesMissing! += k.missing;
          rs.push(...extraRuns);
          stepped.add(name);
        }
      }

      for (const [name, withRuns] of found) {
        const tags = tagsOf(name);
        // Only the Task Graders make the score; a failed Format Grader gates the skill arm's pass.
        const formatFailedRuns = withRuns.filter((run) => formatFailed(run, tags)).length;
        const taskScores = withRuns.map((run) => taskScore(run, tags));
        const hasFormat = Object.values(tags).includes("Format");
        const passedRuns = withRuns.filter((run, i) => (hasFormat ? taskScores[i]! >= 1 : run.passed) && !formatFailed(run, tags)).length;
        // The score is the mean over all of a case's runs, so a stepped-up case weighs the same as any other in its skill's mean.
        const mean = withRuns.length > 0 && (hasFormat || stepped.has(name) || opts.triggerTurns !== undefined) ? taskScores.reduce((a, b) => a + b, 0) / withRuns.length : (aggregate.get(name) ?? 0);
        const runErrors = withRuns.flatMap((run) => run.error ?? []);
        const firstError = runErrors.find((e) => !TURN_LIMIT.test(e)) ?? runErrors[0];
        (step.smoke ? smokeResults : arm === "control" ? controls : cases).push({
          name,
          kind: parseCaseName(name)!.kind,
          model,
          score: mean,
          runs: withRuns.length,
          steppedUp: stepped.has(name),
          formatFailedRuns,
          passedRuns,
          passed: withRuns.length > 0 && passedRuns * 2 > withRuns.length,
          errors: withRuns.filter((run) => run.error).length,
          ...(firstError ? { error: firstError } : {}),
        });
      }
    }
  } finally {
    for (const s of Object.values(stages)) rmSync(s.root, { recursive: true, force: true });
  }

  const models = [...new Set(invocations.filter((i) => i.status !== "skipped").flatMap((i) => i.resolvedModels ?? [i.model]))];
  const skills: SkillResult[] = opts.skills.map((skill) => {
    const own = cases.filter((c) => parseCaseName(c.name)?.skill === skill);
    const judged = judgedEntry(own.map((c) => c.score), models, startedAt, {
      trigger: own.filter((c) => c.kind === "trigger").map((c) => c.score),
      quality: own.filter((c) => c.kind === "quality").map((c) => c.score),
    });
    const file = join(opts.pluginRoot, "skills", skill, ...BASELINE_FILE.split("/"));
    const recorded = parseBaseline(existsSync(file) ? readFileSync(file, "utf8") : undefined)?.judged;
    const baseline = opts.triggerTurns === undefined ? comparable(recorded, kinds) : undefined;
    // Only cases that ran without an error in both arms are paired.
    const pairs = own.flatMap((c) => {
      const control = controls.find((x) => x.name === c.name && x.model === c.model);
      return control && control.runs > 0 && c.runs > 0 && control.errors + c.errors === 0 ? [{ skill: c.score, control: control.score }] : [];
    });
    const gain = uplift(pairs);
    return {
      skill, cases: own, planned: planned.get(skill) ?? 0, mean: judged.mean, ...(opts.triggerTurns === undefined ? { judged } : {}), baseline,
      ...(recorded && !baseline && opts.triggerTurns === undefined ? { baselineLacks: kinds[0] } : {}),
      verdict: own.length === 0 ? "no baseline" : verdict(baseline, judged.mean),
      ...(gain ? { uplift: gain } : {}),
    };
  });

  const reportFile = join(opts.outDir, "report.json");
  const partial = missing.length > 0 || invocations.some((i) => i.status === "partial" || i.status === "skipped");
  const scope = opts.scope ?? opts.skills;
  const reached = new Set([...cases, ...smokeResults].filter((c) => c.runs > 0).map((c) => parseCaseName(c.name)!.skill));
  const report: EvalReport = {
    startedAt, budget: opts.budget, capUsd, spentUsd: spent, ...(unknown > 0 ? { unknownUsd: unknown } : {}), partial, ...(opts.cases || opts.runs !== undefined || opts.otherModels ? { narrowed: true as const } : {}),
    ...(opts.triggerTurns === undefined ? {} : { triggersOnly: true as const }), capped, missing, invocations, kinds: [...new Set(kinds)], skills,
    ...(smoke.length > 0 ? { smoke: { planned: smoke, cases: smokeResults } } : {}),
    scope: scope.length, notRun: scope.filter((s) => !reached.has(s)), reportFile,
  };
  writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

const signed = (x: number) => `${x < 0 ? "-" : "+"}${Math.abs(x).toFixed(2)}`;
const formatUplift = (u: Uplift) =>
  `Uplift ${signed(u.mean)} [${signed(u.ci95[0])}, ${signed(u.ci95[1])}] over Control ${u.control.toFixed(2)} on ${u.n} case(s): ${u.call}`;

/** A Baseline from another model version mixes the change of model with the change of the skill. */
const sameModels = (a: JudgedEntry, b: JudgedEntry) => [...a.models].sort().join() === [...b.models].sort().join();

const ranOf = (cases: CaseResult[]) => cases.filter((c) => c.runs > 0);

/** "3/4 cases pass by majority", with the cases that did not run, or "not run". */
function formatCases(cases: CaseResult[], planned: number): string {
  const ran = ranOf(cases);
  if (ran.length === 0) return planned === 0 ? "not run (it has no such cases)" : `not run (0 of ${planned} cases)`;
  const missing = planned - ran.length;
  return `${ran.filter((c) => c.passed).length}/${ran.length} cases pass by majority${missing > 0 ? ` (${missing} of ${planned} not run)` : ""}`;
}

const smokeLine = (s: NonNullable<EvalReport["smoke"]>) => {
  const failed = ranOf(s.cases).filter((c) => !c.passed).map((c) => c.name);
  const text = `Smoke Set, one run per case: ${formatCases(s.cases, s.planned.length)}`;
  return failed.length > 0 ? `${text}. Failed: ${failed.join(", ")}` : text;
};

const coverageLine = (r: EvalReport) => `Coverage: ${r.scope - r.notRun.length} of ${r.scope} skills had at least one case run.`;

/** The lines in which the tool names a case that it cannot load, or else its last line. */
const reason = (error: string) => {
  const lines = error.split("\n"), named = lines.filter((l) => l.startsWith("✗"));
  return named.length > 0 ? named.join("; ") : lines.at(-1)!;
};
/** What a run spent. When nobody knows a part of it, the known part, and the most that the rest can be. */
const spend = (r: EvalReport) => {
  const of = `of the $${r.capUsd} ${r.budget} cap`;
  if (!r.unknownUsd) return `$${r.spentUsd.toFixed(2)} ${of}`;
  if (r.spentUsd === r.unknownUsd) return `A run gave no result: ${unknownCost(r.unknownUsd)} ${of}`;
  return `$${(r.spentUsd - r.unknownUsd).toFixed(2)} ${of} is known to be spent, and a run gave no result: ${unknownCost(r.unknownUsd)}`;
};

/** The chosen cases without a run, and the calls that did not run to their end, with the reason. */
const unfinished = (r: EvalReport) => [
  ...(r.missing.length > 0 ? [`${r.missing.length} chosen case(s) did not run: ${r.missing.join(", ")}`] : []),
  ...r.invocations.filter((x) => x.status !== "ran").map((i) => `${label(i)} on ${i.model}: ${i.status}${i.error ? `: ${reason(i.error)}` : ""}`),
];

/** The report as Markdown for a CI job summary: the status, a row per skill, the Smoke Set and the skills that were not run. */
export function formatSummary(r: EvalReport): string {
  const cell = (text: string) => text.replace(/\|/g, "\\|");
  const failed = r.invocations.some((i) => i.status === "failed");
  const status = failed ? "Incomplete: a call failed" : r.capped ? "Partial: the cap stopped the run" : r.partial ? "Partial: not every chosen case ran" : "Complete: every chosen case ran";
  const lines = ["## Paid Evals", "", `**${status}.** ${spend(r)}${r.unknownUsd ? "" : " spent"}. ${coverageLine(r)}`, ""];
  if (r.skills.length > 0) {
    lines.push("| Skill | Cases | Mean | Verdict |", "|---|---|---|---|");
    for (const s of r.skills) {
      const ran = ranOf(s.cases).length > 0;
      lines.push(`| ${s.skill} | ${formatCases(s.cases, s.planned)} | ${ran ? s.mean.toFixed(2) : "-"} | ${ran ? s.verdict : "-"} |`);
    }
  } else lines.push("No skill was chosen for its own cases.");
  if (r.smoke) lines.push("", `${smokeLine(r.smoke)}.`);
  const open = unfinished(r);
  if (open.length > 0) lines.push("", ...open.map((l) => `- ${cell(l)}`));
  if (r.notRun.length > 0) lines.push("", `<details><summary>${r.notRun.length} skill(s) not run</summary>`, "", r.notRun.join(", "), "", "</details>");
  return `${lines.join("\n")}\n`;
}

/** One line per skill, then the spend. */
export function formatEvalReport(r: EvalReport): string {
  const lines = r.skills.map((s) => {
    if (ranOf(s.cases).length === 0) return `${s.skill}: ${formatCases(s.cases, s.planned)}`;
    const base = s.baseline ? ` vs Baseline ${s.baseline.mean.toFixed(2)} (MDE ${s.baseline.mde.toFixed(2)}${sameModels(s.baseline, s.judged!) ? "" : `, recorded on ${s.baseline.models.join(", ")}`})` : "";
    const lacks = s.baselineLacks ? ` (not compared: the Baseline has no ${s.baselineLacks}-only mean)` : "";
    return `${s.skill}: ${formatCases(s.cases, s.planned)}, mean ${s.mean.toFixed(2)}${base}: ${s.verdict}${lacks}${s.uplift ? `; ${formatUplift(s.uplift)}` : ""}`;
  });
  if (r.smoke) lines.push(smokeLine(r.smoke));
  const gated = r.skills.flatMap((s) => s.cases).filter((c) => c.formatFailedRuns > 0);
  if (gated.length > 0) lines.push(`Format gate failed in ${gated.length} case(s): ${gated.map((c) => c.name).join(", ")}. Scores count Task Graders only.`);
  const up = r.skills.flatMap((s) => s.cases).filter((c) => c.steppedUp);
  if (up.length > 0) lines.push(`${up.length} case(s) stepped up from ${STEP_UP_FROM} to ${STEP_UP_TO} runs (mixed results): ${up.map((c) => c.name).join(", ")}.`);
  const left = r.invocations.flatMap((i) => i.stepUpSkipped ?? []);
  if (left.length > 0) lines.push(`${r.unknownUsd ? "a run that gave no result" : "the cap"} left ${left.length} mixed case(s) at ${STEP_UP_FROM} runs: ${left.join(", ")}.`);
  const noTrace = r.invocations.reduce((n, i) => n + (i.tracesMissing ?? 0), 0);
  if (noTrace > 0) lines.push(`${noTrace} run(s) have no trace file to keep (no \`tracePath\`, or the file is gone).`);
  const errored = [...r.skills.flatMap((s) => s.cases), ...(r.smoke?.cases ?? [])].filter((c) => c.errors > 0);
  if (errored.length > 0) {
    const runs = errored.reduce((n, c) => n + c.errors, 0);
    lines.push(`${runs} run(s) in ${errored.length} case(s) ended in an error, so their scores do not measure the skill: ${errored[0]!.error!.split("\n")[0]!.slice(0, 200)}`);
  }
  const resolved = [...new Set(r.invocations.flatMap((i) => i.resolvedModels ?? []))];
  if (resolved.length > 0) lines.push(`Models: ${resolved.join(", ")}.`);
  lines.push(...unfinished(r));
  if (r.notRun.length > 0) lines.push(coverageLine(r));
  lines.push(`${spend(r)}${r.capped ? ", stopped at the cap: results are partial" : r.partial ? ": results are partial" : ""}. Report: ${r.reportFile}`);
  return lines.join("\n");
}
