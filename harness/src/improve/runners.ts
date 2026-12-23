import { join } from "node:path";
import { NO_HOOK_ENV } from "../core/home";
import type { Runners } from "./loop";

async function run(cmd: string[], cwd: string, stdin?: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const p = Bun.spawn(cmd, { cwd, stdin: stdin === undefined ? "ignore" : new TextEncoder().encode(stdin), stdout: "pipe", stderr: "pipe", env: { ...process.env, ...NO_HOOK_ENV } });
  const [stdout, stderr] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]);
  return { code: await p.exited, stdout, stderr };
}

const cli = (worktree: string) => ["bun", join(worktree, "harness", "src", "cli.ts")];

/** The real commands: `claude -p` with the worktree's plugin, `gh`, and the worktree's own Harness. */
export function defaultRunners(claude: string[] = ["claude"]): Runners {
  return {
    async claude(prompt, worktree, maxCostUsd) {
      const r = await run(
        [...claude, "-p", "--output-format", "json", "--max-budget-usd", maxCostUsd.toFixed(4), "--plugin-dir", join(worktree, "plugins", "lucid"),
          "--permission-mode", "acceptEdits", "--allowedTools", "Read", "Glob", "Grep", "Edit", "Write", "Skill", "Bash(bun run harness:*)", "--no-session-persistence"],
        worktree,
        prompt,
      );
      try {
        const j = JSON.parse(r.stdout) as { total_cost_usd?: number; is_error?: boolean; result?: string };
        return { ok: r.code === 0 && !j.is_error, costUsd: j.total_cost_usd ?? 0, error: j.is_error ? j.result?.slice(0, 300) : undefined };
      } catch {
        return { ok: false, costUsd: 0, error: r.stderr.slice(-300) || "no JSON from claude" };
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
