import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { claudeCommand } from "../core/claude";
import { loadConfig, MODEL_ALIASES } from "../core/config";
import { noHook } from "../core/home";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { BASELINE_FILE, checkStatic, parseBaseline } from "../eval/baseline";
import { changedSkills } from "../eval/changed";
import { formatLoad, loadCases } from "../eval/load";
import { type Budget, estimateEvals, formatEstimate, formatEvalReport, formatSummary, runEvals } from "../eval/run";
import { type Kind, KINDS } from "../eval/stage";
import { loadCorpus } from "../lint/corpus";
import { lint } from "../lint/lint";
import { denylistNote } from "../lint/privacy";
import { RULES } from "../lint/rules";
import { closeStore, openStore } from "../store/db";
import { importEvalReport } from "../store/import";
import type { Command } from "./command";

/** Puts the report in the Store. The Evals are paid for by now, so an error here must not hide or fail their result. */
function storeReport(reportFile: string): string {
  try {
    const db = openStore();
    try {
      importEvalReport(db, reportFile);
      return "imported";
    } finally {
      closeStore(db);
    }
  } catch (err) {
    return `not imported: ${(err as Error).message.split("\n")[0]}`;
  }
}

/** The same call, as a person would type it in a shell. */
const typed = (args: string[]) => args.map((a) => (/^[\w./:@^~=-]+$/.test(a) ? a : `"${a}"`)).join(" ");

export const evalCommand: Command = {
  path: ["eval"],
  summary:
    "Run Evals: eval [skill...] [--changed <commit>: the skills changed since that commit, then the Smoke Set] [--summary <file>: add a Markdown summary to it] [--budget local|ci|nightly|release] [--kind trigger|quality] [--case <folder name>]... [--model fable|opus|sonnet|haiku]... [--runs n] [--control: also run the quality cases with no skill, and report Uplift] [--concurrency 1-8] [--cap <usd>: lower the cap of the budget] [--json]. It shows the runs and the most they can cost, and starts nothing. With --paid it costs money and runs them. eval --static checks the static Baselines, eval --load loads each case and runs its scaffold as a paid run does, with no model, and eval --estimate shows only the plan; all are free, also next to --paid.",
  tool: "eval",
  async run(args) {
    let budget: Budget = "local";
    let runs: number | undefined;
    let json = false;
    let staticOnly = false;
    let load = false;
    let estimate = false;
    let paid = false;
    let control = false;
    let concurrency: number | undefined;
    let cap: number | undefined;
    let base: string | undefined;
    let summary: string | undefined;
    const kinds: Kind[] = [];
    const cases: string[] = [];
    const models: string[] = [];
    const names: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i]!;
      if (a === "--json") json = true;
      else if (a === "--static") staticOnly = true;
      else if (a === "--load") load = true;
      else if (a === "--estimate") estimate = true;
      else if (a === "--control") control = true;
      else if (a === "--changed") {
        base = args[++i];
        if (!base) return { ok: false, message: "--changed needs a commit to compare with" };
      }
      else if (a === "--summary") {
        summary = args[++i];
        if (!summary) return { ok: false, message: "--summary needs a file" };
      }
      else if (a === "--case") {
        const c = args[++i];
        if (!c) return { ok: false, message: "--case needs a case folder name" };
        cases.push(c);
      }
      else if (a === "--model") {
        const m = args[++i];
        if (!m || !(MODEL_ALIASES as readonly string[]).includes(m)) return { ok: false, message: `--model needs one of ${MODEL_ALIASES.join(", ")}` };
        models.push(m);
      }
      else if (a === "--concurrency") {
        concurrency = Number(args[++i]);
        if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) return { ok: false, message: "--concurrency needs a whole number from 1 to 8" };
      }
      else if (a === "--cap") {
        cap = Number(args[++i]);
        if (!Number.isFinite(cap) || cap < 0) return { ok: false, message: "--cap needs a dollar amount" };
      }
      else if (a === "--budget") {
        const b = args[++i];
        if (b !== "local" && b !== "ci" && b !== "nightly" && b !== "release") return { ok: false, message: `Unknown budget: ${b}` };
        budget = b;
      } else if (a === "--paid") paid = true;
      else if (a === "--kind") {
        const k = args[++i];
        if (k !== "trigger" && k !== "quality") return { ok: false, message: `Unknown kind: ${k}` };
        kinds.push(k);
      } else if (a === "--runs") {
        runs = Number(args[++i]);
        if (!Number.isInteger(runs) || runs < 1) return { ok: false, message: "--runs needs a whole number of at least 1" };
      } else if (a.startsWith("-")) return { ok: false, message: `Unknown argument: ${a}` };
      else names.push(a);
    }
    const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
    const missing = names.filter((n) => !corpus.skills.some((s) => s.name === n));
    if (missing.length > 0) return { ok: false, message: `No such skill: ${missing.join(", ")}` };
    const all = corpus.skills.map((s) => s.name);
    let skills = names.length > 0 ? names : all;
    if (base !== undefined) {
      if (names.length > 0 || cases.length > 0) return { ok: false, message: "--changed chooses the skills and cases itself, so it takes no skill names and no --case" };
      try {
        const changed = changedSkills(REPO_ROOT, base, SKILLS_PREFIX);
        skills = all.filter((s) => changed.includes(s));
      } catch (err) {
        return { ok: false, message: (err as Error).message };
      }
    }

    const known = (c: string) => skills.some((s) => (kinds.length ? kinds : KINDS).some((k) => existsSync(join(PLUGIN_ROOT, "skills", s, "evals", k, c, "prompt.md"))));
    const unknown = cases.filter((c) => !known(c));
    if (unknown.length > 0) return { ok: false, message: `No such case in the chosen skills: ${unknown.join(", ")}` };
    const only = cases.length ? cases : undefined;

    if (staticOnly) {
      const report = lint(corpus, RULES);
      const results = corpus.skills
        .filter((s) => skills.includes(s.name))
        .map((s) => {
          const own = report.findings.filter((f) => f.skill === s.name);
          const counts = { errors: own.filter((f) => f.severity === "error").length, warnings: own.filter((f) => f.severity === "warning").length };
          return { skill: s.name, result: checkStatic(s, parseBaseline(s.files.get(BASELINE_FILE)), counts), ...counts };
        });
      const bad = results.filter((r) => r.result === "mismatch");
      const message = json ? JSON.stringify(results) : `${results.map((r) => `${r.skill}: static Baseline ${r.result}`).join("\n") || "no skills"}\n${denylistNote(report.denylist)}`;
      return { ok: bad.length === 0, message, data: results };
    }

    if (load) {
      const claude = claudeCommand();
      if (!claude && !Bun.which("claude")) return { ok: false, message: "--load needs Claude Code, which was not found" };
      const r = await loadCases({ pluginRoot: PLUGIN_ROOT, repoRoot: REPO_ROOT, skills, kinds: kinds.length ? kinds : undefined, cases: only, claude });
      return { ok: r.problems.length === 0, message: json ? JSON.stringify(r) : formatLoad(r), data: r };
    }

    const config = loadConfig();
    // --model replaces the target models for this run only.
    if (models.length > 0) config.targetModels = models;
    // --cap lowers the budget's cap, for a caller with less left to spend, such as the Improvement Loop.
    if (cap !== undefined) config.budgetUsd[budget] = Math.min(config.budgetUsd[budget], cap);
    const chosen = base === undefined ? {} : { smoke: config.changedEvals.smokeCases, qualityShare: config.changedEvals.qualityShare, scope: all };
    const note = base === undefined ? "" : `Changed since ${base}: ${skills.join(", ") || "no skill"}.\n`;

    if (estimate || !paid) {
      const e = estimateEvals({ pluginRoot: PLUGIN_ROOT, skills, config, budget, cases: only, runs, control, kinds: kinds.length ? kinds : undefined, ...chosen });
      const again = estimate || e.agentRuns === 0 ? "" : `Nothing was started. To pay for it: bun run harness eval ${typed([...args, "--paid"])}`;
      const data = { ...e, paid: false, ...(again ? { note: again } : {}) };
      return { ok: true, message: json ? JSON.stringify(data) : `${note}${formatEstimate(e)}${again && `\n${again}`}`, data };
    }

    // The process id keeps apart two runs that start in the same millisecond.
    const outDir = join(REPO_ROOT, "dist", "evals", `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`);
    const report = runEvals({ pluginRoot: PLUGIN_ROOT, repoRoot: REPO_ROOT, skills, config, budget, cases: only, runs, control, concurrency, kinds: kinds.length ? kinds : undefined, outDir, claude: claudeCommand(), otherModels: models.length > 0, ...chosen });
    if (summary) appendFileSync(summary, formatSummary(report));
    const failed = report.invocations.filter((i) => i.status === "failed");
    // A gate run of the Improvement Loop measures a fix that nobody merged, so it says nothing about the skill as it is.
    const store = noHook() ? undefined : storeReport(report.reportFile);
    const data = store ? { ...report, store } : report;
    const lost = store && store !== "imported" ? `\nThe result is not in the Store: ${store.slice("not imported: ".length)}\nImport it with \`bun run harness store import "${report.reportFile}"\`` : "";
    return { ok: failed.length === 0, message: json ? JSON.stringify(data) : `${note}${formatEvalReport(report)}${lost}`, data };
  },
};
