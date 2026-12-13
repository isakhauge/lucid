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

const dir = join(root, opt("--eval-dir"));
const names = readdirSync(dir).filter((n) => {
  const p = join(dir, n, "prompt.md");
  return existsSync(p) && readFileSync(p, "utf8").includes(`"${tag}"`);
});
// The ceiling is checked before each run starts, so a run already started may pass it.
const partial = cost > cap;
const cases = names.map((name) => ({
  name,
  arms: { with: Array.from({ length: partial ? 1 : runs }, () => ({ score, passed: score >= 1, ...(error ? { error } : {}) })) },
  aggregates: { score },
}));
writeFileSync(out, JSON.stringify({ schemaVersion: 1, costUsd: cost, partial, cases }));
process.exit(partial ? 2 : 0);
