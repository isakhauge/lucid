import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { loadConfig } from "../src/core/config";
import { checkStatic, contentHash, judgedEntry, uplift, verdict } from "../src/eval/baseline";
import { GIT_DIR, gitEnv } from "../src/eval/mac-git";
import { estimateEvals, formatEstimate, formatEvalReport, formatSummary, grants, runEvals, tracedModel } from "../src/eval/run";
import { GRADER_TAGS, gradersOf, plainRequest, stage, stageControl, tagsOf, withTags } from "../src/eval/stage";
import { runRule } from "../src/lint/registry";
import { EVAL_001, EVAL_004 } from "../src/lint/rules/eval";
import { skillFromFiles } from "../src/lint/skill";

const FAKE = ["bun", join(import.meta.dir, "fixtures", "fake-claude.ts")];
const tmp = mkdtempSync(join(tmpdir(), "harness-eval-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A plugin with one skill, two trigger cases and one quality case, and optionally a Baseline. */
function plugin(baseline?: object): string {
  const root = mkdtempSync(join(tmp, "plugin-"));
  const write = (path: string, text: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write(".claude-plugin/plugin.json", '{"name":"p"}');
  write("skills/a-skill/SKILL.md", "---\nname: a-skill\n---\nBody.\n");
  for (const [kind, c] of [["trigger", "one"], ["trigger", "two"], ["quality", "three"]] as const) {
    write(`skills/a-skill/evals/${kind}/${c}/prompt.md`, "---\nmax_turns: 5\ntags: [smoke]\n---\n/p:a-skill go\n");
    write(`skills/a-skill/evals/${kind}/${c}/graders/g.md`, "---\ntype: regex\npattern: x\n---\n");
  }
  if (baseline) write("skills/a-skill/evals/baseline.json", JSON.stringify(baseline));
  return root;
}

const config = (models: string[], local: number) => ({ ...loadConfig(), targetModels: models, budgetUsd: { ...loadConfig().budgetUsd, local } });

describe("model aliases", () => {
  test("the report and the judged entry name the version that ran, and a Baseline from another version is flagged", () => {
    const base = judgedEntry([1, 1, 1], ["claude-sonnet-5-5"]);
    process.env.FAKE_MODEL = "claude-sonnet-5-6";
    try {
      const r = runEvals({ pluginRoot: plugin({ judged: base }), skills: ["a-skill"], config: config(["sonnet"], 10), budget: "local", outDir: join(tmp, "out-alias"), claude: FAKE });
      expect(r.invocations.map((i) => [i.model, i.resolvedModels])).toEqual([["sonnet", ["claude-sonnet-5-6"]], ["sonnet", ["claude-sonnet-5-6"]]]);
      expect(r.skills[0]!.judged!.models).toEqual(["claude-sonnet-5-6"]);
      expect(formatEvalReport(r)).toContain("recorded on claude-sonnet-5-5");
      expect(formatEvalReport(r)).toContain("Models: claude-sonnet-5-6.");
    } finally {
      delete process.env.FAKE_MODEL;
    }
  });

  test("a trace with no init line or a broken one names no model", () => {
    expect(tracedModel('{"type":"user"}\n{"subtype":"init", "mod')).toBeUndefined();
  });
});

describe("tool grants", () => {
  test("Write and Edit always, and Bash and the web tools only when a case lists them", () => {
    expect(grants([{ tools: ["Read"] }])).toEqual(["Write", "Edit"]);
    expect(grants([{ tools: ["Read"] }, { tools: ["WebFetch", "Bash"] }])).toEqual(["Write", "Edit", "Bash", "WebFetch"]);
  });
});

describe("git in a run's sandbox on macOS", () => {
  const mac = test.if(process.platform === "darwin");

  test("other systems get no wrapper", () => {
    const root = mkdtempSync(join(tmp, "staged-"));
    expect(gitEnv(root, "linux")).toEqual({ ...process.env });
    expect(readdirSync(root)).toEqual([]);
  });

  /** Runs a script with the Runner's git, in a sandbox that hides what a real run hides. */
  const inSandbox = (script: string) => {
    const root = realpathSync(mkdtempSync(join(tmp, "staged-")));
    const work = realpathSync(mkdtempSync(join(tmp, "work-")));
    const env = gitEnv(root);
    const real = readFileSync(join(root, GIT_DIR, "git"), "utf8").match(/exec '(.+)' "\$@"/)![1]!;
    const execPath = Bun.spawnSync([real, "--exec-path"], { stdout: "pipe" }).stdout.toString().trim();
    const temp = realpathSync(tmpdir());
    // As in a real run: the plugin and the workspace are readable, the rest of the temp folder is not, and only the workspace takes writes.
    // The real git and the programs it comes with can run, but not be read.
    const profile = `(version 1)(allow default)
      (deny file-read* file-write* (subpath "${temp}"))
      (allow file-read-metadata (subpath "${temp}"))
      (deny file-read* (subpath "${dirname(realpathSync(real))}") (subpath "${realpathSync(execPath)}"))
      (allow file-read* (subpath "${root}"))
      (allow file-read* file-write* (subpath "${work}"))`;
    const r = Bun.spawnSync(["sandbox-exec", "-p", profile, "/bin/zsh", "-fc", script], { cwd: work, env, stdout: "pipe", stderr: "pipe" });
    return { work, stderr: r.stderr.toString() };
  };
  const SHOP = "git init -q -b main shop && git -C shop -c user.name=F -c user.email=f@example.com commit -q --allow-empty -m x";

  mac("a worktree can be made where the sandbox hides the real git and the temp folder", () => {
    const r = inSandbox(`${SHOP} && git -C shop worktree add -q -b b ../made`);
    expect(r.stderr).toBe("");
    expect(existsSync(join(r.work, "made", ".git"))).toBe(true);
  });

  mac("a local clone and a push work there too", () => {
    const r = inSandbox(`${SHOP} && git clone -q --bare shop origin.git && git -C shop push -q ../origin.git main:pushed`);
    expect(r.stderr).toBe("");
    expect(existsSync(join(r.work, "origin.git", "refs", "heads", "pushed"))).toBe(true);
  });

  mac("the Eval Runner puts the wrapper in the staged plugin, first on PATH, and removes it with the stage", () => {
    const log = join(tmp, "which-git.txt");
    process.env.FAKE_GIT_LOG = log;
    try {
      runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, "out-git"), claude: FAKE });
    } finally {
      delete process.env.FAKE_GIT_LOG;
    }
    const seen = readFileSync(log, "utf8").trim().split("\n").map((l) => l.split("\t") as [string, string]);
    expect(seen.length).toBeGreaterThan(0);
    for (const [root, git] of seen) expect(git).toBe(join(root, GIT_DIR, "git"));
    expect(seen.some(([, git]) => existsSync(git))).toBe(false);
  });
});

describe("stage", () => {
  test("stages cases outside skills/ with skill and kind tags", () => {
    const s = stage(plugin(), ["a-skill"]);
    expect(s.cases.map((c) => c.name)).toEqual(["a-skill--trigger--one", "a-skill--trigger--two", "a-skill--quality--three"]);
    const prompt = readFileSync(join(s.root, "eval-staged", "a-skill--trigger--one", "prompt.md"), "utf8");
    expect(prompt).toContain('tags: ["smoke","skill:a-skill","trigger"]');
    expect(prompt).toContain("max_turns: 5");
    expect(s.cases[0]!.tools).toBeArray();
    rmSync(s.root, { recursive: true, force: true });
  });

  test("a case tagged repo gets a scaffold that copies the repo at its working state", () => {
    const root = plugin();
    writeFileSync(join(root, "skills/a-skill/evals/trigger/one/prompt.md"), "---\ntags: [repo]\n---\n/p:a-skill go\n");
    const repo = mkdtempSync(join(tmp, "repo-"));
    const git = (...args: string[]) => Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo });
    git("init", "-q");
    writeFileSync(join(repo, "f.txt"), "1\n");
    git("add", "-A");
    git("commit", "-qm", "init");
    const head = git("rev-parse", "HEAD").stdout.toString().trim();
    const s = stage(root, ["a-skill"], ["trigger"], repo);
    expect(s.scaffold).toBe(true);
    const dir = join(s.root, "eval-staged", "a-skill--trigger--one");
    expect(readFileSync(join(dir, "scaffold.sh"), "utf8")).toContain(`checkout --quiet ${head}`);
    expect(readFileSync(join(dir, "case.yaml"), "utf8")).toContain("scaffold_script: scaffold.sh");
    expect(() => readFileSync(join(s.root, "eval-staged", "a-skill--trigger--two", "case.yaml"))).toThrow();
    expect(stage(root, ["a-skill"], ["trigger"]).scaffold).toBe(false);
    rmSync(s.root, { recursive: true, force: true });
  });

  test("a repo case tagged repo-folder gets its copy in a folder, with an author for its commits", () => {
    const root = plugin();
    writeFileSync(join(root, "skills/a-skill/evals/trigger/one/prompt.md"), "---\ntags: [repo, repo-folder]\n---\n/p:a-skill go\n");
    mkdirSync(join(root, "skills/a-skill/evals/trigger/one/skills/b-skill"), { recursive: true });
    writeFileSync(join(root, "skills/a-skill/evals/trigger/one/skills/b-skill/SKILL.md"), "x\n");
    const repo = root;
    const git = (cwd: string, ...args: string[]) => Bun.spawnSync(["git", ...args], { cwd }).stdout.toString().trim();
    git(repo, "init", "-q");
    writeFileSync(join(repo, "f.txt"), "1\n");
    writeFileSync(join(repo, ".mcp.json"), "{}\n");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "init");
    const s = stage(root, ["a-skill"], ["trigger"], repo);
    const work = mkdtempSync(join(tmp, "work-"));
    const run = Bun.spawnSync(["bash", join(s.root, "eval-staged", "a-skill--trigger--one", "scaffold.sh")], { cwd: work });
    expect(run.exitCode).toBe(0);
    expect(readdirSync(work)).toEqual(["lucid"]);
    expect(readFileSync(join(work, "lucid", "f.txt"), "utf8").trim()).toBe("1");
    expect(git(join(work, "lucid"), "config", "--local", "user.email")).toBe("fixture@example.com");
    expect(readFileSync(join(work, "lucid", "skills", "b-skill", "SKILL.md"), "utf8")).toBe("x\n");
    expect(git(join(work, "lucid"), "ls-files", ".mcp.json")).toBe("");
    rmSync(s.root, { recursive: true, force: true });
  });

  test("a case with its own scaffold.sh runs it, and a repo case may not have one", () => {
    const root = plugin();
    const own = join(root, "skills/a-skill/evals/trigger/one");
    writeFileSync(join(own, "scaffold.sh"), "echo fixture > f.txt\n");
    const s = stage(root, ["a-skill"], ["trigger"]);
    const dir = join(s.root, "eval-staged", "a-skill--trigger--one");
    expect(s.scaffold).toBe(true);
    expect(readFileSync(join(dir, "scaffold.sh"), "utf8")).toBe("echo fixture > f.txt\n");
    expect(readFileSync(join(dir, "case.yaml"), "utf8")).toContain("scaffold_script: scaffold.sh");
    rmSync(s.root, { recursive: true, force: true });
    writeFileSync(join(own, "prompt.md"), "---\ntags: [repo]\n---\n/p:a-skill go\n");
    expect(() => stage(root, ["a-skill"], ["trigger"], root)).toThrow("scaffold.sh");
  });

  test("a repo case's skills/ folder replaces the same-name skill folders of the copy, outside the staged case", () => {
    const root = plugin();
    writeFileSync(join(root, "skills/a-skill/evals/trigger/one/prompt.md"), "---\ntags: [repo]\n---\n/p:a-skill go\n");
    mkdirSync(join(root, "skills/a-skill/evals/trigger/one/skills/b-skill"), { recursive: true });
    writeFileSync(join(root, "skills/a-skill/evals/trigger/one/skills/b-skill/SKILL.md"), "x\n");
    const repo = mkdtempSync(join(tmp, "repo-"));
    const git = (...args: string[]) => Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo });
    git("init", "-q");
    writeFileSync(join(repo, "f.txt"), "1\n");
    git("add", "-A");
    git("commit", "-qm", "init");
    const s = stage(root, ["a-skill"], ["trigger"], repo);
    const dir = join(s.root, "eval-staged", "a-skill--trigger--one");
    const overlay = join(s.root, "eval-overlays", "a-skill--trigger--one");
    expect(existsSync(join(dir, "skills"))).toBe(false);
    expect(readFileSync(join(overlay, "b-skill", "SKILL.md"), "utf8")).toBe("x\n");
    const to = relative(repo, join(root, "skills")).split(sep).join("/");
    const script = readFileSync(join(dir, "scaffold.sh"), "utf8");
    const from = overlay.replace(/\\/g, "/");
    // A skill folder of the overlay replaces the copy's folder of the same name before the copy.
    expect(script.indexOf(`for d in "${from}"/*/; do rm -rf "${to}/$(basename "$d")"; done`)).toBeGreaterThan(-1);
    expect(script.indexOf(`cp -R "${from}/." "${to}/"`)).toBeGreaterThan(script.indexOf("rm -rf"));
    rmSync(s.root, { recursive: true, force: true });
  });

  test("stages only the named cases", () => {
    const s = stage(plugin(), ["a-skill"], undefined, undefined, ["two", "three"]);
    expect(s.cases.map((c) => c.name)).toEqual(["a-skill--trigger--two", "a-skill--quality--three"]);
    rmSync(s.root, { recursive: true, force: true });
  });

  test("tagsOf reads frontmatter tags", () => {
    expect(tagsOf("---\ntags: [a, b]\n---\nx")).toEqual(["a", "b"]);
    expect(tagsOf("x")).toEqual([]);
  });

  test("withTags adds frontmatter when there is none", () => {
    expect(withTags("Hi\n", ["x"])).toBe('---\ntags: ["x"]\n---\nHi\n');
  });
});

describe("Baseline and Verdict", () => {
  test("judged entry and the three Verdicts", () => {
    const base = judgedEntry([1, 1, 0.5, 1, 0.5, 1], ["m"]);
    expect(base.mean).toBeCloseTo(0.8333, 3);
    expect(base.mde).toBeGreaterThan(0);
    expect(verdict(base, 0.9)).toBe("no regression");
    expect(verdict(base, base.mean - base.mde / 2)).toBe("inconclusive");
    expect(verdict(base, base.mean - base.mde)).toBe("confirmed");
    expect(verdict(undefined, 0.5)).toBe("no baseline");
  });

  test("a drop against an MDE of 0 is inconclusive, however large", () => {
    const base = judgedEntry([1, 1, 1, 1, 1], ["m"]);
    expect(base.mde).toBe(0);
    expect(verdict(base, 0.96)).toBe("inconclusive");
    expect(verdict(base, 0)).toBe("inconclusive");
    expect(verdict(base, 1)).toBe("no regression");
  });

  test("the static entry is gated by the content hash", () => {
    const skill = skillFromFiles("a", { "SKILL.md": "x" });
    const entry = { static: { hash: contentHash(skill), errors: 0, warnings: 1 } };
    expect(checkStatic(skill, entry, { errors: 0, warnings: 1 })).toBe("match");
    expect(checkStatic(skill, entry, { errors: 0, warnings: 0 })).toBe("mismatch");
    expect(checkStatic(skillFromFiles("a", { "SKILL.md": "y" }), entry, { errors: 0, warnings: 0 })).toBe("stale");
    expect(checkStatic(skill, undefined, { errors: 0, warnings: 0 })).toBe("none");
  });
});

describe("estimateEvals", () => {
  test("counts the invocations and agent runs, and spends nothing", () => {
    const e = estimateEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1", "m2"], 1), budget: "local" });
    expect(e.invocations).toEqual([
      { model: "m1", kind: "trigger", arm: "skill", cases: 2, agentRuns: 10, stepUpRuns: 4, graders: { Task: 0, Format: 0, untagged: 2 } },
      { model: "m2", kind: "trigger", arm: "skill", cases: 2, agentRuns: 10, stepUpRuns: 4, graders: { Task: 0, Format: 0, untagged: 2 } },
      { model: "m1", kind: "quality", arm: "skill", cases: 1, agentRuns: 5, stepUpRuns: 2, graders: { Task: 0, Format: 0, untagged: 1 } },
    ]);
    expect(e.agentRuns).toBe(25);
    expect(estimateEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local", cases: ["two"] }).agentRuns).toBe(5);
    expect(formatEstimate(e)).toContain("The $1 local cap");
  });
});

describe("runEvals", () => {
  test("writes results and a Verdict", () => {
    const base = judgedEntry([1, 1, 1, 0.5, 1, 1], ["m1"]);
    const outDir = join(tmp, "out-ok");
    const r = runEvals({ pluginRoot: plugin({ judged: base }), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir, claude: FAKE });
    expect(r.invocations.map((i) => `${i.kind}/${i.model}/${i.status}`)).toEqual(["trigger/m1/ran", "quality/m1/ran"]);
    expect(r.skills[0]!.cases.map((c) => [c.name, c.runs, c.passed])).toEqual([
      ["a-skill--trigger--one", 3, true],
      ["a-skill--trigger--two", 3, true],
      ["a-skill--quality--three", 3, true],
    ]);
    expect(r.skills[0]!.verdict).toBe("no regression");
    expect(JSON.parse(readFileSync(r.reportFile, "utf8")).skills[0].verdict).toBe("no regression");
  });

  test("a run of one kind compares with the Baseline's numbers for that kind only", () => {
    const runKind = (baseline: object | undefined, kinds?: ("trigger" | "quality")[]) =>
      runEvals({ pluginRoot: plugin(baseline), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", kinds, outDir: mkdtempSync(join(tmp, "out-kind-")), claude: FAKE });
    // The mean over all cases is 0.55, and a run scores 0.8.
    process.env.FAKE_SCORE = "0.8";
    try {
      const base = judgedEntry([1, 0.9, 0.1, 0.2], ["m1"], undefined, { trigger: [1, 0.9], quality: [0.1, 0.2] });
      expect(runKind({ judged: base }, ["trigger"]).skills[0]).toMatchObject({ verdict: "inconclusive", baseline: { mean: 0.95, n: 2 } });
      expect(runKind({ judged: base }, ["quality"]).skills[0]!.verdict).toBe("no regression");
      expect(runKind({ judged: base }).skills[0]).toMatchObject({ verdict: "no regression", baseline: { mean: base.mean, n: 4 } });

      // A Baseline from before the per-kind numbers stays valid for a full run, and says so for a run of one kind.
      const old = { judged: judgedEntry([1, 0.9, 0.1, 0.2], ["m1"]) };
      expect(runKind(old).skills[0]!.verdict).toBe("no regression");
      const lacking = runKind(old, ["trigger"]);
      expect(lacking.skills[0]).toMatchObject({ verdict: "no baseline", baselineLacks: "trigger" });
      expect(formatEvalReport(lacking)).toContain("not compared: the Baseline has no trigger-only mean");
    } finally {
      delete process.env.FAKE_SCORE;
    }
  });

  test("a full run records the numbers of each kind", () => {
    const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, "out-kinds"), claude: FAKE });
    expect(r.kinds).toEqual(["trigger", "quality"]);
    expect(r.skills[0]!.judged).toMatchObject({ n: 3, kinds: { trigger: { n: 2 }, quality: { n: 1 } } });
  });

  test("a low score against the Baseline is a confirmed regression", () => {
    const base = judgedEntry([1, 1, 1, 0.9, 1, 1], ["m1"]);
    const prev = process.env.FAKE_SCORE;
    process.env.FAKE_SCORE = "0";
    try {
      const r = runEvals({ pluginRoot: plugin({ judged: base }), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, "out-bad"), claude: FAKE });
      expect(r.skills[0]!.verdict).toBe("confirmed");
      expect(r.skills[0]!.cases.every((c) => !c.passed)).toBe(true);
    } finally {
      if (prev === undefined) delete process.env.FAKE_SCORE;
      else process.env.FAKE_SCORE = prev;
    }
  });

  test("runs that end in an error are counted and reported", () => {
    process.env.FAKE_ERROR = "exit 1: sandbox required but unavailable\nmore detail";
    try {
      const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, "out-err"), claude: FAKE });
      expect(r.skills[0]!.cases.every((c) => c.errors === c.runs && c.error?.startsWith("exit 1"))).toBe(true);
      expect(formatEvalReport(r)).toContain("ended in an error, so their scores do not measure the skill: exit 1: sandbox required but unavailable");
    } finally {
      delete process.env.FAKE_ERROR;
    }
  });

  test("a run stops at its cap", () => {
    // Each invocation costs $0.5; the cap of $0.4 lets the first start, which spends past it, and skips the rest.
    const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1", "m2"], 0.4), budget: "local", outDir: join(tmp, "out-cap"), claude: FAKE });
    expect(r.invocations.map((i) => `${i.kind}/${i.model}/${i.status}`)).toEqual(["trigger/m1/partial", "trigger/m2/skipped", "quality/m1/skipped"]);
    expect(r.partial).toBe(true);
    expect(r.spentUsd).toBe(0.5);
  });
});

describe("a planned case that did not run", () => {
  const run = (out: string, extra: object = {}) => runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, out), claude: FAKE, ...extra });
  const dropping = (names: string, fn: () => void) => {
    process.env.FAKE_DROP = names;
    try { fn(); } finally { delete process.env.FAKE_DROP; }
  };

  test("a case that the tool cannot load makes the report partial, by name and with the tool's reason", () => {
    dropping("a-skill--trigger--two", () => {
      const r = run("out-drop");
      expect(r.partial).toBe(true);
      expect(r.capped).toBe(false);
      expect(r.missing).toEqual(["a-skill--trigger--two"]);
      expect(r.invocations.map((i) => `${i.kind}/${i.status}/${i.exitCode}`)).toEqual(["trigger/partial/1", "quality/ran/0"]);
      expect(r.invocations[0]!.error).toContain("graders.0.flags: Expected string, received null");
      expect(JSON.parse(readFileSync(r.reportFile, "utf8"))).toMatchObject({ partial: true, missing: ["a-skill--trigger--two"] });
      for (const text of [formatEvalReport(r), formatSummary(r)]) {
        expect(text).toContain("1 chosen case(s) did not run: a-skill--trigger--two");
        // The reason, without the path of the staged copy, which is gone by now.
        expect(text.replaceAll("\\", "/")).toContain("trigger on m1: partial: ✗ a-skill--trigger--two/case.yaml: invalid case.yaml:   graders.0.flags: Expected string, received null");
        expect(text).not.toMatch(/Complete|stopped at the cap|the cap stopped|made\/up/);
      }
      expect(formatSummary(r)).toContain("**Partial: not every chosen case ran.**");
    });
  });

  test("a case of the Smoke Set and one of the Control count too", () => {
    const root = plugin();
    writeFileSync(join(root, "skills/a-skill/SKILL.md"), "---\nname: a-skill\nuser-invocable: false\n---\nBody.\n");
    dropping("a-skill--quality--three", () => {
      const r = runEvals({ pluginRoot: root, skills: ["a-skill"], config: config(["m1"], 10), budget: "local", kinds: ["quality"], control: true, outDir: join(tmp, "out-drop-control"), claude: FAKE });
      expect(r.missing).toEqual(["a-skill--quality--three", "a-skill--quality--three (Control)"]);
    });
    dropping("a-skill--trigger--one", () => {
      const r = runEvals({ pluginRoot: plugin(), skills: [], smoke: ["a-skill/one"], config: config(["m1"], 10), budget: "local", outDir: join(tmp, "out-drop-smoke"), claude: FAKE });
      expect([r.partial, r.missing]).toEqual([true, ["a-skill--trigger--one"]]);
      expect(formatSummary(r)).not.toContain("Complete");
    });
  });

  test("with two models, the report says on which one a case is missing", () => {
    expect(run("out-drop-models", { config: config(["m1", "m2"], 0.4) }).missing).toEqual(["a-skill--trigger--one on m2", "a-skill--trigger--two on m2", "a-skill--quality--three"]);
  });

  test("a run that the cap stopped says so, and names what is left", () => {
    const r = run("out-drop-cap", { config: config(["m1"], 0.4) });
    expect([r.capped, r.missing]).toEqual([true, ["a-skill--quality--three"]]);
    expect(formatSummary(r)).toContain("**Partial: the cap stopped the run.**");
    expect(formatEvalReport(r)).toContain("stopped at the cap: results are partial");
  });

  test("a complete run names no case", () => {
    const r = run("out-drop-none");
    expect([r.partial, r.missing]).toEqual([false, []]);
    expect(formatSummary(r)).toContain("**Complete: every chosen case ran.**");
  });
});

describe("EVAL-001 and the values that drop a case", () => {
  const messages = (prompt: string, grader: string, body = "") =>
    runRule(EVAL_001, skillFromFiles("fixture-skill", { "SKILL.md": "---\nname: fixture-skill\n---\nBody.\n", "evals/quality/one/prompt.md": `---\n${prompt}\n---\nGo.\n`, "evals/quality/one/graders/g.md": `---\n${grader}\n---\n${body}` })).map((v) => v.message);
  const REGEX = "type: regex\npattern: x";

  test("an empty line is no value, in every key of a prompt and a grader", () => {
    for (const key of ["name", "description", "tags", "plugins", "runs", "expected_outcome", "model", "max_turns", "timeout_seconds", "allowed_tools", "disallowed_tools", "append_system_prompt", "env"])
      expect(messages(`${key}:`, REGEX)).toEqual([`\`${key}\` is empty: give it a value or leave the line out, because \`claude plugin eval\` drops the case`]);
    for (const key of ["flags", "match", "target", "weight", "arm"]) expect(messages("tags: [quality]", `${REGEX}\n${key}:`).join()).toContain(`\`${key}\` is empty`);
    for (const key of ["input_match", "min", "max"]) expect(messages("tags: [quality]", `type: tool_used\ntool: Bash\n${key}:`).join()).toContain(`\`${key}\` is empty`);
  });

  test("a value of the wrong type is named with what fits", () => {
    expect(messages("allowed_tools: Read, Bash", REGEX)).toEqual(["`allowed_tools` must be a list of strings"]);
    expect(messages('max_turns: "5"', REGEX)).toEqual(["`max_turns` must be a whole number from 1 to 200"]);
    expect(messages("tags: [quality]", `${REGEX}\ntarget: { source: file }`)).toEqual(["`target` must be last_message, trace, files, mock_calls or { source: file, path: <path> }"]);
  });

  test("what the tool takes passes", () => {
    for (const grader of [`${REGEX}\nflags: ''`, `${REGEX}\nmatch: "count:2"\ntarget: { source: file, path: x }\nweight: 0.25\narm: both`, "type: tool_order\nbefore: Read\nafter: { tool: Write, input_match: x }", "type: file_exists\npath: x\nexists: false"])
      expect(messages("tags: [quality]\nruns: 2\nenv: { EVAL_A: x }\nallowed_tools: [Read]", grader)).toEqual([]);
    expect(messages("tags: [quality]", "type: llm\nfocus: { source: file, path: x }", "PASS when short.\n")).toEqual([]);
  });
});

describe("transcripts", () => {
  const traceOf = (outDir: string, inv: string, name: string, n: number) => join(outDir, inv, name, `run-${n}.trace.jsonl`);

  test("every case run keeps a copy of its trace file in the report folder, after the temp dirs are gone", () => {
    const outDir = join(tmp, "out-transcripts");
    const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir, claude: FAKE });
    const files = (inv: string, name: string) => readdirSync(join(outDir, inv, name)).sort();
    const both = (n: number) => [1, 2, 3].flatMap((i) => [`run-${i}.json`, `run-${i}.trace.jsonl`]).slice(0, n);
    expect(files("trigger-m1", "a-skill--trigger--one")).toEqual(both(6));
    expect(files("trigger-m1", "a-skill--trigger--two")).toEqual(both(6));
    expect(files("quality-m1", "a-skill--quality--three")).toEqual(both(6));
    // The copy has the content of the file `tracePath` named, and the run file keeps that key like the real tool's.
    const run = JSON.parse(readFileSync(join(outDir, "trigger-m1", "a-skill--trigger--one", "run-2.json"), "utf8"));
    expect(run.transcript).toBeUndefined();
    expect(JSON.parse(readFileSync(traceOf(outDir, "trigger-m1", "a-skill--trigger--one", 2), "utf8"))).toEqual({ type: "user", case: "a-skill--trigger--one", call: 1 });
    expect(r.invocations.map((i) => [i.transcripts, i.tracesMissing])).toEqual([[6, 0], [3, 0]]);
    expect(r.skills[0]!.cases.every((c) => c.runs === 3)).toBe(true);
  });

  test("the tool keeps each run's temp folder until its trace is copied, and then the folder is removed", () => {
    const outDir = join(tmp, "out-transcripts-cleanup");
    runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir, claude: FAKE });
    const run = JSON.parse(readFileSync(join(outDir, "trigger-m1", "a-skill--trigger--one", "run-1.json"), "utf8"));
    expect(existsSync(traceOf(outDir, "trigger-m1", "a-skill--trigger--one", 1))).toBe(true);
    expect(existsSync(dirname(dirname(run.tracePath)))).toBe(false);
  });

  test("a run with no trace file is not fatal: it is counted and the report names it", () => {
    for (const mode of ["none", "gone"]) {
      process.env.FAKE_TRACE = mode;
      try {
        const outDir = join(tmp, `out-transcripts-${mode}`);
        const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir, claude: FAKE });
        expect(existsSync(join(outDir, "trigger-m1", "a-skill--trigger--one", "run-1.json"))).toBe(true);
        expect(existsSync(traceOf(outDir, "trigger-m1", "a-skill--trigger--one", 1))).toBe(false);
        expect(r.invocations.map((i) => [i.transcripts, i.tracesMissing])).toEqual([[0, 6], [0, 3]]);
        expect(formatEvalReport(r)).toContain("9 run(s) have no trace file to keep");
      } finally {
        delete process.env.FAKE_TRACE;
      }
    }
  });

  test("the Control's transcripts sit beside the skill arm's, under their own folder", () => {
    const outDir = join(tmp, "out-transcripts-control");
    const root = plugin();
    writeFileSync(join(root, "skills/a-skill/SKILL.md"), "---\nname: a-skill\nuser-invocable: false\n---\nBody.\n");
    runEvals({ pluginRoot: root, skills: ["a-skill"], config: config(["m1"], 10), budget: "local", kinds: ["quality"], control: true, outDir, claude: FAKE });
    expect(existsSync(join(outDir, "quality-m1", "a-skill--quality--three", "run-1.json"))).toBe(true);
    expect(existsSync(join(outDir, "quality-m1-control", "a-skill--quality--three", "run-1.json"))).toBe(true);
  });
});

describe("K=5 step-up", () => {
  const scripted = (scores: Record<string, number[]>, fn: () => void) => {
    process.env.FAKE_SCORES = JSON.stringify(scores);
    try {
      fn();
    } finally {
      delete process.env.FAKE_SCORES;
    }
  };
  const run = (outDir: string, extra: object = {}) => runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 10), budget: "local", outDir, claude: FAKE, ...extra });

  test("a case with mixed results over 3 runs goes to 5, and one with equal results stays at 3", () => {
    scripted({ "a-skill--trigger--one": [1, 0, 1, 1, 0], "a-skill--trigger--two": [0, 0, 0], "a-skill--quality--three": [1, 1, 1] }, () => {
      const outDir = join(tmp, "out-stepup");
      const r = run(outDir);
      const by = Object.fromEntries(r.skills[0]!.cases.map((c) => [c.name, c]));
      expect(by["a-skill--trigger--one"]!.runs).toBe(5);
      expect(by["a-skill--trigger--one"]!.steppedUp).toBe(true);
      // The score is the mean over all 5 runs, and the case passes by majority of 5.
      expect(by["a-skill--trigger--one"]!.score).toBeCloseTo(0.6, 5);
      expect(by["a-skill--trigger--one"]!.passed).toBe(true);
      expect(by["a-skill--trigger--two"]!.runs).toBe(3);
      expect(by["a-skill--quality--three"]!.runs).toBe(3);
      expect(by["a-skill--quality--three"]!.steppedUp).toBe(false);
      // The extra runs keep their transcripts too, numbered after the first 3.
      expect(readdirSync(join(outDir, "trigger-m1", "a-skill--trigger--one")).sort()).toEqual([1, 2, 3, 4, 5].flatMap((i) => [`run-${i}.json`, `run-${i}.trace.jsonl`]));
      expect(r.invocations[0]).toMatchObject({ kind: "trigger", status: "ran", costUsd: 1, transcripts: 8 });
      expect(r.spentUsd).toBe(1.5);
    });
  });

  test("3 equal results stay at 3, also when they are partial scores", () => {
    // Equal partial scores are equal results: no step-up.
    scripted({ "a-skill--trigger--one": [0.5, 0.5, 0.5] }, () => {
      expect(run(join(tmp, "out-stepup-equal")).skills[0]!.cases[0]!.runs).toBe(3);
    });
  });

  test("the report names the cases that stepped up and those the cap left", () => {
    scripted({ "a-skill--trigger--one": [1, 0, 1], "a-skill--trigger--two": [1, 0, 1] }, () => {
      const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local", outDir: join(tmp, "out-stepup-report"), claude: FAKE });
      const text = formatEvalReport(r);
      expect(text).toContain("1 case(s) stepped up from 3 to 5 runs (mixed results): a-skill--trigger--one");
      expect(text).toContain("the cap left 1 mixed case(s) at 3 runs: a-skill--trigger--two");
    });
  });

  test("no step-up for one run, or for 5 runs asked for", () => {
    scripted({ "a-skill--trigger--one": [1, 0, 1, 0, 1] }, () => {
      expect(run(join(tmp, "out-stepup-k1"), { runs: 1 }).skills[0]!.cases[0]!.runs).toBe(1);
      expect(run(join(tmp, "out-stepup-k5"), { runs: 5 }).skills[0]!.cases[0]!.runs).toBe(5);
    });
  });

  test("the step-up spends from the same cap, and is skipped once the cap is spent", () => {
    // Each call costs $0.5. The cap of $1 pays 2 calls: the trigger invocation and one step-up; the second step-up and the rest are skipped.
    scripted({ "a-skill--trigger--one": [1, 0, 1], "a-skill--trigger--two": [1, 0, 1] }, () => {
      const r = runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local", outDir: join(tmp, "out-stepup-cap"), claude: FAKE });
      expect(r.spentUsd).toBe(1);
      const runs = r.skills[0]!.cases.map((c) => [c.name, c.runs]);
      expect(runs).toEqual([["a-skill--trigger--one", 5], ["a-skill--trigger--two", 3]]);
      expect(r.partial).toBe(true);
      expect(r.invocations.map((i) => `${i.kind}/${i.status}`)).toEqual(["trigger/partial", "quality/skipped"]);
      expect(r.invocations[0]!.stepUpSkipped).toEqual(["a-skill--trigger--two"]);
    });
  });

  test("a first invocation that is already partial leaves every mixed case at 3, and the report names them", () => {
    scripted({ "a-skill--trigger--one": [1, 0, 1], "a-skill--trigger--two": [1, 0, 1] }, () => {
      process.env.FAKE_PARTIAL = "1";
      try {
        const r = run(join(tmp, "out-stepup-partial-first"));
        expect(r.invocations[0]!.stepUpSkipped).toEqual(["a-skill--trigger--one", "a-skill--trigger--two"]);
        expect(r.skills[0]!.cases.map((c) => c.runs)).toEqual([3, 3, 3]);
        expect(formatEvalReport(r)).toContain("the cap left 2 mixed case(s) at 3 runs: a-skill--trigger--one, a-skill--trigger--two");
      } finally {
        delete process.env.FAKE_PARTIAL;
      }
    });
  });

  test("each step-up call has its own tool output folder, so the first call's aggregate is kept", () => {
    scripted({ "a-skill--trigger--one": [1, 0, 1], "a-skill--trigger--two": [1, 0, 1] }, () => {
      const outDir = join(tmp, "out-stepup-dirs");
      run(outDir);
      const tool = join(outDir, "trigger-m1", "_tool");
      const aggregate = (dir: string) => JSON.parse(readFileSync(join(dir, "aggregate-result.json"), "utf8"));
      expect(aggregate(tool)).toEqual({ cases: ["a-skill--trigger--one", "a-skill--trigger--two"], runs: 3 });
      expect(aggregate(join(tool, "stepup-a-skill--trigger--one"))).toEqual({ cases: ["a-skill--trigger--one"], runs: 2 });
      expect(aggregate(join(tool, "stepup-a-skill--trigger--two"))).toEqual({ cases: ["a-skill--trigger--two"], runs: 2 });
    });
  });

  test("the estimate counts the extra runs, worst case, in its cap", () => {
    const e = estimateEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local" });
    expect(e.invocations.map((i) => [i.agentRuns, i.stepUpRuns])).toEqual([[10, 4], [5, 2]]);
    expect(e.agentRuns).toBe(15);
    expect(e.stepUpRuns).toBe(6);
    expect(formatEstimate(e)).toContain("2 case(s) x 3 run(s), up to 5 on a mixed case = 10 agent run(s) at most");
    expect(estimateEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local", runs: 1 }).agentRuns).toBe(3);
    expect(estimateEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], 1), budget: "local", runs: 5 }).agentRuns).toBe(15);
  });
});

describe("a paid call that gives no result", () => {
  /** Stands in for a tool that dies in the call with this number, and leaves `left` as its result file. It keeps the cap that each call got. */
  const dies = (nth: number, left?: string) => {
    const dir = mkdtempSync(join(tmp, "dies-")), file = join(dir, "claude.ts"), log = join(dir, "caps");
    writeFileSync(
      file,
      `import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2), opt = (name) => args[args.indexOf(name) + 1];
appendFileSync(${JSON.stringify(log)}, opt("--max-cost-usd") + "\\n");
if (readFileSync(${JSON.stringify(log)}, "utf8").trim().split("\\n").length === ${nth}) {
  ${left === undefined ? "" : `writeFileSync(opt("--json"), ${JSON.stringify(left)});`}
  process.exit(137);
}
await import(${JSON.stringify(FAKE[1])});
`,
    );
    return { claude: ["bun", file], caps: () => readFileSync(log, "utf8").trim().split("\n").map(Number) };
  };
  const run = (claude: string[], cap: number, extra: object = {}) =>
    runEvals({ pluginRoot: plugin(), skills: ["a-skill"], config: config(["m1"], cap), budget: "local", outDir: mkdtempSync(join(tmp, "out-dies-")), claude, ...extra });

  test("counts as all that it could spend, and no other call starts", () => {
    const { claude, caps } = dies(1);
    const r = run(claude, 1);
    expect(caps()).toEqual([1]);
    expect(r).toMatchObject({ spentUsd: 1, unknownUsd: 1, partial: true, capped: false });
    expect(r.invocations.map((i) => `${i.kind}/${i.status}/${i.costUsd}`)).toEqual(["trigger/failed/1", "quality/skipped/0"]);
    for (const text of [formatEvalReport(r), formatSummary(r)]) {
      expect(text).toContain("cost unknown, up to $1.00");
      expect(text).not.toContain("$0.00 of");
    }
  });

  test("stops the run also when the trigger cases left a part of the cap for the quality cases", () => {
    const { claude, caps } = dies(1);
    const r = run(claude, 1, { qualityShare: 0.4 });
    expect(caps()).toEqual([0.6]);
    expect(r).toMatchObject({ spentUsd: 0.6, unknownUsd: 0.6 });
  });

  test("keeps the known cost of the calls before it apart", () => {
    const { claude, caps } = dies(2);
    const r = run(claude, 2);
    expect(caps()).toEqual([2, 1.5]);
    expect(r).toMatchObject({ spentUsd: 2, unknownUsd: 1.5 });
    expect(formatEvalReport(r)).toContain("$0.50 of the $2 local cap is known to be spent, and a run gave no result: cost unknown, up to $1.50");
  });

  test("a result file that was cut off, or that names no cost, is no known cost either", () => {
    for (const left of ['{"schemaVersion":1,"costUsd":0.', '{"schemaVersion":1,"cases":[]}']) {
      const { claude, caps } = dies(1, left);
      expect(run(claude, 1)).toMatchObject({ spentUsd: 1, unknownUsd: 1 });
      expect(caps()).toEqual([1]);
    }
  });

  test("a step-up that dies counts too, and the next mixed case and the next call do not start", () => {
    process.env.FAKE_SCORES = JSON.stringify({ "a-skill--trigger--one": [1, 0, 1], "a-skill--trigger--two": [1, 0, 1] });
    try {
      const { claude, caps } = dies(2);
      const r = run(claude, 3);
      expect(caps()).toEqual([3, 2.5]);
      expect(r).toMatchObject({ spentUsd: 3, unknownUsd: 2.5, capped: false });
      expect(r.invocations.map((i) => `${i.kind}/${i.status}/${i.costUsd}`)).toEqual(["trigger/partial/3", "quality/skipped/0"]);
      expect(r.invocations[0]!.stepUpSkipped).toEqual(["a-skill--trigger--one", "a-skill--trigger--two"]);
    } finally {
      delete process.env.FAKE_SCORES;
    }
  });

  test("a complete run has no unknown cost", () => {
    expect(run(FAKE, 10)).not.toHaveProperty("unknownUsd");
  });
});

describe("Control and Uplift", () => {
  /** An Internal Skill with a plain case, a repo case and a case that only the Skill tool can pass; and a Front Door. */
  function controlPlugin(): string {
    const root = plugin();
    const write = (path: string, text: string) => {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    write("skills/a-skill/SKILL.md", "---\nname: a-skill\nuser-invocable: false\n---\nBody.\n");
    write("skills/a-skill/evals/quality/three/graders/routes.md", "---\ntype: tool_used\ntool: Skill\n---\n");
    write("skills/a-skill/evals/quality/in-repo/prompt.md", "---\ntags: [repo]\n---\n/p:a-skill go\n");
    write("skills/a-skill/evals/quality/in-repo/graders/g.md", "---\ntype: regex\npattern: x\n---\n");
    write("skills/a-skill/evals/quality/routes-only/prompt.md", "/p:a-skill go\n");
    write("skills/a-skill/evals/quality/routes-only/graders/g.md", "---\ntype: tool_used\ntool: Skill\n---\n");
    write("skills/a/SKILL.md", "---\nname: a\n---\nBody.\n");
    write("skills/a/evals/quality/door/prompt.md", "/p:a go\n");
    write("skills/a/evals/quality/door/graders/g.md", "---\ntype: regex\npattern: x\n---\n");
    return root;
  }

  test("plainRequest drops the command wherever it stands, and keeps paths and URLs", () => {
    expect(plainRequest("/lucid:planning pick a database")).toBe("pick a database");
    expect(plainRequest("Make two files. Then run:\n/lucid:building go on")).toBe("Make two files. Then run:\ngo on");
    expect(plainRequest("see docs/a:b and https://x.y/z")).toBe("see docs/a:b and https://x.y/z");
  });

  test("the Control holds no skill, no command, no Front Door and no repo case", () => {
    const s = stageControl(controlPlugin(), ["a-skill", "a"]);
    expect(s.cases.map((c) => c.name)).toEqual(["a-skill--quality--three"]);
    expect(existsSync(join(s.root, "skills"))).toBe(false);
    const dir = join(s.root, "eval-staged", "a-skill--quality--three");
    expect(readFileSync(join(dir, "prompt.md"), "utf8")).toEndWith("---\ngo\n");
    expect(existsSync(join(dir, "graders", "g.md"))).toBe(true);
    expect(existsSync(join(dir, "graders", "routes.md"))).toBe(false);
    expect(existsSync(join(s.root, "eval-staged", "a-skill--quality--in-repo"))).toBe(false);
    rmSync(s.root, { recursive: true, force: true });
  });

  test("uplift calls: the interval against 0, and a floor of 5 cases", () => {
    const pairs = (n: number, skill: number, control: number) => Array.from({ length: n }, () => ({ skill, control }));
    expect(uplift([])).toBeUndefined();
    expect(uplift(pairs(4, 1, 0))!.call).toBe("unmeasured");
    expect(uplift(pairs(5, 1, 0.5))).toEqual({ mean: 0.5, ci95: [0.5, 0.5], n: 5, control: 0.5, call: "uplift" });
    expect(uplift(pairs(5, 0, 1))!.call).toBe("harm");
    const mixed = [...pairs(3, 1, 0), ...pairs(3, 0, 1)];
    expect(uplift(mixed)!.call).toBe("no uplift");
    expect(uplift(mixed)).toEqual(uplift(mixed));
  });

  test("a run with the Control pairs the arms and keeps the Control out of the skill's score", () => {
    const opts = { pluginRoot: controlPlugin(), skills: ["a-skill", "a"], config: config(["m1"], 10), budget: "local" as const, kinds: ["quality" as const], control: true };
    expect(estimateEvals(opts).invocations.map((i) => [i.arm, i.cases])).toEqual([["skill", 4], ["control", 1]]);
    const r = runEvals({ ...opts, outDir: join(tmp, "out-control"), claude: FAKE });
    expect(r.invocations.map((i) => i.arm)).toEqual(["skill", "control"]);
    expect(r.skills[0]!.cases).toHaveLength(3);
    expect(r.skills[0]!.uplift).toMatchObject({ mean: 0, n: 1, control: 1, call: "unmeasured" });
    expect(r.skills[1]!.uplift).toBeUndefined();
    expect(formatEvalReport(r)).toContain("Uplift +0.00 [+0.00, +0.00] over Control 1.00 on 1 case(s): unmeasured");
  });
});

describe("Task and Format Graders", () => {
  /** An Internal Skill whose one quality case has a Task grader and a Format grader. */
  function taggedPlugin(baseline?: object): string {
    const root = plugin(baseline);
    const write = (path: string, text: string) => {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), text);
    };
    write("skills/a-skill/SKILL.md", "---\nname: a-skill\nuser-invocable: false\n---\nBody.\n");
    write("skills/a-skill/evals/quality/three/graders/g.md", "---\ntype: regex\npattern: x\ntag: Task\n---\n");
    write("skills/a-skill/evals/quality/three/graders/shape.md", "---\ntype: regex\npattern: y\ntag: Format\n---\n");
    return root;
  }
  const opts = (root: string) => ({ pluginRoot: root, skills: ["a-skill"], config: config(["m1"], 10), budget: "local" as const, kinds: ["quality" as const] });

  test("gradersOf reads the tag of each grader, and none for an untagged one", () => {
    expect(gradersOf("---\ntype: regex\ntag: Format\n---\n")).toBe("Format");
    expect(gradersOf("---\ntype: regex\ntag: Task\n---\n")).toBe("Task");
    expect(gradersOf("---\ntype: regex\n---\n")).toBeUndefined();
  });

  test("staging records the tags and strips the key `claude plugin eval` does not know", () => {
    const s = stage(taggedPlugin(), ["a-skill"], ["quality"]);
    expect(s.cases[0]!.graders).toEqual({ g: "Task", shape: "Format" });
    expect(readFileSync(join(s.root, "eval-staged", "a-skill--quality--three", "graders", "shape.md"), "utf8")).not.toContain("tag:");
    rmSync(s.root, { recursive: true, force: true });
  });

  test("the Control leaves out Format Graders", () => {
    const s = stageControl(taggedPlugin(), ["a-skill"]);
    expect(existsSync(join(s.root, "eval-staged", "a-skill--quality--three", "graders", "g.md"))).toBe(true);
    expect(existsSync(join(s.root, "eval-staged", "a-skill--quality--three", "graders", "shape.md"))).toBe(false);
    rmSync(s.root, { recursive: true, force: true });
  });

  test("a failing Format grader leaves the score and the Verdict to the Task grader, and fails the gate", () => {
    const base = judgedEntry([1, 1, 1, 0.9, 1, 1], ["m1"], undefined, { quality: [1, 1, 1, 0.9, 1, 1] });
    process.env.FAKE_FAIL_GRADERS = "shape";
    try {
      const r = runEvals({ ...opts(taggedPlugin({ judged: base })), outDir: join(tmp, "out-format"), claude: FAKE });
      const c = r.skills[0]!.cases[0]!;
      expect(c.score).toBe(1);
      expect(r.skills[0]!.verdict).toBe("no regression");
      expect(c.formatFailedRuns).toBe(3);
      expect(c.passed).toBe(false);
      expect(formatEvalReport(r)).toContain("Format gate failed in 1 case(s)");
    } finally {
      delete process.env.FAKE_FAIL_GRADERS;
    }
  });

  test("a failing Task grader lowers the score even when the Format grader passes", () => {
    const base = judgedEntry([1, 1, 1, 0.9, 1, 1], ["m1"], undefined, { quality: [1, 1, 1, 0.9, 1, 1] });
    process.env.FAKE_FAIL_GRADERS = "g";
    try {
      const r = runEvals({ ...opts(taggedPlugin({ judged: base })), outDir: join(tmp, "out-task"), claude: FAKE });
      expect(r.skills[0]!.cases[0]!.score).toBe(0);
      expect(r.skills[0]!.cases[0]!.formatFailedRuns).toBe(0);
      expect(r.skills[0]!.verdict).toBe("confirmed");
    } finally {
      delete process.env.FAKE_FAIL_GRADERS;
    }
  });

  test("the Control's estimate counts the tags it recorded, not the staged copy's stripped files", () => {
    const e = estimateEvals({ ...opts(taggedPlugin()), control: true });
    const control = e.invocations.find((i) => i.arm === "control")!;
    expect(control.graders).toEqual({ Task: 1, Format: 0, untagged: 0 });
    expect(formatEstimate(e)).toContain("quality Control on m1: 1 case(s)");
    expect(formatEstimate(e)).toContain("1 Task, 0 Format grader(s)");
  });

  test("the estimate lists the tags", () => {
    const e = estimateEvals({ ...opts(taggedPlugin()) });
    expect(e.invocations[0]!.graders).toEqual({ Task: 1, Format: 1, untagged: 0 });
    expect(formatEstimate(e)).toContain("1 Task, 1 Format grader(s)");
  });
});

describe("EVAL-004", () => {
  const SKILL = "---\nname: fixture-skill\n---\nBody.\n";
  const prompt = (kind: string) => `---\ntags: [${kind}]\n---\nGo.\n`;
  const messages = (kind: string, grader: string) =>
    runRule(EVAL_004, skillFromFiles("fixture-skill", { "SKILL.md": SKILL, [`evals/${kind}/one/prompt.md`]: prompt(kind), [`evals/${kind}/one/graders/g.md`]: grader })).map((v) => v.message);

  test("it is an error since 0.8.0, after one Release as a warning (spec section 7, Rollout)", () => {
    expect(EVAL_004.severity).toBe("error");
    expect(EVAL_004.promotesIn).toBeUndefined();
    expect(EVAL_004.rationale).not.toContain("section 7.1");
    expect(EVAL_004.rationale).toContain("section 8.4");
  });

  test("a bad tag on a trigger grader says the tag must be Task or Format, not that a quality grader needs one", () => {
    expect(messages("trigger", "---\ntype: regex\npattern: x\ntag: Both\n---\n")).toEqual(["`tag` must be `Task` or `Format`"]);
    expect(messages("quality", "---\ntype: regex\npattern: x\ntag: Both\n---\n")).toEqual(["`tag` must be `Task` or `Format`"]);
    expect(messages("quality", "---\ntype: regex\npattern: x\n---\n")).toEqual(["a quality grader needs `tag: Task` or `tag: Format`"]);
    expect(messages("trigger", "---\ntype: regex\npattern: x\n---\n")).toEqual([]);
  });

  test("the tag values come from one constant", () => {
    expect([...GRADER_TAGS]).toEqual(["Task", "Format"]);
  });
});

test("harness eval --static runs free and passes on the repo", () => {
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "..", "src", "cli.ts"), "eval", "--static"]);
  expect(r.exitCode).toBe(0);
  expect(r.stdout.toString() + r.stderr.toString()).toContain("static Baseline");
});

test("harness eval --case narrows the estimate, and refuses an unknown case", () => {
  const cli = (...args: string[]) => Bun.spawnSync(["bun", join(import.meta.dir, "..", "src", "cli.ts"), "eval", "authoring", "--kind", "trigger", "--estimate", ...args]);
  const one = cli("--runs", "1", "--case", "check-by-path");
  expect(one.exitCode).toBe(0);
  expect(one.stdout.toString()).toContain("1 case(s) x 1 run(s) = 1 agent run(s)");
  const worst = cli("--case", "check-by-path");
  expect(worst.stdout.toString()).toContain("1 case(s) x 3 run(s), up to 5 on a mixed case = 5 agent run(s) at most");
  const haiku = cli("--case", "check-by-path", "--model", "haiku");
  expect(haiku.stdout.toString()).toContain("trigger on haiku: 1 case(s)");
  expect(cli("--model", "claude-haiku-5-5").exitCode).not.toBe(0);
  const none = cli("--case", "no-such-case");
  expect(none.exitCode).not.toBe(0);
  expect(none.stdout.toString() + none.stderr.toString()).toContain("No such case in the chosen skills: no-such-case");
});
