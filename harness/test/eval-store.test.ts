import { Database } from "bun:sqlite";
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { NO_HOOK_ENV } from "../src/core/home";
import type { EvalReport } from "../src/eval/run";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const FAKE = JSON.stringify(["bun", join(import.meta.dir, "fixtures", "fake-claude.ts")]);
const tmp = mkdtempSync(join(tmpdir(), "harness-eval-store-test-"));
const outDirs: string[] = [];
afterAll(() => {
  for (const d of [tmp, ...outDirs]) rmSync(d, { recursive: true, force: true });
});

/** `harness eval` of one case, with a stand-in for Claude and its own Store. */
function evalRun(home: string, args: string[] = [], env: Record<string, string> = {}) {
  const r = Bun.spawnSync(["bun", CLI, "eval", "ask", "--kind", "trigger", "--paid", ...args], {
    env: { ...process.env, LUCID_HARNESS_NO_HOOK: "", SKILLS_HARNESS_NO_HOOK: "", HARNESS_CLAUDE: FAKE, LUCID_HARNESS_HOME: home, ...env },
  });
  const out = { code: r.exitCode, stdout: r.stdout.toString(), stderr: r.stderr.toString() };
  if (args.includes("--json") && out.stdout) outDirs.push(dirname((JSON.parse(out.stdout) as EvalReport).reportFile));
  return out;
}
const home = () => mkdtempSync(join(tmp, "home-"));
const runs = (dir: string) => {
  const db = new Database(join(dir, "store.sqlite"), { readonly: true });
  const n = (db.query("SELECT COUNT(*) AS n FROM eval_runs").get() as { n: number }).n;
  db.close();
  return n;
};

describe("harness eval and the Store", () => {
  test("a finished run is in the Store, and importing its report again adds nothing", () => {
    const dir = home();
    const r = evalRun(dir, ["--json"]);
    const report = JSON.parse(r.stdout) as EvalReport & { store: string };
    expect(report.store).toBe("imported");
    expect(runs(dir)).toBe(1);
    const again = Bun.spawnSync(["bun", CLI, "store", "import", report.reportFile], { env: { ...process.env, LUCID_HARNESS_HOME: dir } });
    expect(again.stdout.toString()).toContain("0 imported, 1 unchanged");
    expect(runs(dir)).toBe(1);
  }, 30_000);

  /** A home whose Store cannot be written. */
  const noStore = () => {
    const dir = home();
    mkdirSync(join(dir, "store.sqlite"));
    writeFileSync(join(dir, "store.sqlite", "x"), "");
    return dir;
  };

  test("a Store that cannot be written does not hide or fail the result", () => {
    const json = evalRun(noStore(), ["--json"]);
    expect(json.code).toBe(0);
    const report = JSON.parse(json.stdout) as EvalReport & { store: string };
    expect(report.skills[0]!.cases.length).toBeGreaterThan(0);
    expect(report.store).toStartWith("not imported: ");
  }, 30_000);

  test("without --json, it shows the command to import it", () => {
    const text = evalRun(noStore());
    expect(text.code).toBe(0);
    expect(text.stdout).toContain("ask: ");
    expect(text.stdout).toMatch(/The result is not in the Store: .+\nImport it with `bun run harness store import ".+report\.json"`/);
    const file = /store import "(.+)"`/.exec(text.stdout)![1]!;
    outDirs.push(dirname(file));
  }, 30_000);

  test("a run inside the Improvement Loop stays out: it measures a fix that nobody merged", () => {
    const dir = home();
    const r = evalRun(dir, ["--json"], NO_HOOK_ENV);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout)).not.toHaveProperty("store");
    expect(existsSync(join(dir, "store.sqlite"))).toBe(false);
  }, 30_000);

  test("a run of chosen runs is marked, so that it gives no Verdict to the Store", () => {
    const report = JSON.parse(evalRun(home(), ["--json", "--runs", "1"]).stdout) as EvalReport;
    expect(report.narrowed).toBe(true);
    expect(report.skills[0]!.cases[0]!.runs).toBe(1);
  }, 30_000);
});
