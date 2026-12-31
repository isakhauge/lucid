import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { loadConfig, validateConfig } from "../src/core/config";
import { COMMANDS } from "../src/commands";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../src/core/paths";
import { changedSkills } from "../src/eval/changed";
import { type EvalOptions, estimateEvals, formatEstimate, formatEvalReport, formatSummary, runEvals } from "../src/eval/run";
import { tagsOf } from "../src/eval/stage";
import { loadCorpus } from "../src/lint/corpus";

const FAKE = ["bun", join(import.meta.dir, "fixtures", "fake-claude.ts")];
const tmp = mkdtempSync(join(tmpdir(), "harness-changed-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

/** A plugin whose skills each have the trigger cases `plain` and `other`, and the quality case `works`. */
function plugin(skills: string[]): string {
  const root = mkdtempSync(join(tmp, "plugin-"));
  write(join(root, ".claude-plugin/plugin.json"), '{"name":"p"}');
  for (const s of skills) {
    write(join(root, `skills/${s}/SKILL.md`), `---\nname: ${s}\n---\nBody.\n`);
    for (const c of ["trigger/plain", "trigger/other", "quality/works"]) {
      write(join(root, `skills/${s}/evals/${c}/prompt.md`), "---\ntags: []\n---\ngo\n");
      write(join(root, `skills/${s}/evals/${c}/graders/g.md`), "---\ntype: regex\npattern: x\n---\n");
    }
  }
  return root;
}

const SKILLS = ["a", "b", "c", "d"];
const SMOKE = ["a/plain", "b/plain", "c/plain"];
/** Skill `b` changed; every call of the fake costs $0.5. */
const options = (ci: number, extra: Partial<EvalOptions> = {}): EvalOptions => ({
  pluginRoot: plugin(SKILLS), skills: ["b"], scope: SKILLS, smoke: SMOKE, qualityShare: 0.4, budget: "ci",
  config: { ...loadConfig(), targetModels: ["m1"], budgetUsd: { ...loadConfig().budgetUsd, ci } },
  outDir: mkdtempSync(join(tmp, "out-")), claude: FAKE, ...extra,
});
const statuses = (r: ReturnType<typeof runEvals>) => r.invocations.map((i) => `${i.smoke ? "smoke" : i.kind}/${i.status}`);

describe("changedSkills", () => {
  const repo = mkdtempSync(join(tmp, "repo-"));
  const git = (...args: string[]) => {
    const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd: repo });
    if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  };
  const commit = (path: string, text: string) => {
    write(join(repo, path), text);
    git("add", "-A");
    git("commit", "-qm", path);
  };

  test("a merge that changes one skill gives that skill", () => {
    git("init", "-q", "-b", "main");
    for (const s of SKILLS) write(join(repo, `skills/${s}/SKILL.md`), "1\n");
    commit("README.md", "1\n");
    git("checkout", "-q", "-b", "topic");
    commit("skills/b/references/x.md", "2\n");
    commit("skills/c/evals/baseline.json", "{}\n");
    commit("harness/x.ts", "2\n");
    git("checkout", "-q", "main");
    git("merge", "-q", "--no-ff", "-m", "merge", "topic");
    expect(changedSkills(repo, "HEAD^", "skills/")).toEqual(["b"]);
  });

  test("a base that moved on counts only this side's changes, and uncommitted ones count too", () => {
    git("checkout", "-q", "-b", "later");
    commit("skills/a/SKILL.md", "3\n");
    git("checkout", "-q", "main");
    commit("skills/d/SKILL.md", "3\n");
    git("checkout", "-q", "later");
    expect(changedSkills(repo, "main", "skills/")).toEqual(["a"]);
    write(join(repo, "skills/c/SKILL.md"), "4\n");
    expect(changedSkills(repo, "main", "skills/")).toEqual(["a", "c"]);
  });

  test("an unknown base is an error, not an empty list", () => {
    expect(() => changedSkills(repo, "nope", "skills/")).toThrow("No such commit: nope");
    expect(() => changedSkills(repo, "--output=x", "skills/")).toThrow("No such commit");
  });
});

describe("a run of the changed skills", () => {
  test("evaluates the changed skill first, then the Smoke Set once per case, and names the skills not run", () => {
    const r = runEvals(options(10));
    expect(statuses(r)).toEqual(["trigger/ran", "quality/ran", "smoke/ran"]);
    expect(r.skills.map((s) => [s.skill, s.cases.length, s.planned])).toEqual([["b", 3, 3]]);
    // The changed skill runs its own trigger cases, so the Smoke Set leaves it out.
    expect(r.smoke!.cases.map((c) => [c.name, c.runs])).toEqual([["a--trigger--plain", 1], ["c--trigger--plain", 1]]);
    expect([r.scope, r.notRun]).toEqual([4, ["d"]]);
    expect(JSON.parse(readFileSync(r.reportFile, "utf8")).notRun).toEqual(["d"]);
    const summary = formatSummary(r);
    expect(summary).toContain("**Complete: every chosen case ran.** $1.50 of the $10 ci cap spent. Coverage: 3 of 4 skills had at least one case run.");
    expect(summary).toContain("| b | 3/3 cases pass by majority | 1.00 | no baseline |");
    expect(summary).toContain("Smoke Set, one run per case: 2/2 cases pass by majority.");
    expect(summary).toContain("<summary>1 skill(s) not run</summary>\n\nd\n");
  });

  test("trigger cases leave the quality share of the cap, and the unspent rest goes on to the next call", () => {
    // Of $0.8, trigger cases may spend $0.48: their call of $0.5 stops there, and the quality cases still start.
    const kept = runEvals(options(0.8));
    expect(statuses(kept)).toEqual(["trigger/partial", "quality/partial", "smoke/skipped"]);
    expect(kept.skills[0]!.cases.some((c) => c.kind === "quality")).toBe(true);
    // The same cap with no share for quality cases, and a cap that the trigger call spends whole.
    expect(statuses(runEvals(options(0.5, { qualityShare: 0 })))).toEqual(["trigger/ran", "quality/skipped", "smoke/skipped"]);
    // With no quality cases to run, trigger cases may spend the whole cap.
    expect(statuses(runEvals(options(0.5, { kinds: ["trigger"] })))).toEqual(["trigger/ran", "smoke/skipped"]);
  });

  test("a partial run says so, and a skill or Smoke Set with no case run is \"not run\", never 0/0", () => {
    const r = runEvals(options(0.5, { skills: ["b", "d"], kinds: ["quality", "trigger"], qualityShare: 0 }));
    const cut = { ...r, skills: r.skills.map((s) => (s.skill === "d" ? { ...s, cases: [] } : s)), notRun: ["a", "c", "d"] };
    for (const text of [formatEvalReport(cut), formatSummary(cut)]) {
      expect(text).toContain("not run (0 of 3 cases)");
      expect(text).toContain("2/2 cases pass by majority (1 of 3 not run)");
      expect(text).toContain("Smoke Set, one run per case: not run (0 of 2 cases)");
      expect(text).toContain("Coverage: 1 of 4 skills had at least one case run.");
      expect(text).toContain("Smoke Set on m1: skipped");
      expect(text).not.toContain("0/0");
    }
    expect(formatSummary(cut)).toContain("**Partial: the cap stopped the run.**");
  });

  test("a failed smoke case is named, and gives no Verdict", () => {
    process.env.FAKE_SCORE = "0";
    try {
      const r = runEvals(options(10));
      expect(formatSummary(r)).toContain("0/2 cases pass by majority. Failed: a--trigger--plain, c--trigger--plain");
      expect(r.skills.map((s) => s.skill)).toEqual(["b"]);
    } finally {
      delete process.env.FAKE_SCORE;
    }
  });

  test("a call that failed is not reported as a complete run", () => {
    const r = runEvals(options(10, { claude: ["bun", "-e", "process.exit(1)"] }));
    expect(formatSummary(r)).toContain("**Incomplete: a call failed.**");
    expect(r.notRun).toEqual(SKILLS);
  });

  test("with no changed skill, only the Smoke Set runs", () => {
    const r = runEvals(options(10, { skills: [] }));
    expect(statuses(r)).toEqual(["smoke/ran"]);
    expect(formatSummary(r)).toContain("No skill was chosen for its own cases.");
  });

  test("the free estimate counts the same calls", () => {
    const e = estimateEvals(options(5));
    expect(e.invocations.map((i) => [i.smoke ?? false, i.kind, i.cases, i.agentRuns])).toEqual([[false, "trigger", 2, 10], [false, "quality", 1, 5], [true, "trigger", 2, 2]]);
    expect(formatEstimate(e)).toContain("Smoke Set on m1: 2 case(s) x 1 run(s) = 2 agent run(s)");
    expect(formatEstimate(e)).toContain("Trigger cases leave $2.00 of the cap for quality cases.");
  });
});

describe("the committed Smoke Set", () => {
  const smoke = loadConfig().changedEvals.smokeCases;

  test("holds one plain request for each Front Door but an old name", () => {
    const doors = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX).skills.filter((s) => s.frontmatter?.["user-invocable"] !== false && (s.frontmatter?.metadata as Record<string, unknown>).status !== "deprecated").map((s) => s.name);
    expect(smoke.map((c) => c.split("/")[0]!).sort()).toEqual(doors.sort());
    for (const c of smoke) {
      const [skill, name] = c.split("/") as [string, string];
      const prompt = join(PLUGIN_ROOT, "skills", skill, "evals", "trigger", name, "prompt.md");
      expect(existsSync(prompt) ? "found" : `no case ${c}`).toBe("found");
      const text = readFileSync(prompt, "utf8");
      expect(tagsOf(text)).toContain("trigger");
      expect(`${c}: ${text.includes("/lucid:")}`).toBe(`${c}: false`);
      expect(name).not.toMatch(/^(near-miss|decline)/);
    }
  });

  test("the config rejects a bad share or case name", () => {
    const errors = validateConfig({ ...loadConfig(), changedEvals: { qualityShare: 1, smokeCases: ["ask"] } });
    expect(errors).toEqual(["changedEvals.qualityShare: number from 0 to below 1 required", "changedEvals.smokeCases: array of <skill>/<case> required"]);
  });
});

describe("eval --changed", () => {
  const run = (...args: string[]) => COMMANDS.find((c) => c.path.join(" ") === "eval")!.run(args);

  test("refuses skill names, --case and an unknown commit before anything runs", async () => {
    for (const args of [["ask"], ["--case", "what-can"]]) {
      const r = await run("--changed", "HEAD", ...args, "--estimate");
      expect([r.ok, r.message]).toEqual([false, "--changed chooses the skills and cases itself, so it takes no skill names and no --case"]);
    }
    expect(await run("--changed", "no-such-commit", "--estimate")).toMatchObject({ ok: false, message: "No such commit: no-such-commit" });
  });
});
