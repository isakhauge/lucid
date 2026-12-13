import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { loadConfig } from "../src/core/config";
import { checkStatic, contentHash, judgedEntry, verdict } from "../src/eval/baseline";
import { estimateEvals, formatEstimate, formatEvalReport, grants, runEvals } from "../src/eval/run";
import { stage, tagsOf, withTags } from "../src/eval/stage";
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

describe("tool grants", () => {
  test("Write and Edit always, and Bash and the web tools only when a case lists them", () => {
    expect(grants([{ tools: ["Read"] }])).toEqual(["Write", "Edit"]);
    expect(grants([{ tools: ["Read"] }, { tools: ["WebFetch", "Bash"] }])).toEqual(["Write", "Edit", "Bash", "WebFetch"]);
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
      { model: "m1", kind: "trigger", cases: 2, agentRuns: 6 },
      { model: "m2", kind: "trigger", cases: 2, agentRuns: 6 },
      { model: "m1", kind: "quality", cases: 1, agentRuns: 3 },
    ]);
    expect(e.agentRuns).toBe(15);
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

test("harness eval --static runs free and passes on the repo", () => {
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "..", "src", "cli.ts"), "eval", "--static"]);
  expect(r.exitCode).toBe(0);
  expect(r.stdout.toString() + r.stderr.toString()).toContain("static Baseline");
});
