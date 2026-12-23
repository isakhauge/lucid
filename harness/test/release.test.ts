import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { COMMANDS } from "../src/commands";
import { REPO_ROOT } from "../src/core/paths";
import type { EvalReport } from "../src/eval/run";
import { parseCapabilities } from "../src/lint/taxonomy";
import { applyRelease, dropFromFrontDoor, retireCapability, setSkillVersion, writeChangelog } from "../src/release/apply";
import { bump, changelogSection, commitLevel, commitReason, diffLevel, git, planRelease, type SkillPlan, unreleasedLines } from "../src/release/plan";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

const P = "plugins/p";
const S = `${P}/skills`;

function skillMd(name: string, o: { version?: string; status?: string; deliverable?: string; successor?: string; requires?: string; body?: string } = {}) {
  const meta = [
    "  domain: d",
    `  deliverable: ${o.deliverable ?? "a thing"}`,
    `  version: ${o.version ?? "1.0.0"}`,
    `  status: ${o.status ?? "active"}`,
    ...(o.successor ? [`  successor: ${o.successor}`] : []),
    ...(o.requires ? [`  requires: ${o.requires}`] : []),
  ];
  return ["---", `name: ${name}`, "description: Does a thing. Use when testing.", "metadata:", ...meta, "---", o.body ?? "1. Do it.", ""].join("\n");
}

/** A repo at tag v0.2.0, then the commits of the next Release. */
function fixtureRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "release-"));
  tmp.push(root);
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const run = (...a: string[]) => expect(git(root, ...a).ok).toBe(true);
  const commit = (msg: string) => {
    run("add", "-A");
    run("commit", "-q", "-m", msg);
  };
  run("init", "-q", "-b", "main");
  run("config", "user.name", "Test");
  run("config", "user.email", "test@example.com");
  run("config", "core.autocrlf", "false");
  put(`${P}/.claude-plugin/plugin.json`, `${JSON.stringify({ name: "p", version: "0.2.0" }, null, 2)}\n`);
  put(".claude-plugin/marketplace.json", `${JSON.stringify({ name: "m", plugins: [{ name: "p", source: "./plugins/p" }] }, null, 2)}\n`);
  put("standard/README.md", "# Standard\n\nVersion: 0.1.0\n");
  put("taxonomy.yaml", ["domains:", "  - id: d", "    capabilities:", "      - name: old-skill", "        deliverable: a thing", "        status: active", "      - name: alpha-skill", "        deliverable: a thing", "        status: active", ""].join("\n"));
  put(`${S}/alpha-skill/SKILL.md`, skillMd("alpha-skill"));
  put(`${S}/beta-skill/SKILL.md`, skillMd("beta-skill", { version: "1.2.3" }));
  put(`${S}/gamma-skill/SKILL.md`, skillMd("gamma-skill", { version: "0.3.0" }));
  put(`${S}/still-skill/SKILL.md`, skillMd("still-skill"));
  // A Skill Brief fixture inside an eval case is not a skill of the Release.
  put(`${S}/still-skill/evals/trigger/one/skills/fixture-brief/SKILL.md`, skillMd("fixture-brief", { status: "scoped" }));
  put(`${S}/old-skill/SKILL.md`, skillMd("old-skill", { status: "deprecated", successor: "alpha-skill" }));
  put(`${S}/d/SKILL.md`, skillMd("d", { requires: "p:alpha-skill lucid:old-skill", body: "| when | skill |\n|---|---|\n| a | `lucid:alpha-skill` |\n| old | `lucid:old-skill` |\n" }));
  put("CHANGELOG.md", "# Changelog\n\n## 0.2.0 - 2026-01-01\n\n### Skills\n- alpha-skill: new at 1.0.0\n");
  commit("chore: start");
  run("tag", "v0.2.0");

  put(`${S}/alpha-skill/SKILL.md`, skillMd("alpha-skill", { body: "1. Do it well." }));
  commit("feat(alpha-skill): do it well");
  put(`${S}/beta-skill/SKILL.md`, skillMd("beta-skill", { version: "1.2.3", deliverable: "another thing" }));
  commit("fix(beta-skill): new deliverable");
  put(`${S}/gamma-skill/references/more.md`, "# More\n");
  commit("docs(gamma-skill): add a reference");
  put(`${S}/new-skill/SKILL.md`, skillMd("new-skill", { version: "0.1.0" }));
  commit("feat(new-skill): add");
  put("CHANGELOG.md", "# Changelog\n\n## Unreleased\n\n- Faster alpha.\n\n## 0.2.0 - 2026-01-01\n\n### Skills\n- alpha-skill: new at 1.0.0\n");
  commit("docs: note");
  return root;
}

/** Each fixture repo takes several git calls, which are slow on Windows. */
const SLOW = 60_000;

const NOW = new Date("2026-12-13T12:00:00Z");

const JUDGED = { mean: 0.9, ci95: [0.8, 1], mde: 0.2, n: 4, models: ["m"], recordedAt: "2026-12-13T00:00:00Z" };

/** A report on one skill, which by default passes every case and has no judged Baseline yet. */
const evalReport = (skill: string, over: Record<string, unknown> = {}) =>
  ({ skills: [{ skill, cases: [{ passed: true }], verdict: "no baseline", judged: JUDGED, ...over }] }) as unknown as EvalReport;

describe("bump levels", () => {
  test("Conventional Commits", () => {
    expect(commitLevel("feat(x): y", "")).toBe("minor");
    expect(commitLevel("fix(x): y", "")).toBe("patch");
    expect(commitLevel("feat(x)!: y", "")).toBe("major");
    expect(commitLevel("fix: y", "BREAKING CHANGE: z")).toBe("major");
    expect(commitLevel("whatever", "")).toBe("patch");
  });

  test("the diff", () => {
    const a = skillMd("x");
    expect(diffLevel(a, skillMd("x", { deliverable: "b" }), []).level).toBe("major");
    expect(diffLevel(a, a, ["references/r.md"]).level).toBe("minor");
    expect(diffLevel(a, skillMd("x", { body: "2. Other." }), []).level).toBe("patch");
    expect(diffLevel(a, a, []).level).toBe("none");
    expect(diffLevel(`${a}\n\n`, a.replace(/\n/g, "\r\n"), []).level).toBe("none");
  });

  test("bump", () => {
    expect(bump("1.2.3", "major")).toBe("2.0.0");
    expect(bump("1.2.3", "minor")).toBe("1.3.0");
    expect(bump("1.2.3", "patch")).toBe("1.2.4");
    expect(bump("1.2.3", "none")).toBe("1.2.3");
  });
});

describe("a dry run on a fixture repo", () => {
  const root = fixtureRepo();

  test("produces the expected bumps", () => {
    const plan = planRelease({ repoRoot: root, pluginDir: P, now: NOW });
    expect(plan.blocked).toEqual([]);
    expect(plan.since).toBe("v0.2.0");
    const by = Object.fromEntries(plan.skills.map((s) => [s.skill, s]));
    expect(by["alpha-skill"]).toMatchObject({ old: "1.0.0", next: "1.1.0", level: "minor" });
    expect(by["beta-skill"]).toMatchObject({ old: "1.2.3", next: "2.0.0", level: "major" });
    expect(by["gamma-skill"]).toMatchObject({ old: "0.3.0", next: "0.4.0", level: "minor" });
    expect(by["new-skill"]).toMatchObject({ isNew: true, next: "0.1.0" });
    expect(by["old-skill"]).toMatchObject({ remove: true, successor: "alpha-skill" });
    expect(by["still-skill"]).toBeUndefined();
    expect(by.d).toMatchObject({ old: "1.0.0", next: "1.0.1", level: "patch", reasons: ["drops old-skill"] });
    expect(plan.level).toBe("major");
    expect(plan.level).toBe("major");
    // Below 1.0.0, a MAJOR skill bump is a MINOR plugin bump.
    expect(plan.pluginNext).toBe("0.3.0");
  });

  test("produces the expected changelog section", () => {
    expect(changelogSection(planRelease({ repoRoot: root, pluginDir: P, now: NOW }))).toBe(
      [
        "## 0.3.0 - 2026-12-13",
        "",
        "### What changed",
        "- Faster alpha.",
        "",
        "### Skill versions",
        "- alpha-skill: 1.0.0 → 1.1.0 (minor: wording; feature)",
        "- beta-skill: 1.2.3 → 2.0.0 (major: the deliverable changed)",
        "- d: 1.0.0 → 1.0.1 (patch: drops old-skill)",
        "- gamma-skill: 0.3.0 → 0.4.0 (minor: new references/more.md)",
        "- new-skill: new at 0.1.0",
        "- old-skill: removed (deprecated; successor alpha-skill)",
        "",
        "### Standard",
        "- 0.1.0 (unchanged)",
        "",
      ].join("\n"),
    );
  });

  test("a version line says fix for a patch commit, and breaking for a breaking change below 1.0.0", () => {
    const plan = planRelease({ repoRoot: root, pluginDir: P, now: NOW });
    const line = (over: Partial<SkillPlan>) => changelogSection({ ...plan, skills: [{ ...plan.skills[0]!, ...over }] }).split("\n").find((l) => l.startsWith("- alpha-skill"));
    expect(line({ old: "0.4.0", next: "0.4.1", level: "patch", reasons: [commitReason("patch")] })).toBe("- alpha-skill: 0.4.0 → 0.4.1 (patch: fix)");
    expect(line({ old: "0.2.0", next: "0.3.0", level: "major", reasons: ["the deliverable changed"] })).toBe("- alpha-skill: 0.2.0 → 0.3.0 (breaking: the deliverable changed)");
    expect(line({ old: "1.2.0", next: "2.0.0", level: "major", reasons: ["the deliverable changed"] })).toBe("- alpha-skill: 1.2.0 → 2.0.0 (major: the deliverable changed)");
    expect(line({ old: "0.3.0", next: "1.0.0", level: "major", reasons: ["Evals pass: first Baseline"] })).toBe("- alpha-skill: 0.3.0 → 1.0.0 (major: Evals pass: first Baseline)");
  });

  test("an override comes after the notes, with its continuation lines", () => {
    const plan = { ...planRelease({ repoRoot: root, pluginDir: P, now: NOW }), unreleased: ["- Override beta-skill: the judge", "  misreads it.", "- Faster alpha,", "  by half."] };
    expect(changelogSection(plan)).toContain("### What changed\n- Faster alpha,\n  by half.\n- Override beta-skill: the judge\n  misreads it.\n\n### Skill versions");
  });

  test("a human raises a bump, never lowers it", () => {
    const plan = planRelease({ repoRoot: root, pluginDir: P, now: NOW, raise: { "alpha-skill": "major", "beta-skill": "patch" } });
    const by = Object.fromEntries(plan.skills.map((s) => [s.skill, s]));
    expect(by["alpha-skill"]!.next).toBe("2.0.0");
    expect(by["beta-skill"]!.next).toBe("2.0.0");
    expect(planRelease({ repoRoot: root, pluginDir: P, raise: { nope: "major" } }).blocked[0]).toContain("nope");
  });

  test("a passing Eval report takes a 0.x skill to 1.0.0", () => {
    const g = planRelease({ repoRoot: root, pluginDir: P, report: evalReport("gamma-skill") }).skills.find((s) => s.skill === "gamma-skill")!;
    expect(g).toMatchObject({ next: "1.0.0", level: "major", baseline: "judged" });
  });
});

describe("the first judged Baseline", () => {
  const release = (root: string, report: EvalReport) => {
    const plan = planRelease({ repoRoot: root, pluginDir: P, report, now: NOW });
    applyRelease(plan, { repoRoot: root, pluginDir: P, report, staticEntry: (s) => ({ hash: `h-${s}`, errors: 0, warnings: 0 }) });
    return plan;
  };
  const baselineOf = (root: string, skill: string) => JSON.parse(readFileSync(join(root, S, skill, "evals", "baseline.json"), "utf8"));

  // alpha is changed at 1.0.0, gamma is changed below 1.0.0, new-skill is new, and still-skill has no change at all.
  for (const skill of ["alpha-skill", "gamma-skill", "new-skill", "still-skill"])
    test(`a first passing report leaves one behind for ${skill}`, () => {
      const root = fixtureRepo();
      release(root, evalReport(skill));
      expect(baselineOf(root, skill)).toEqual({ static: { hash: `h-${skill}`, errors: 0, warnings: 0 }, judged: JUDGED });
    }, SLOW);

  test("an unchanged skill keeps its version when it gets one", () => {
    const root = fixtureRepo();
    const plan = release(root, evalReport("still-skill"));
    expect(plan.skills.find((x) => x.skill === "still-skill")).toMatchObject({ old: "1.0.0", next: "1.0.0", level: "none" });
    expect(changelogSection(plan)).toContain("- still-skill: 1.0.0 (unchanged; first Baseline)");
  }, SLOW);

  test("a failed case, or no case at all, leaves none", () => {
    for (const cases of [[{ passed: true }, { passed: false }], []]) {
      const root = fixtureRepo();
      release(root, evalReport("alpha-skill", { cases }));
      expect(baselineOf(root, "alpha-skill").judged).toBeUndefined();
    }
  }, SLOW);

  test("a drop against an existing one does not replace it", () => {
    const root = fixtureRepo();
    const old = { ...JUDGED, mean: 1 };
    mkdirSync(join(root, S, "alpha-skill", "evals"), { recursive: true });
    writeFileSync(join(root, S, "alpha-skill", "evals", "baseline.json"), JSON.stringify({ judged: old }));
    release(root, evalReport("alpha-skill", { verdict: "inconclusive" }));
    expect(baselineOf(root, "alpha-skill").judged).toEqual(old);
  }, SLOW);

  test("release refuses a report in which an Eval run failed", async () => {
    const dir = mkdtempSync(join(tmpdir(), "release-report-"));
    tmp.push(dir);
    const file = join(dir, "report.json");
    writeFileSync(file, JSON.stringify({ partial: false, skills: [], invocations: [{ kind: "quality", model: "sonnet", arm: "skill", status: "failed" }] }));
    const r = await COMMANDS.find((c) => c.path.join(" ") === "release")!.run(["--dry-run", "--report", file]);
    expect(r).toMatchObject({ ok: false });
    expect(r.message).toContain("quality on sonnet");
  });
});

test("release refuses a report of one kind of case", async () => {
  const dir = mkdtempSync(join(tmpdir(), "release-report-"));
  tmp.push(dir);
  const file = join(dir, "report.json");
  writeFileSync(file, JSON.stringify({ partial: false, kinds: ["trigger"], skills: [], invocations: [] }));
  const r = await COMMANDS.find((c) => c.path.join(" ") === "release")!.run(["--dry-run", "--report", file]);
  expect(r).toMatchObject({ ok: false });
  expect(r.message).toContain("no quality cases");
});

describe("blocks", () => {
  test("a confirmed regression blocks until an override line", () => {
    const root = fixtureRepo();
    const report = { skills: [{ skill: "beta-skill", cases: [{ passed: false }], verdict: "confirmed" }] } as unknown as EvalReport;
    expect(planRelease({ repoRoot: root, pluginDir: P, report }).blocked.join()).toContain("beta-skill has a confirmed regression");
    const cl = join(root, "CHANGELOG.md");
    writeFileSync(cl, readFileSync(cl, "utf8").replace("- Faster alpha.", "- Faster alpha.\n- Override beta-skill: the judge misreads the new format."));
    expect(planRelease({ repoRoot: root, pluginDir: P, report }).blocked).toEqual([]);
  }, SLOW);

  test("a Release with no note blocks, and an override alone is no note", () => {
    const root = fixtureRepo();
    const cl = join(root, "CHANGELOG.md");
    const text = readFileSync(cl, "utf8");
    for (const lines of ["", "### Notes\n", "- Override beta-skill: the judge\n  misreads it.\n"]) {
      writeFileSync(cl, text.replace("- Faster alpha.\n", lines));
      expect(planRelease({ repoRoot: root, pluginDir: P }).blocked.join()).toContain("no note");
    }
  }, SLOW);

  test("a scoped or migrating skill blocks", () => {
    const root = fixtureRepo();
    writeFileSync(join(root, S, "new-skill", "SKILL.md"), skillMd("new-skill", { status: "scoped" }));
    expect(planRelease({ repoRoot: root, pluginDir: P }).blocked.join()).toContain("new-skill is scoped");
  }, SLOW);

  test("a renamed plugin folder keeps each skill's lineage, and a 0.x skill's breaking change bumps MINOR", () => {
    const root = fixtureRepo();
    git(root, "mv", P, "plugins/q");
    git(root, "commit", "-q", "-m", "refactor: rename the plugin");
    const plan = planRelease({ repoRoot: root, pluginDir: "plugins/q", now: NOW });
    const by = Object.fromEntries(plan.skills.map((s) => [s.skill, s]));
    expect(by["alpha-skill"]).toMatchObject({ isNew: false, old: "1.0.0", next: "1.1.0" });
    expect(by["new-skill"]).toMatchObject({ isNew: true });
    expect(bump("0.3.0", "minor")).toBe("0.4.0");
  }, SLOW);

  test("a new skill alone is a MINOR Release", () => {
    const root = fixtureRepo();
    git(root, "tag", "v1.0.0");
    rmSync(join(root, S, "old-skill"), { recursive: true });
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "chore: drop");
    git(root, "tag", "v1.0.1");
    mkdirSync(join(root, S, "fresh-skill"));
    writeFileSync(join(root, S, "fresh-skill", "SKILL.md"), skillMd("fresh-skill", { version: "0.1.0" }));
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "feat(fresh-skill): add");
    const plan = planRelease({ repoRoot: root, pluginDir: P });
    expect(plan.skills.map((s) => s.skill)).toEqual(["fresh-skill"]);
    expect(plan).toMatchObject({ level: "minor", pluginNext: "0.3.0" });
  }, SLOW);

  test("nothing to release", () => {
    const root = fixtureRepo();
    git(root, "tag", "v1.0.0");
    // old-skill is still deprecated at v1.0.0, so it alone makes the Release.
    rmSync(join(root, S, "old-skill"), { recursive: true });
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "chore: drop");
    git(root, "tag", "v1.0.1");
    expect(planRelease({ repoRoot: root, pluginDir: P }).blocked).toEqual(["nothing to release since v1.0.1"]);
  }, SLOW);
});

describe("applyRelease", () => {
  test("writes versions, manifests, CHANGELOG.md, Baselines and removals", () => {
    const root = fixtureRepo();
    const plan = planRelease({ repoRoot: root, pluginDir: P, now: NOW });
    const changed = applyRelease(plan, { repoRoot: root, pluginDir: P, staticEntry: (s) => ({ hash: `h-${s}`, errors: 0, warnings: 1 }) });
    const read = (p: string) => readFileSync(join(root, p), "utf8");
    expect(read(`${S}/beta-skill/SKILL.md`)).toContain("version: 2.0.0");
    expect(read(`${S}/still-skill/SKILL.md`)).toContain("version: 1.0.0");
    expect(JSON.parse(read(`${P}/.claude-plugin/plugin.json`)).version).toBe("0.3.0");
    expect(JSON.parse(read(".claude-plugin/marketplace.json")).plugins[0].version).toBe("0.3.0");
    const cl = read("CHANGELOG.md");
    expect(cl).not.toContain("## Unreleased");
    expect(cl.indexOf("## 0.3.0")).toBeLessThan(cl.indexOf("## 0.2.0"));
    expect(JSON.parse(read(`${S}/alpha-skill/evals/baseline.json`)).static).toEqual({ hash: "h-alpha-skill", errors: 0, warnings: 1 });
    expect(existsSync(join(root, S, "old-skill"))).toBe(false);
    expect(read("taxonomy.yaml")).toContain("      - name: old-skill\n        deliverable: a thing\n        status: retired\n        successor: alpha-skill");
    const fd = read(`${S}/d/SKILL.md`);
    expect(fd).not.toContain("old-skill");
    expect(fd).toContain("lucid:alpha-skill");
    expect(fd).toContain("version: 1.0.1");
    expect(changed).toContain("CHANGELOG.md");
  }, SLOW);

  test("retires each active capability of the real taxonomy.yaml, and it stays valid", () => {
    const text = readFileSync(join(REPO_ROOT, "taxonomy.yaml"), "utf8").replace(/\r\n/g, "\n");
    const domains = Object.keys((Bun.YAML.parse(text) as { capabilities: object }).capabilities).map((id) => ({ id, doors: [] }));
    const all = (t: string) => {
      const { capabilities, errors } = parseCapabilities(t, domains);
      expect(errors).toEqual([]);
      return [...capabilities!.values()].flat();
    };
    const before = all(text);
    for (const c of before)
      expect(all(retireCapability(text, c.name, "none"))).toEqual(before.map((x) => (x.name === c.name ? { ...x, status: "retired", successor: "none" } : x)));
  });

  test("helpers", () => {
    expect(setSkillVersion(skillMd("x"), "3.0.0")).toContain("  version: 3.0.0");
    expect(writeChangelog(undefined, "## 1.0.0 - d\n")).toBe("# Changelog\n\n## 1.0.0 - d\n");
    expect(unreleasedLines("# C\n\n## Unreleased\n\n- a\n- b\n\n## 1.0.0\n- c\n")).toEqual(["- a", "- b"]);
    expect(dropFromFrontDoor("requires: lucid:a lucid:b\n| x | `lucid:b` |\n", "b")).toBe("requires: lucid:a\n");
    expect(retireCapability("      - name: z\n        status: active\n", "y", "none")).toBe("      - name: z\n        status: active\n");
  });
});

describe("the release command, in a copy of this repo", () => {
  /** This repo's tracked files at their version tag, then a commit that a Release can ship. Quality cases stay out: they are half of the files, which are slow to copy on Windows, and the Linter does not need them. */
  function copyOfRepo(): { root: string; release: (...args: string[]) => { ok: boolean; out: string }; edit: (path: string, change: (text: string) => string) => void; commit: (msg: string) => void } {
    const root = mkdtempSync(join(tmpdir(), "release-repo-"));
    tmp.push(root);
    for (const f of git(REPO_ROOT, "ls-files", "-z").out.split("\0").filter((f) => f && !f.includes("/evals/quality/"))) {
      if (!existsSync(join(REPO_ROOT, f))) continue;
      mkdirSync(dirname(join(root, f)), { recursive: true });
      cpSync(join(REPO_ROOT, f), join(root, f));
    }
    const run = (...a: string[]) => expect(git(root, ...a), a.join(" ")).toMatchObject({ ok: true });
    const commit = (msg: string) => {
      run("add", "-A");
      run("commit", "-q", "-m", msg);
    };
    const edit = (path: string, change: (text: string) => string) => writeFileSync(join(root, path), change(readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n")));
    run("init", "-q", "-b", "main");
    run("config", "user.name", "Test");
    run("config", "user.email", "test@example.com");
    run("config", "core.autocrlf", "false");
    // A skill that is already deprecated at the last Release: the next one removes it.
    edit(SKILL, (t) => t.replace(/^  status: active$/m, "  status: deprecated\n  successor: thinking-critique-idea"));
    commit("chore: start");
    run("tag", `v${JSON.parse(readFileSync(join(root, "plugins/lucid/.claude-plugin/plugin.json"), "utf8")).version}`);
    edit("CHANGELOG.md", (t) => t.replace("# Changelog\n", "# Changelog\n\n## Unreleased\n\n- Premortems are gone.\n"));
    commit("docs: note");
    const release = (...args: string[]) => {
      const r = Bun.spawnSync(["bun", join(root, "harness", "src", "cli.ts"), "release", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
      return { ok: r.exitCode === 0, out: r.stdout.toString() + r.stderr.toString() };
    };
    return { root, release, edit, commit };
  }
  const SKILL = "plugins/lucid/skills/thinking-premortem-plan/SKILL.md";
  const state = (root: string) => ["HEAD", "--abbrev-ref HEAD"].map((a) => git(root, "rev-parse", ...a.split(" ")).out).concat(git(root, "status", "--porcelain").out, git(root, "branch", "--list").out);

  // One copy for the three tests, in this order: each failed Release must leave it fit for the next one.
  let repo: ReturnType<typeof copyOfRepo>;
  beforeAll(() => {
    repo = copyOfRepo();
  }, SLOW);

  test("a Release that fails lint leaves the checkout as it was", () => {
    const { root, release, edit, commit } = repo;
    // A lint error that the Release does not repair.
    edit("layers.yaml", (t) => `${t}- id: broken\n`);
    commit("chore: break the Layer Registry");
    const before = state(root);
    const r = release("--no-pr");
    expect(r.ok).toBe(false);
    expect(r.out).toContain("fails lint");
    expect(r.out).toContain("`broken`");
    expect(state(root)).toEqual(before);
    git(root, "reset", "--hard", "HEAD~1");
  }, SLOW);

  test("a Release whose push fails leaves a detached HEAD as it was", () => {
    const { root, release } = repo;
    git(root, "checkout", "-q", "--detach");
    const before = state(root);
    // The copy has no remote.
    const r = release();
    expect(r.ok).toBe(false);
    expect(r.out).toContain("push failed");
    expect(state(root)).toEqual(before);
    git(root, "checkout", "-q", "main");
  }, SLOW);

  test("after them, a Release that retires a skill passes lint and is committed", () => {
    const { root, release } = repo;
    const r = release("--no-pr");
    expect(r.out).toContain("Committed v");
    expect(r.ok).toBe(true);
    expect(git(root, "status", "--porcelain").out).toBe("");
    expect(existsSync(join(root, SKILL))).toBe(false);
    expect(readFileSync(join(root, "taxonomy.yaml"), "utf8")).toMatch(/- name: thinking-premortem-plan\n(      .*\n)*      status: retired\n      successor: thinking-critique-idea\n/);
  }, SLOW);
});
