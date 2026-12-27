import { realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { loadConfig } from "../core/config";
import { NO_HOOK_ENV } from "../core/home";
import { PLUGIN_ROOT } from "../core/paths";
import { type Budget, TURN_LIMIT } from "../eval/run";
import type { Runners } from "./loop";
import type { MeasureReport } from "./trigger-score";

async function run(cmd: string[], cwd: string, stdin?: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const p = Bun.spawn(cmd, { cwd, stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin), stdout: "pipe", stderr: "pipe", env: { ...process.env, ...NO_HOOK_ENV } });
  const [stdout, stderr] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
  return { code: await p.exited, stdout, stderr };
}

/** The smallest Eval budget that holds the cap: `eval --cap` only lowers the cap of its budget, and a person can give the loop more than the local one. */
function budgetFor(capUsd: number): Budget {
  const { budgetUsd } = loadConfig();
  return (["local", "ci", "nightly"] as const).find((b) => budgetUsd[b] >= capUsd) ?? "release";
}

const cli = (worktree: string) => ["bun", "--cwd=/", join(worktree, "harness", "src", "cli.ts")];

/** The JSON report of a Harness command. The CLI prints a failed one on stderr. With no report there is no result, so it throws. */
function reportOf<T>(r: { stdout: string; stderr: string }, command: string): T {
  for (const line of [r.stdout, r.stderr].flatMap((s) => s.split("\n")).filter((l) => l.startsWith("{"))) {
    try {
      return JSON.parse(line) as T;
    } catch {
      // Not the report: another line that starts with a brace.
    }
  }
  throw new Error(`harness ${command} gave no report: ${(r.stderr.trim() || r.stdout.trim()).slice(-300)}`);
}

/** The tool calls that Claude Code refused, each as its tool and, inside the worktree, the file's path from its root. */
function refusals(denials: unknown, worktree: string): string[] {
  if (!Array.isArray(denials)) return [];
  const root = realpathSync(worktree);
  return (denials as { tool_name?: unknown; tool_input?: { file_path?: unknown } }[]).map((d) => {
    const tool = typeof d.tool_name === "string" ? d.tool_name : "a tool";
    const file = d.tool_input?.file_path;
    if (typeof file !== "string") return tool;
    const path = [worktree, root].map((r) => relative(r, file)).find((p) => p && !isAbsolute(p) && !p.startsWith(".."));
    return `${tool} ${path?.replace(/\\/g, "/") ?? "outside the worktree"}`;
  });
}

/**
 * The real commands: `claude -p`, `gh`, and the worktree's own Harness. The plugin that `claude -p` loads must lie
 * outside the worktree: Claude Code refuses each edit inside a folder that it loaded a plugin from.
 */
export function defaultRunners(claude: string[] = ["claude"], pluginRoot = PLUGIN_ROOT): Runners {
  return {
    async claude(prompt, worktree, maxCostUsd) {
      const r = await run(
        [...claude, "-p", "--output-format", "json", "--max-budget-usd", maxCostUsd.toFixed(4), "--plugin-dir", pluginRoot,
          "--permission-mode", "acceptEdits", "--allowedTools", "Read", "Glob", "Grep", "Edit", "Write", "Skill", "Bash(bun run harness:*)", "--no-session-persistence"],
        worktree,
        prompt,
      );
      // A run that ended before it said what it cost can have spent all that it was allowed to.
      const unknown = { costUsd: maxCostUsd, unknownUsd: maxCostUsd };
      try {
        const j = JSON.parse(r.stdout) as { total_cost_usd?: number; is_error?: boolean; subtype?: string; result?: string; permission_denials?: unknown };
        return {
          ok: r.code === 0 && !j.is_error, ...(j.total_cost_usd === undefined ? unknown : { costUsd: j.total_cost_usd }), error: j.is_error ? (j.result?.slice(0, 300) ?? j.subtype) : undefined,
          capped: j.subtype === "error_max_budget_usd", refused: refusals(j.permission_denials, worktree), output: r.stdout,
        };
      } catch {
        return { ok: false, ...unknown, error: r.stderr.slice(-300) || "no JSON from claude", output: r.stdout + r.stderr };
      }
    },
    async gh(args, cwd) {
      const r = await run(["gh", ...args], cwd);
      return { ok: r.code === 0, stdout: r.stdout, stderr: r.stderr };
    },
    async lint(worktree, skills) {
      const { errors, warnings } = reportOf<{ errors: number; warnings: number }>(await run([...cli(worktree), "lint", ...skills, "--json"], worktree), "lint");
      return { errors, warnings };
    },
    async eval(worktree, skill, capUsd, kind) {
      const j = reportOf<{
        spentUsd: number; unknownUsd?: number; partial: boolean; capped?: boolean; invocations: { status: string }[];
        skills: { skill: string; verdict: string; mean: number; cases: { passed: boolean; errors?: number; error?: string }[] }[];
      }>(await run([...cli(worktree), "eval", skill, "--paid", "--json", "--budget", budgetFor(capUsd), "--cap", capUsd.toFixed(4), ...(kind ? ["--kind", kind] : [])], worktree), "eval");
      const s = j.skills.find((x) => x.skill === skill);
      if (!s || s.cases.length === 0) return { verdict: "not run", passed: false, spentUsd: j.spentUsd, unknownUsd: j.unknownUsd, capped: j.capped === true };
      const partial = j.partial || j.invocations.some((i) => i.status === "failed") || s.cases.some((c) => c.errors && !TURN_LIMIT.test(c.error ?? ""));
      return { verdict: partial ? "partial" : s.verdict, passed: s.cases.every((c) => c.passed), mean: s.mean, spentUsd: j.spentUsd, unknownUsd: j.unknownUsd, capped: j.capped === true };
    },
    async collisions(worktree) {
      return reportOf<{ pairs: { flagged: boolean }[] }>(await run([...cli(worktree), "collisions", "--json"], worktree), "collisions").pairs.filter((p) => p.flagged).length;
    },
    async triggerScore(worktree, skill, capUsd) {
      const j = reportOf<MeasureReport>(await run([...cli(worktree), "improve", "measure", skill, "--paid", "--json", "--cap", capUsd.toFixed(4)], worktree), "improve measure");
      return { spentUsd: j.spentUsd, unknownUsd: j.unknownUsd, score: j.results[0]?.score, reason: j.results[0]?.reason, capped: j.results[0]?.capped === true };
    },
  };
}
