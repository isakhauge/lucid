import { readFileSync } from "node:fs";
import { loadConfig } from "../core/config";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { bodyProblems } from "../improve/body";
import { detectAndQueue } from "../improve/local";
import { formatImprove, improve } from "../improve/loop";
import { defaultRunners } from "../improve/runners";
import { denylistNote, loadDenylist } from "../lint/privacy";
import { closeStore, openStore } from "../store/db";
import type { Command } from "./command";

export const improveCommand: Command = {
  path: ["improve"],
  summary:
    "Turn queued Findings into draft Improvement Proposal PRs, under the local cap: improve [--dry-run] [--json]. improve --check-body <file> checks a PR body against the template.",
  async run(args) {
    const i = args.indexOf("--check-body");
    if (i >= 0) {
      const file = args[i + 1];
      if (!file) return { ok: false, message: "--check-body needs a file" };
      const problems = bodyProblems(readFileSync(file, "utf8"));
      return { ok: problems.length === 0, message: problems.length ? problems.map((p) => `- ${p}`).join("\n") : "The PR body follows the template.", data: problems };
    }
    const config = loadConfig();
    const db = openStore();
    try {
      detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
      const claude = process.env.HARNESS_CLAUDE ? (JSON.parse(process.env.HARNESS_CLAUDE) as string[]) : undefined;
      const report = await improve(db, {
        repoRoot: REPO_ROOT,
        capUsd: config.budgetUsd.local,
        maxOpen: config.improvement.maxOpenProposals ?? 3,
        maxOpenPerSkill: config.improvement.maxOpenProposalsPerSkill ?? 1,
        runners: defaultRunners(claude),
        dryRun: args.includes("--dry-run"),
      });
      return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : `${formatImprove(report)}\n${denylistNote(loadDenylist()?.length)}`, data: report };
    } finally {
      closeStore(db);
    }
  },
};
