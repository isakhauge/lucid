import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../src/core/config";
import { NO_HOOK_ENV } from "../src/core/home";
import { STAGED_DIR, stageTriggers } from "../src/eval/stage";
import { currentScore, formatMeasure, formatPlan, type MeasureOptions, measureTriggers, planTriggers, saveScore, triggerHash } from "../src/improve/trigger-score";
import { openStore } from "../src/store/db";
import { purge } from "../src/store/import";

const FAKE = ["bun", join(import.meta.dir, "fixtures", "fake-claude.ts")];
const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const tmp = mkdtempSync(join(tmpdir(), "harness-trigger-score-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
afterEach(() => {
  for (const k of Object.keys(process.env)) if (k.startsWith("FAKE_")) delete process.env[k];
});

const SKILL_GRADER = "---\ntype: tool_used\ntool: Skill\ninput_match: 'p:a-door-job'\nmin: 1\n---\n";
/** A plugin with two Front Doors. `a-door` has two plain cases that look for a skill, and cases of each kind that the test leaves out. */
function plugin(): string {
  const root = mkdtempSync(join(tmp, "plugin-"));
  const write = (path: string, text: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write(".claude-plugin/plugin.json", '{"name":"p"}');
  for (const s of ["a-door", "b-door"]) {
    write(`skills/${s}/SKILL.md`, `---\nname: ${s}\n---\nBody.\n`);
    write(`skills/${s}/evals/trigger/plain/prompt.md`, "---\nmax_turns: 10\nallowed_tools: [Read, Skill]\n---\ncommit my changes\n");
    write(`skills/${s}/evals/trigger/plain/graders/reaches.md`, SKILL_GRADER);
  }
  write("skills/a-door-job/SKILL.md", "---\nname: a-door-job\nuser-invocable: false\n---\nBody.\n");
  write("skills/a-door-job/evals/trigger/direct-request/prompt.md", "do the job\n");
  write("skills/a-door-job/evals/trigger/direct-request/graders/reaches.md", SKILL_GRADER);
  write("skills/a-door/evals/trigger/near-miss-theory/prompt.md", "---\nmax_turns: 2\n---\nwhat is a commit?\n");
  write("skills/a-door/evals/trigger/near-miss-theory/graders/no-delegation.md", SKILL_GRADER.replace("min: 1", "min: 0\nmax: 0"));
  write("skills/a-door/evals/trigger/near-miss-theory/graders/no-writes.md", "---\ntype: tool_used\ntool: Write\nmin: 0\nmax: 0\n---\n");
  write("skills/a-door/evals/trigger/typed/prompt.md", "---\nmax_turns: 10\n---\n/p:a-door commit my changes\n");
  write("skills/a-door/evals/trigger/typed/graders/reaches.md", SKILL_GRADER);
  write("skills/a-door/evals/trigger/no-skill-check/prompt.md", "say hello\n");
  write("skills/a-door/evals/trigger/no-skill-check/graders/g.md", "---\ntype: regex\npattern: x\n---\n");
  write("skills/a-door/evals/quality/good/prompt.md", "commit my changes\n");
  write("skills/a-door/evals/quality/good/graders/reaches.md", SKILL_GRADER);
  return root;
}

const config = () => ({ ...loadConfig(), targetModels: ["sonnet"] });
let n = 0;
const measure = (root: string, over: Partial<MeasureOptions> = {}) =>
  measureTriggers({ pluginRoot: root, skills: ["a-door"], config: config(), capUsd: 5, outDir: join(tmp, `out-${n++}`), claude: FAKE, ...over });

describe("staging the trigger test", () => {
  test("keeps plain requests and their Skill graders, and cuts each run short", () => {
    const s = stageTriggers(plugin(), ["a-door", "a-door-job"], 3);
    try {
      expect(s.cases.map((c) => c.name)).toEqual(["a-door--trigger--near-miss-theory", "a-door--trigger--plain"]);
      const dir = join(s.root, STAGED_DIR);
      expect(readdirSync(dir).sort()).toEqual(s.cases.map((c) => c.name));
      expect(readFileSync(join(dir, "a-door--trigger--plain", "prompt.md"), "utf8")).toMatch(/^max_turns: 3$/m);
      // A case that is already shorter stays so.
      expect(readFileSync(join(dir, "a-door--trigger--near-miss-theory", "prompt.md"), "utf8")).toMatch(/^max_turns: 2$/m);
      expect(readdirSync(join(dir, "a-door--trigger--near-miss-theory", "graders"))).toEqual(["no-delegation.md"]);
    } finally {
      rmSync(s.root, { recursive: true, force: true });
    }
  });

  test("a request with no max_turns gets the limit too", () => {
    const root = plugin();
    writeFileSync(join(root, "skills/b-door/evals/trigger/plain/prompt.md"), "commit my changes\n");
    const s = stageTriggers(root, ["b-door"], 3);
    expect(readFileSync(join(s.root, STAGED_DIR, "b-door--trigger--plain", "prompt.md"), "utf8")).toMatch(/^max_turns: 3$/m);
    rmSync(s.root, { recursive: true, force: true });
  });
});

describe("the trigger test", () => {
  test("shows the runs, the cap and the worst case, for free", () => {
    const plan = planTriggers({ pluginRoot: plugin(), skills: ["a-door", "b-door"], config: config(), capUsd: 2 });
    expect(plan).toMatchObject({ agentRuns: 9, capUsd: 2, skills: [{ skill: "a-door", cases: 2, agentRuns: 6 }, { skill: "b-door", cases: 1, agentRuns: 3 }] });
    const text = formatPlan(plan);
    expect(text).toContain("a-door: 2 case(s) x 3 run(s) on 1 model(s) = 6 agent run(s)");
    expect(text).toContain("9 agent run(s) in all. The cap is $2.00, checked before each run, so the most it can cost is $2.00 plus the run that is under way.");
  });

  test("a complete run gives a score with the model that ran, and a fixed number of runs", () => {
    process.env.FAKE_MODEL = "claude-sonnet-5-6";
    // A mixed case steps up to 5 runs in a normal Eval; here the number is what was shown before.
    process.env.FAKE_SCORES = JSON.stringify({ "a-door--trigger--plain": [1, 0, 0, 1, 1] });
    const root = plugin();
    const r = measure(root);
    expect(r.results).toEqual([{ skill: "a-door", score: { skill: "a-door", textHash: triggerHash(join(root, "skills"), "a-door"), mean: expect.closeTo(2 / 3, 5), cases: 2, runs: 6, models: ["claude-sonnet-5-6"], costUsd: 0.5, measuredAt: expect.any(Number) } }]);
    expect(formatMeasure(r)).toContain("a-door: trigger score 0.67 over 2 case(s), 6 run(s)");
  });

  test("a run that reached its turn limit counts, and any other error does not", () => {
    Object.assign(process.env, { FAKE_MODEL: "m-1", FAKE_ERROR: "exit 1: Reached maximum number of turns (3)" });
    expect(measure(plugin()).results[0]!.score?.mean).toBe(1);
    process.env.FAKE_ERROR = "exit 1: Not logged in";
    expect(measure(plugin()).results).toEqual([{ skill: "a-door", reason: expect.stringContaining("Not logged in") }]);
  });

  test("a partial run gives no score", () => {
    process.env.FAKE_MODEL = "m-1";
    process.env.FAKE_PARTIAL = "1";
    expect(measure(plugin()).results[0]).toEqual({ skill: "a-door", reason: expect.stringContaining("not complete"), capped: true });
    delete process.env.FAKE_PARTIAL;
    process.env.FAKE_DROP = "a-door--trigger--plain";
    expect(measure(plugin()).results[0]!.score).toBeUndefined();
    delete process.env.FAKE_DROP;
    delete process.env.FAKE_MODEL;
    expect(measure(plugin()).results[0]!.reason).toContain("no trace names the model");
  });

  test("the cap holds over all skills together", () => {
    Object.assign(process.env, { FAKE_MODEL: "m-1", FAKE_COST: "0.6" });
    const r = measure(plugin(), { skills: ["a-door", "b-door"], capUsd: 0.6 });
    expect(r.spentUsd).toBeCloseTo(0.6, 5);
    expect(r.results.map((x) => Boolean(x.score))).toEqual([true, false]);
    expect(r.results[1]!.reason).toContain("the cap was spent");
  });

  test("a run that gives no result takes what was left of the cap, and the next skill does not start", () => {
    const r = measure(plugin(), { skills: ["a-door", "b-door"], capUsd: 2, claude: ["bun", "-e", "process.exit(137)"] });
    expect(r).toMatchObject({ spentUsd: 2, unknownUsd: 2 });
    expect(r.results.map((x) => Boolean(x.score))).toEqual([false, false]);
    expect(r.results[1]!.capped).toBeUndefined();
    expect(formatMeasure(r)).toContain("cost unknown, up to $2.00");
  });

  test("its report cannot pass for an Eval of the skill", () => {
    process.env.FAKE_MODEL = "m-1";
    const root = plugin();
    writeFileSync(join(root, "skills/a-door/evals/baseline.json"), JSON.stringify({ judged: { mean: 1, ci95: [1, 1], mde: 0.1, n: 9, kinds: { trigger: { mean: 1, ci95: [1, 1], mde: 0.1, n: 9 } }, models: ["m-1"], recordedAt: "x" } }));
    process.env.FAKE_SCORE = "0";
    const outDir = join(tmp, "out-marked");
    measure(root, { outDir });
    const file = join(outDir, "a-door", "report.json");
    // No Verdict, though the skill has a Baseline that a score of 0 would fall below.
    expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({ triggersOnly: true, narrowed: true, kinds: ["trigger"], skills: [{ verdict: "no baseline" }] });
    expect(JSON.parse(readFileSync(file, "utf8")).skills[0]).not.toHaveProperty("judged");
    const release = Bun.spawnSync(["bun", CLI, "release", "--dry-run", "--report", file]);
    expect(release.exitCode).toBe(1);
    expect(release.stderr.toString()).toContain("is a test of only the triggers");
  }, 20_000);
});

describe("a trigger score", () => {
  const score = (over: object = {}) => ({ skill: "a-door", textHash: "h", mean: 0.5, cases: 2, runs: 6, models: ["m-1"], costUsd: 0.4, measuredAt: 1000, ...over });

  test("counts only for the text and the cases that it measured", () => {
    const root = plugin();
    const dir = join(root, "skills");
    const db = openStore(":memory:");
    saveScore(db, score({ textHash: triggerHash(dir, "a-door") }));
    saveScore(db, score({ textHash: triggerHash(dir, "a-door"), mean: 0.7, measuredAt: 2000 }));
    expect(currentScore(db, dir, "a-door")).toMatchObject({ mean: 0.7, models: ["m-1"] });
    expect(currentScore(db, dir, "b-door")).toBeUndefined();
    const md = join(dir, "a-door", "SKILL.md");
    const before = readFileSync(md, "utf8");
    writeFileSync(md, before.replace(/\n/g, "\r\n"));
    expect(currentScore(db, dir, "a-door")).toBeDefined();
    writeFileSync(md, `${before}More.\n`);
    expect(currentScore(db, dir, "a-door")).toBeUndefined();
    writeFileSync(md, before);
    writeFileSync(join(dir, "a-door", "evals/trigger/plain/prompt.md"), "commit it all\n");
    expect(currentScore(db, dir, "a-door")).toBeUndefined();
    db.close();
  });

  test("goes with a purge", () => {
    const db = openStore(":memory:");
    saveScore(db, score());
    expect(purge(db, new Date(5000)).trigger_scores).toBe(1);
    db.close();
  });
});

describe("harness improve measure", () => {
  /**
   * Each start copies the whole plugin, about 2,800 files, to a temporary folder and deletes it again. That is nearly all of its time:
   * 1 second on a Mac. On GitHub's Windows machines, the test with two starts took 8 to 15 seconds in 23 runs, and in one it ran into the
   * old limit of 20. The tests with one start took up to 13.
   */
  const COPIES = 60_000;
  const run = (args: string[], home = mkdtempSync(join(tmp, "home-")), env: Record<string, string> = {}) => {
    const r = Bun.spawnSync(["bun", CLI, "improve", "measure", ...args], {
      env: { ...process.env, LUCID_HARNESS_NO_HOOK: "", SKILLS_HARNESS_NO_HOOK: "", HARNESS_CLAUDE: JSON.stringify(FAKE), LUCID_HARNESS_HOME: home, FAKE_MODEL: "m-1", ...env },
    });
    const saved = () => {
      const db = openStore(join(home, "store.sqlite"));
      const rows = db.query("SELECT skill, cases, runs FROM trigger_scores").all();
      db.close();
      return rows;
    };
    const file = /Results: (.+)$/m.exec(r.stdout.toString() + r.stderr.toString())?.[1];
    if (file) rmSync(file, { recursive: true, force: true });
    return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString(), saved, home };
  };

  test("without --paid it shows the plan and starts nothing", () => {
    // `false` would fail if it were started.
    const r = run(["ask"], undefined, { HARNESS_CLAUDE: '["false"]' });
    expect(r.code).toBe(0);
    expect(r.out).toContain("agent run(s) in all");
    expect(r.out).toContain(`Nothing was started. To pay for it: bun run harness improve measure ask --cap ${loadConfig().budgetUsd.triggerTest} --paid`);
    expect(r.saved()).toEqual([]);
    expect(run(["--front-doors"]).out).toContain("workspace: ");
  }, COPIES);

  test("with --paid it shows the plan first, and keeps the score", () => {
    const r = run(["ask", "--paid"]);
    expect(r.code).toBe(0);
    expect(r.err).toContain("agent run(s) in all");
    expect(r.out).toContain("ask: trigger score 1.00");
    expect(r.saved()).toMatchObject([{ skill: "ask" }]);
  }, COPIES);

  test("inside the Improvement Loop the score of an unmerged fix is not kept", () => {
    expect(run(["ask", "--paid"], undefined, NO_HOOK_ENV).saved()).toEqual([]);
  }, COPIES);

  test("refuses what it cannot measure", () => {
    expect(run([]).err).toContain("needs a Front Door");
    expect(run(["git-commit-changes"]).err).toContain("not a Front Door");
    expect(run(["nope"]).err).toContain("not a Front Door");
    expect(run(["ask", "--cap", "0"]).err).toContain("--cap needs a dollar amount above 0");
    expect(run(["ask", "--now"]).err).toContain("Unknown argument: --now");
  }, 20_000);
});
