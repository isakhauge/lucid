import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { contentHash } from "../eval/baseline";
import type { EvalReport } from "../eval/run";
import { KINDS } from "../eval/stage";
import { loadCorpus } from "../lint/corpus";
import { formatReport, lint } from "../lint/lint";
import { denylistNote } from "../lint/privacy";
import { RULES } from "../lint/rules";
import { applyRelease, startBranch } from "../release/apply";
import { type Level, changelogSection, git, planRelease } from "../release/plan";
import type { Command } from "./command";

export const releaseCommand: Command = {
  path: ["release"],
  summary: "Open a Release PR: release [--dry-run] [--report <eval-report.json>] [--raise <skill>=<level>]... [--no-pr] [--json]. It bumps versions, writes CHANGELOG.md and re-records Baselines on a release/vX.Y.Z branch.",
  async run(args) {
    const dryRun = args.includes("--dry-run");
    const json = args.includes("--json");
    const raise: Record<string, Level> = {};
    let report: EvalReport | undefined;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--report") {
        const file = args[++i];
        if (!file) return { ok: false, message: "--report needs a file" };
        report = JSON.parse(readFileSync(file, "utf8")) as EvalReport;
        if (report.triggersOnly) return { ok: false, message: `${file} is a test of only the triggers, so its scores cannot record a Baseline` };
        if (report.partial) return { ok: false, message: `${file} is a partial report: ${report.missing?.length ? `${report.missing.length} chosen case(s) did not run` : "the run was cut short"}, so its scores cannot record a Baseline` };
        const left = KINDS.filter((k) => report!.kinds && !report!.kinds.includes(k));
        if (left.length > 0) return { ok: false, message: `${file} has no ${left.join(" or ")} cases: a Baseline is recorded from a run of every kind, so its means stay comparable` };
        const crashed = (report.invocations ?? []).filter((i) => i.status === "failed" && i.arm !== "control");
        if (crashed.length > 0) return { ok: false, message: `${file} is incomplete: ${crashed.map((i) => `${i.kind} on ${i.model}`).join(", ")} failed to run, so its scores cannot record a Baseline` };
      } else if (args[i] === "--raise") {
        const [skill, level] = (args[++i] ?? "").split("=");
        if (!skill || !["patch", "minor", "major"].includes(level ?? "")) return { ok: false, message: "--raise needs <skill>=patch|minor|major" };
        raise[skill] = level as Level;
      } else if (!["--dry-run", "--json", "--no-pr"].includes(args[i]!)) return { ok: false, message: `Unknown argument: ${args[i]}` };
    }
    const pluginDir = relative(REPO_ROOT, PLUGIN_ROOT).split(sep).join("/");
    const plan = planRelease({ repoRoot: REPO_ROOT, pluginDir, report, raise });
    const section = changelogSection(plan);
    const text = [`Release ${plan.pluginOld} → ${plan.pluginNext} (largest skill change: ${plan.level}) since ${plan.since ?? "the start"}`, ...plan.blocked.map((b) => `BLOCKED: ${b}`), "", section].join("\n");
    if (dryRun || plan.blocked.length > 0) return { ok: plan.blocked.length === 0, message: json ? JSON.stringify({ plan, section }) : text, data: { plan, section } };

    const sh = (...a: string[]) => git(REPO_ROOT, ...a);
    if (sh("status", "--porcelain").out) return { ok: false, message: "release needs a clean working tree: commit or stash your changes first" };
    const tag = `v${plan.pluginNext}`;
    const branch = `release/${tag}`;
    const started = startBranch(REPO_ROOT, branch);
    if (!started) return { ok: false, message: `Could not create branch ${branch}` };
    const fail = (why: string) => {
      const refused = started.undo();
      return { ok: false, message: `${why}\n${refused ? `The clean-up stopped at \`${refused}\`: the checkout still holds the Release on ${branch}.` : `The checkout is as it was, and ${branch} is gone from it.`}` };
    };
    try {
      let lintReport: ReturnType<typeof lint> | undefined;
      let corpus: ReturnType<typeof loadCorpus> | undefined;
      const changed = applyRelease(plan, {
        repoRoot: REPO_ROOT,
        pluginDir,
        report,
        staticEntry(skill) {
          if (!corpus) {
            sh("add", "-A"); // the Linter reads tracked files only
            corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
            lintReport = lint(corpus, RULES);
          }
          const s = corpus.skills.find((x) => x.name === skill)!;
          const own = lintReport!.findings.filter((f) => f.skill === skill);
          return { hash: contentHash(s), errors: own.filter((f) => f.severity === "error").length, warnings: own.filter((f) => f.severity === "warning").length };
        },
      });
      sh("add", "-A");
      const after = lint(loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX), RULES);
      if (after.errors > 0) return fail(`The Release ${tag} fails lint.\n${formatReport(after)}`);
      if (!sh("commit", "-m", `release: ${tag}`).ok) return fail(`Could not commit ${tag}.`);
      const done = `Committed ${tag} on ${branch}: ${changed.length} file(s).\n${denylistNote(after.denylist)}`;
      if (args.includes("--no-pr")) return { ok: true, message: `${done}\n\n${section}`, data: { plan, changed } };
      if (!sh("push", "-u", "origin", branch).ok) return fail(`The push failed, so there is no Release PR for ${tag}.`);
      const pr = Bun.spawnSync(["gh", "pr", "create", "--base", "main", "--head", branch, "--title", `release: ${tag}`, "--body", section], { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" });
      if (pr.exitCode !== 0)
        return fail(`gh pr create failed: ${pr.stderr.toString().trim()}\n${branch} is on origin: open its PR there, or delete it there before you run the Release again.`);
      return { ok: true, message: `${done}\nRelease PR: ${pr.stdout.toString().trim()}`, data: { plan, changed } };
    } catch (err) {
      return fail(`The Release ${tag} stopped: ${(err as Error).message}`);
    }
  },
};
