import { realpathSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { NO_HOOK_ENV } from "../core/home";
import { PLUGIN_ROOT } from "../core/paths";
import type { Runners } from "./loop";

async function run(cmd: string[], cwd: string, stdin?: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const p = Bun.spawn(cmd, { cwd, stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin), stdout: "pipe", stderr: "pipe", env: { ...process.env, ...NO_HOOK_ENV } });
  const [stdout, stderr] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
  return { code: await p.exited, stdout, stderr };
}

const cli = (worktree: string) => ["bun", join(worktree, "harness", "src", "cli.ts")];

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
      try {
        const j = JSON.parse(r.stdout) as { total_cost_usd?: number; is_error?: boolean; result?: string; permission_denials?: unknown };
        return {
          ok: r.code === 0 && !j.is_error, costUsd: j.total_cost_usd ?? 0, error: j.is_error ? j.result?.slice(0, 300) : undefined,
          refused: refusals(j.permission_denials, worktree), output: r.stdout,
        };
      } catch {
        return { ok: false, costUsd: 0, error: r.stderr.slice(-300) || "no JSON from claude", output: r.stdout + r.stderr };
      }
    },
    async gh(args, cwd) {
      const r = await run(["gh", ...args], cwd);
      return { ok: r.code === 0, stdout: r.stdout, stderr: r.stderr };
    },
    async lint(worktree, skills) {
      const r = await run([...cli(worktree), "lint", ...skills, "--json"], worktree);
      try {
        const j = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))) as { errors: number; warnings: number };
        return { errors: j.errors, warnings: j.warnings };
      } catch {
        return { errors: 1, warnings: 0 };
      }
    },
    async eval(worktree, skill, capUsd, kind) {
      const r = await run([...cli(worktree), "eval", skill, "--json", "--cap", capUsd.toFixed(4), ...(kind ? ["--kind", kind] : [])], worktree);
      try {
        const j = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))) as {
          spentUsd: number; partial: boolean; invocations: { status: string }[]; skills: { skill: string; verdict: string; mean: number; cases: { passed: boolean }[] }[];
        };
        const s = j.skills.find((x) => x.skill === skill);
        if (!s || s.cases.length === 0) return { verdict: "not run", passed: false, spentUsd: j.spentUsd };
        const partial = j.partial || j.invocations.some((i) => i.status === "failed");
        return { verdict: partial ? "partial" : s.verdict, passed: s.cases.every((c) => c.passed), mean: s.mean, spentUsd: j.spentUsd };
      } catch {
        return { verdict: "not run", passed: false, spentUsd: 0 };
      }
    },
    async collisions(worktree) {
      const r = await run([...cli(worktree), "collisions", "--json"], worktree);
      try {
        return (JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))) as { pairs: { flagged: boolean }[] }).pairs.filter((p) => p.flagged).length;
      } catch {
        return Number.POSITIVE_INFINITY;
      }
    },
  };
}
