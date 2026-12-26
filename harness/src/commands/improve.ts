import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { claudeCommand } from "../core/claude";
import { loadConfig } from "../core/config";
import { noHook } from "../core/home";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { isFrontDoor } from "../eval/stage";
import { bodyProblems } from "../improve/body";
import { failedFindings, retryFailed, retryWithCap } from "../improve/findings";
import { detectAndQueue } from "../improve/local";
import { formatImprove, improve } from "../improve/loop";
import { defaultRunners } from "../improve/runners";
import { costPerRun, formatMeasure, formatPlan, measureTriggers, planTriggers, saveScore } from "../improve/trigger-score";
import { denylistNote, loadDenylist } from "../lint/privacy";
import { closeStore, openStore } from "../store/db";
import type { Command } from "./command";

const BAD_CAP = "--cap needs a dollar amount above 0";
/** The value of `--cap`, which a person may set above the configured cap. */
function capArg(args: string[]): number | "bad" | undefined {
  const i = args.indexOf("--cap");
  if (i < 0) return undefined;
  const cap = Number(args[i + 1]);
  return Number.isFinite(cap) && cap > 0 ? cap : "bad";
}

/** The arguments without `--cap` and its value. */
function withoutCap(args: string[]): string[] {
  const i = args.indexOf("--cap");
  return args.filter((_, at) => i < 0 || (at !== i && at !== i + 1));
}

export const improveCommand: Command = {
  path: ["improve"],
  summary:
    "Turn queued Findings into draft Improvement Proposal PRs, under the local cap: improve [--measure: also run the trigger test that a missed-trigger fix is compared by] [--cap <usd>] [--json]. It shows what it would do, the runs and the most it can cost, and starts no fix. With --paid it costs money and does it. improve --check-body <file> checks a PR body against the template. See also improve measure, improve failed and improve retry.",
  async run(args) {
    const i = args.indexOf("--check-body");
    if (i >= 0) {
      const file = args[i + 1];
      if (!file) return { ok: false, message: "--check-body needs a file" };
      const problems = bodyProblems(readFileSync(file, "utf8"));
      return { ok: problems.length === 0, message: problems.length ? problems.map((p) => `- ${p}`).join("\n") : "The PR body follows the template.", data: problems };
    }
    const cap = capArg(args);
    if (cap === "bad") return { ok: false, message: BAD_CAP };
    // `--dry-run` is from before `--paid` was needed, and asks for what now happens without it.
    const unknown = withoutCap(args).find((a) => !["--paid", "--dry-run", "--measure", "--json"].includes(a));
    if (unknown) return { ok: false, message: `Unknown argument: ${unknown}` };
    const paid = args.includes("--paid") && !args.includes("--dry-run");
    const measure = args.includes("--measure");
    const config = loadConfig();
    const capUsd = cap ?? config.budgetUsd.local;
    const db = openStore();
    try {
      retryWithCap(db, capUsd);
      detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
      const report = await improve(db, {
        repoRoot: REPO_ROOT,
        capUsd,
        maxOpen: config.improvement.maxOpenProposals ?? 3,
        maxOpenPerSkill: config.improvement.maxOpenProposalsPerSkill ?? 1,
        runners: defaultRunners(claudeCommand()),
        paid,
        measure,
        say: (line) => console.error(line),
      });
      const text = [formatImprove(report), denylistNote(loadDenylist()?.length)];
      if (!paid && report.attempts.some((a) => a.plan)) text.push(`Nothing was started. To pay for it: bun run harness improve${measure ? " --measure" : ""} --cap ${capUsd} --paid`);
      return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : text.join("\n"), data: report };
    } finally {
      closeStore(db);
    }
  },
};

export const improveFailedCommand: Command = {
  path: ["improve", "failed"],
  summary: "List the Findings that were set aside, because their fix failed its gate or did not fit the cost cap: improve failed [--json].",
  async run(args) {
    const db = openStore();
    try {
      const failed = failedFindings(db);
      if (args.includes("--json")) return { ok: true, message: JSON.stringify(failed), data: failed };
      const lines = failed.map((f) => {
        const back = f.capUsd ? `It comes back with \`improve --cap\` above ${f.capUsd}, or with \`improve retry\`.` : "It comes back when its SKILL.md changes or its value gets 50% worse, or with `improve retry`.";
        const now = f.later ? `It came back as #${f.later.id}, which is ${f.later.status}.` : back;
        return `#${f.id} ${f.skill} ${f.kind}, ${new Date(f.updated_at).toISOString().slice(0, 10)}, value ${f.value}: ${f.note ?? "no reason recorded"}. ${now}`;
      });
      return { ok: true, message: lines.join("\n") || "No failed Findings.", data: failed };
    } finally {
      closeStore(db);
    }
  },
};

export const improveRetryCommand: Command = {
  path: ["improve", "retry"],
  summary: "Put a failed Finding back in the queue: improve retry <id>. It costs nothing; the next `improve --paid` tries it again if it still meets its limit.",
  async run(args) {
    const id = Number(args[0]);
    if (args.length !== 1 || !Number.isInteger(id)) return { ok: false, message: "improve retry needs one <id> from `improve failed`" };
    const db = openStore();
    try {
      const r = retryFailed(db, id);
      return r.ok ? { ok: true, message: `#${id} ${r.skill} ${r.kind} is back in the queue. The next \`bun run harness improve --paid\` tries it again if it still meets its limit.` } : { ok: false, message: `Nothing changed: ${r.reason}.` };
    } finally {
      closeStore(db);
    }
  },
};

/** No MCP tool: only a person starts it, and only with `--paid`. */
export const improveMeasureCommand: Command = {
  path: ["improve", "measure"],
  summary:
    "Score how often plain requests reach a Front Door's skill, with a short test of only the triggers: improve measure <front door>... | --front-doors [--cap <usd>] [--json]. It shows the runs and the most it can cost, and starts nothing. With --paid it costs money and keeps the score of each complete test, for `improve --measure`.",
  async run(args) {
    const cap = capArg(args);
    if (cap === "bad") return { ok: false, message: BAD_CAP };
    const rest = withoutCap(args);
    const unknown = rest.find((a) => a.startsWith("--") && !["--front-doors", "--paid", "--json"].includes(a));
    if (unknown) return { ok: false, message: `Unknown argument: ${unknown}` };
    const skills = rest.includes("--front-doors")
      ? readdirSync(SKILLS_DIR).filter((s) => existsSync(join(SKILLS_DIR, s, "SKILL.md")) && isFrontDoor(PLUGIN_ROOT, s)).sort()
      : [...new Set(rest.filter((a) => !a.startsWith("--")))];
    if (skills.length === 0) return { ok: false, message: "improve measure needs a Front Door, or --front-doors for all of them" };
    const wrong = skills.filter((s) => !isFrontDoor(PLUGIN_ROOT, s));
    if (wrong.length > 0) return { ok: false, message: `${wrong.join(", ")}: not a Front Door. Only a Front Door is chosen by its description` };
    const config = loadConfig();
    const plan = planTriggers({ pluginRoot: PLUGIN_ROOT, skills, config, capUsd: cap ?? config.budgetUsd.triggerTest });
    const empty = plan.skills.filter((s) => s.cases === 0);
    if (empty.length > 0) return { ok: false, message: `${empty.map((s) => s.skill).join(", ")}: no trigger case is a plain request that checks for a skill` };

    const json = args.includes("--json");
    const db = openStore();
    try {
      const text = formatPlan(plan, costPerRun(db));
      if (!rest.includes("--paid")) {
        const again = `bun run harness improve measure ${rest.includes("--front-doors") ? "--front-doors" : skills.join(" ")} --cap ${plan.capUsd} --paid`;
        return { ok: true, message: json ? JSON.stringify(plan) : `${text}\nNothing was started. To pay for it: ${again}`, data: plan };
      }
      console.error(text);
      const outDir = join(REPO_ROOT, "dist", "evals", `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}-triggers`);
      const report = measureTriggers({ pluginRoot: PLUGIN_ROOT, repoRoot: REPO_ROOT, skills, config, capUsd: plan.capUsd, outDir, claude: claudeCommand() });
      // Inside the loop's gate it measures a fix that nobody merged.
      if (!noHook()) for (const r of report.results) if (r.score) saveScore(db, r.score);
      return { ok: report.results.every((r) => r.score), message: json ? JSON.stringify(report) : formatMeasure(report), data: report };
    } finally {
      closeStore(db);
    }
  },
};
