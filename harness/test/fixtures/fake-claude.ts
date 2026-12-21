// Stands in for `claude plugin eval` in tests: reads the staged cases and writes a result document.
// FAKE_COST: cost per invocation (default 0.5). FAKE_SCORE: every run's score (default 1). FAKE_ERROR: every run's error.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const opt = (name: string) => args[args.indexOf(name) + 1]!;
const root = args[2]!;
const tag = opt("--tag");
const runs = Number(opt("--runs"));
const cap = Number(opt("--max-cost-usd"));
const out = opt("--json");
const cost = Number(process.env.FAKE_COST ?? "0.5");
const score = Number(process.env.FAKE_SCORE ?? "1");
const error = process.env.FAKE_ERROR;
// FAKE_FAIL_GRADERS: comma-separated grader names that fail in every run; the run's score is then the share of graders that pass.
const failing = (process.env.FAKE_FAIL_GRADERS ?? "").split(",").filter(Boolean);

// FAKE_SCORES: JSON map of case name to the scores of its runs in order, across the calls on one staged copy (a step-up call goes on where the first stopped).
const scripted = JSON.parse(process.env.FAKE_SCORES ?? "{}") as Record<string, number[]>;
const only = args.includes("--case") ? new Bun.Glob(opt("--case")) : undefined;

const dir = join(root, opt("--eval-dir"));
const names = readdirSync(dir).filter((n) => {
  const p = join(dir, n, "prompt.md");
  return existsSync(p) && readFileSync(p, "utf8").includes(`"${tag}"`) && (!only || only.match(n));
});
// The ceiling is checked before each run starts, so a run already started may pass it.
const partial = cost > cap;
const cases = names.map((name) => {
  const gdir = join(dir, name, "graders");
  const stems = existsSync(gdir) ? readdirSync(gdir).map((f) => f.replace(/\.md$/, "")) : [];
  const graders = stems.map((g) => ({ name: g, passed: failing.length ? !failing.includes(g) : score >= 1, weight: 1, scored: true, withOnly: false }));
  const runScore = failing.length && graders.length ? graders.filter((g) => g.passed).length / graders.length : score;
  const counter = join(root, `.fake-count-${name}`);
  const done = existsSync(counter) ? Number(readFileSync(counter, "utf8")) : 0;
  const n = partial ? 1 : runs;
  writeFileSync(counter, String(done + n));
  const scoreOf = (i: number) => scripted[name]?.[done + i] ?? runScore;
  return {
    name,
    arms: { with: Array.from({ length: n }, (_, i) => ({ score: scoreOf(i), passed: scoreOf(i) >= 1, graders, transcript: [{ role: "user", text: name }, { role: "assistant", text: "x" }], ...(error ? { error } : {}) })) },
    aggregates: { score: runScore },
  };
});
writeFileSync(out, JSON.stringify({ schemaVersion: 1, costUsd: cost, partial, cases }));
process.exit(partial ? 2 : 0);
