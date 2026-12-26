import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "../src/core/paths";

type Step = { name?: string; uses?: string; run?: string; with?: Record<string, unknown>; env?: Record<string, string> };
const text = readFileSync(join(REPO_ROOT, ".github/workflows/paid-evals.yml"), "utf8");
const workflow = Bun.YAML.parse(text) as { env?: Record<string, string>; jobs: { evals: { "runs-on": string; env?: Record<string, string>; steps: Step[] } } };
const job = workflow.jobs.evals;

test("only the key check and the Eval step can read the API key", () => {
  const readers = job.steps.filter((s) => JSON.stringify(s).includes("secrets.")).map((s) => s.name);
  expect(readers).toEqual(["Check for the API key", "Run Evals within the CI cap"]);
  expect(text.match(/secrets\./g)).toHaveLength(readers.length);
});

test("the Eval step pays, because a run without --paid only shows the plan", () => {
  expect(job.steps.find((s) => s.name === "Run Evals within the CI cap")?.run).toMatch(/harness eval .*--paid\b/);
});

test("the tools of a paid run are pinned", () => {
  expect(job["runs-on"]).not.toContain("latest");
  for (const s of job.steps.filter((s) => s.uses)) expect(s.uses).toMatch(/@[0-9a-f]{40}$/);
  expect(job.steps.find((s) => s.uses?.startsWith("oven-sh/setup-bun@"))?.with?.["bun-version"]).toMatch(/^\d+\.\d+\.\d+$/);
  const packages = job.steps.flatMap((s) => (s.run ?? "").match(/(?<= )@anthropic-ai\/\S+/g) ?? []);
  expect(packages).toHaveLength(2);
  for (const p of packages) expect(p).toMatch(/^@anthropic-ai\/[a-z-]+@\d+\.\d+\.\d+$/);
});
