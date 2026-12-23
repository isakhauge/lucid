// Stands in for `claude plugin eval` in tests: reads the staged cases and writes a result document.
// FAKE_TRACE=none leaves `tracePath` out of every run; FAKE_TRACE=gone points it at a file that does not exist.
// FAKE_PARTIAL=1 marks the result partial (as a cap hit after whole cases) and still gives every run.
// Like the tool, it writes `aggregate-result.json` into `--output-dir`, and deletes each run's temp folder before it exits unless `--keep-temp` is given.
// FAKE_MODEL: the concrete model that each trace names in its `init` line, as the real tool does.
// FAKE_COST: cost per invocation (default 0.5). FAKE_SCORE: every run's score (default 1). FAKE_ERROR: every run's error.
// FAKE_DROP: comma-separated case names that the tool cannot load: it names them on stderr, leaves them out of the result and exits with 1.
// FAKE_GIT_LOG: a file that gets, for each invocation, the staged plugin and the path of the `git` it finds.
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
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

if (process.env.FAKE_GIT_LOG) appendFileSync(process.env.FAKE_GIT_LOG, `${root}\t${Bun.which("git")}\n`);

const dir = join(root, opt("--eval-dir"));
// Sorted, as the tool reports them: the order of a folder listing differs between systems.
const names = readdirSync(dir).sort().filter((n) => {
  const p = join(dir, n, "prompt.md");
  return existsSync(p) && readFileSync(p, "utf8").includes(`"${tag}"`) && (!only || only.match(n));
});
const dropped = names.filter((n) => (process.env.FAKE_DROP ?? "").split(",").includes(n));
if (dropped.length > 0) {
  console.error("Note: made-up note");
  for (const n of dropped) console.error(`✗ ${join(dir, n, "case.yaml")}: invalid case.yaml:   graders.0.flags: Expected string, received null`);
  console.error(`Couldn't load ${dropped.length} case files\nReport: /made/up/report.html`);
}
// The ceiling is checked before each run starts, so a run already started may pass it.
const partial = cost > cap;
const flagged = partial || process.env.FAKE_PARTIAL === "1";
// Like the real tool, each run writes its trace to `out/trace.jsonl` in its own read-only temp folder `e-*`, which holds
// a `sealed` folder no one may read, and reports `tracePath`.
const temps: string[] = [];
const tracePath = (name: string, i: number) => {
  if (process.env.FAKE_TRACE === "none") return {};
  const temp = mkdtempSync(join(tmpdir(), "e-"));
  const path = join(temp, "out", "trace.jsonl");
  if (process.env.FAKE_TRACE !== "gone") {
    mkdirSync(join(temp, "out"));
    const init = process.env.FAKE_MODEL ? `${JSON.stringify({ type: "system", subtype: "init", model: process.env.FAKE_MODEL })}\n` : "";
    writeFileSync(path, `${init}${JSON.stringify({ type: "user", case: name, call: i })}\n`);
    mkdirSync(join(temp, "sealed"));
    chmodSync(join(temp, "sealed"), 0o000);
    chmodSync(temp, 0o500);
    temps.push(temp);
  } else rmSync(temp, { recursive: true });
  return { tracePath: path };
};
const cases = names.filter((n) => !dropped.includes(n)).map((name) => {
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
    arms: { with: Array.from({ length: n }, (_, i) => ({ score: scoreOf(i), passed: scoreOf(i) >= 1, graders, ...tracePath(name, done + i), ...(error ? { error } : {}) })) },
    aggregates: { score: runScore },
  };
});
writeFileSync(out, JSON.stringify({ schemaVersion: 1, costUsd: cost, partial: flagged, cases }));
const outputDir = args.includes("--output-dir") ? opt("--output-dir") : undefined;
if (outputDir) {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "aggregate-result.json"), JSON.stringify({ cases: names, runs }));
}
if (!args.includes("--keep-temp")) {
  for (const temp of temps) {
    chmodSync(temp, 0o700);
    chmodSync(join(temp, "sealed"), 0o700);
    rmSync(temp, { recursive: true });
  }
}
process.exit(flagged ? 2 : dropped.length > 0 ? 1 : 0);
