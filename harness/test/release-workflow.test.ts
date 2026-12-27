import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { REPO_ROOT } from "../src/core/paths";
import { PACKAGE_NAME } from "../src/release/npm";
import { git } from "../src/release/plan";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

type Step = { name?: string; run?: string; uses?: string; if?: string; with?: Record<string, string> };
type Job = { "runs-on"?: string; steps: Step[]; permissions?: Record<string, string>; needs?: string | string[]; if?: string; environment?: unknown };
const TEXT = readFileSync(join(REPO_ROOT, ".github/workflows/release.yml"), "utf8");
const workflow = Bun.YAML.parse(TEXT) as { permissions: Record<string, string>; jobs: { release: Job; build: Job; publish: Job } };
const ACTION_TEXT = readFileSync(join(REPO_ROOT, ".github/actions/build-package/action.yml"), "utf8");
const action = Bun.YAML.parse(ACTION_TEXT) as { runs: { steps: Step[] } };
const PACKAGE_TEXT = readFileSync(join(REPO_ROOT, ".github/workflows/package.yml"), "utf8");
const onPullRequest = Bun.YAML.parse(PACKAGE_TEXT) as { on: Record<string, unknown>; permissions: Record<string, string>; jobs: Record<string, Job> };
const BUILD_ACTION = "./.github/actions/build-package";
const SCRIPT = workflow.jobs.release.steps.find((s) => s.name === "Tag and publish")!.run!;
const CHECK = workflow.jobs.build.steps.find((s) => s.name === "Check the version")!.run!;

/** Stands in for `gh`: a published Release is a file in $GH_STATE, and $GH_FAIL makes `create` fail. */
const FAKE_GH = `#!/usr/bin/env bash
echo "$*" >> "$GH_STATE/calls"
case "$1 $2" in
  "release view") [ -f "$GH_STATE/$3" ] || { echo "release not found" >&2; exit 1; } ;;
  "release create")
    [ -z "$GH_FAIL" ] || { echo "HTTP 502" >&2; exit 1; }
    while [ $# -gt 0 ]; do [ "$1" = --notes-file ] && notes=$2; [ "$1" = release ] && tag=$3; shift; done
    cp "$notes" "$GH_STATE/$tag" ;;
  *) echo "unexpected: gh $*" >&2; exit 1 ;;
esac
`;

/** Stands in for `curl`: writes its arguments to $CURL_CALLS and answers with the status $NPM_STATUS, or fails without one. */
const FAKE_CURL = `#!/usr/bin/env bash
echo "$*" >> "$CURL_CALLS"
[ -n "$NPM_STATUS" ] || { echo "curl: (6) Could not resolve host" >&2; exit 6; }
printf %s "$NPM_STATUS"
`;

/** A checkout of a merged Release 0.2.0 with its remote, and a way to run the workflow's step in it. */
function setup(files: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), "release-workflow-"));
  tmp.push(root);
  const [origin, repo, bin, state] = ["origin.git", "repo", "bin", "state"].map((d) => join(root, d)) as [string, string, string, string];
  for (const d of [repo, bin, state]) mkdirSync(d);
  const run = (...a: string[]) => expect(git(repo, ...a).ok).toBe(true);
  expect(git(root, "init", "-q", "--bare", origin).ok).toBe(true);
  run("init", "-q", "-b", "main");
  run("config", "user.name", "Test");
  run("config", "user.email", "test@example.com");
  run("remote", "add", "origin", origin);
  const plugin = join(repo, "plugins/lucid/.claude-plugin/plugin.json");
  mkdirSync(dirname(plugin), { recursive: true });
  writeFileSync(plugin, JSON.stringify({ version: "0.2.0" }));
  writeFileSync(join(repo, "CHANGELOG.md"), "# Changelog\n\n## 0.2.0 - 2026-01-02\n\n- second\n\n## 0.1.0 - 2026-01-01\n\n- first\n");
  for (const [path, text] of Object.entries(files)) writeFileSync(join(repo, path), text);
  run("add", "-A");
  run("commit", "-q", "-m", "release: v0.2.0");
  const gh = join(bin, "gh");
  writeFileSync(gh, FAKE_GH);
  chmodSync(gh, 0o755);
  writeFileSync(join(bin, "curl"), FAKE_CURL);
  chmodSync(join(bin, "curl"), 0o755);
  const output = join(root, "output");
  const calls = join(root, "curl-calls");
  const shell = (script: string, env: Record<string, string>) => {
    writeFileSync(output, "");
    // The shell line that GitHub Actions uses for `shell: bash`.
    const r = Bun.spawnSync(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", script], {
      cwd: repo,
      env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, GH_STATE: state, GITHUB_OUTPUT: output, CURL_CALLS: calls, ...env },
    });
    return { code: r.exitCode, said: r.stdout.toString() + r.stderr.toString(), output: readFileSync(output, "utf8") };
  };
  const write = (path: string, text: string) => writeFileSync(join(repo, path), text);
  return {
    repo,
    /** Commits these files, and gives the commit. */
    commit: (files: Record<string, string>) => {
      for (const [path, text] of Object.entries(files)) write(path, text);
      run("add", "-A");
      run("commit", "-q", "-m", "some files");
      return git(repo, "rev-parse", "HEAD").out.trim();
    },
    /** Commits these files on a branch, and merges it as GitHub's merge button does. Gives the merge. */
    merge: (files: Record<string, string>) => {
      run("switch", "-q", "-c", "work");
      for (const [path, text] of Object.entries(files)) {
        write(path, text);
        run("add", "-A");
        run("commit", "-q", "-m", path);
      }
      run("switch", "-q", "main");
      run("merge", "-q", "--no-ff", "-m", "merge", "work");
      run("branch", "-D", "work");
      return git(repo, "rev-parse", "HEAD").out.trim();
    },
    head: () => git(repo, "rev-parse", "HEAD").out.trim(),
    commitAgain: () => run("commit", "-q", "--allow-empty", "-m", "later"),
    published: () => (existsSync(join(state, "v0.2.0")) ? readFileSync(join(state, "v0.2.0"), "utf8") : undefined),
    creates: () => readFileSync(join(state, "calls"), "utf8").split("\n").filter((l) => l.startsWith("release create")),
    remoteTag: (tag = "v0.2.0") => Bun.spawnSync(["git", "rev-parse", "-q", "--verify", `refs/tags/${tag}`], { cwd: origin }).stdout.toString().trim(),
    step: (fail = false) => shell(SCRIPT, { GH_FAIL: fail ? "1" : "" }).code,
    output: () => readFileSync(output, "utf8"),
    check: (tag: string, status: string) => shell(CHECK, { TAG: tag, NPM_STATUS: status }),
    asked: () => (existsSync(calls) ? readFileSync(calls, "utf8") : ""),
  };
}

// The workflow runs on Ubuntu only.
describe.skipIf(process.platform === "win32")("the release workflow", () => {
  test("a rerun after a failed publish creates the missing Release from the tag that exists", () => {
    const r = setup();
    expect(r.step(true)).not.toBe(0);
    const tag = r.remoteTag();
    expect(tag).not.toBe("");
    expect(r.published()).toBeUndefined();
    r.commitAgain();
    expect(r.step()).toBe(0);
    expect(r.published()).toBe("\n- second\n\n");
    expect(r.remoteTag()).toBe(tag);
  });

  const PLUGIN_JSON = "plugins/lucid/.claude-plugin/plugin.json";
  const section = (version: string) => `## ${version} - 2026-01-03\n\n- notes of ${version}\n\n`;

  test("a run that comes late tags the commit that changed the version, not its own", () => {
    const r = setup();
    const release = r.head();
    r.commit({ "later.txt": "after the Release\n", "CHANGELOG.md": `# Changelog\n\n## Unreleased\n\n- later\n\n${section("0.2.0")}` });
    expect(r.step()).toBe(0);
    expect(r.remoteTag()).toBe(release);
    expect(r.published()).toContain("- notes of 0.2.0");
  });

  test("for a merged Release PR that is the merge, also when its commits changed the files one by one", () => {
    const r = setup();
    const merge = r.merge({ [PLUGIN_JSON]: JSON.stringify({ version: "0.3.0" }), "CHANGELOG.md": `# Changelog\n\n${section("0.3.0")}` });
    r.merge({ "later.txt": "x\n" });
    expect(r.step()).toBe(0);
    expect(r.remoteTag("v0.3.0")).toBe(merge);
  });

  test("a change of plugin.json that leaves the version alone is not the Release", () => {
    const text = (about: string) => JSON.stringify({ version: "0.2.0", description: about }, null, 2);
    const r = setup({ [PLUGIN_JSON]: text("old") });
    const release = r.head();
    r.commit({ [PLUGIN_JSON]: text("new") });
    expect(r.step()).toBe(0);
    expect(r.remoteTag()).toBe(release);
  });

  test("the first Release keeps its version, so its commit is the one that added the section", () => {
    const r = setup({ "CHANGELOG.md": "# Changelog\n\n## Unreleased\n\n- first\n" });
    r.commit({ "work.txt": "x\n" });
    const release = r.commit({ "CHANGELOG.md": `# Changelog\n\n${section("0.2.0")}` });
    r.commit({ "later.txt": "x\n" });
    expect(r.step()).toBe(0);
    expect(r.remoteTag()).toBe(release);
  });

  test("a rerun after a complete Release changes nothing", () => {
    const r = setup();
    expect(r.step()).toBe(0);
    const tag = r.remoteTag();
    r.commitAgain();
    expect(r.step()).toBe(0);
    expect(r.creates()).toHaveLength(1);
    expect(r.remoteTag()).toBe(tag);
  });

  test("a Release attaches no files", () => {
    const r = setup();
    expect(r.step()).toBe(0);
    expect(r.creates()).toEqual(["release create v0.2.0 --verify-tag --title v0.2.0 --notes-file notes.md"]);
  });

  test("the publish job gets the tag from a new Release, and from one that exists already", () => {
    const r = setup();
    for (const _ of ["new", "existing"]) {
      expect(r.step()).toBe(0);
      expect(r.output()).toBe("tag=v0.2.0\n");
    }
  });

  test("a version that npm does not have is published", () => {
    const r = setup();
    expect(r.check("v0.2.0", "404")).toMatchObject({ code: 0, output: "publish=true\n" });
    expect(r.asked()).toContain(`https://registry.npmjs.org/${PACKAGE_NAME}/0.2.0\n`);
  });

  test("a version that npm has is not published again, and the run stays green", () => {
    const { code, said, output } = setup().check("v0.2.0", "200");
    expect({ code, output }).toEqual({ code: 0, output: "" });
    expect(said).toContain("lucid-skills 0.2.0 is on npm: nothing to do.");
  });

  test("any other answer of npm, or none, fails and publishes nothing", () => {
    const r = setup();
    for (const status of ["500", "429", "403", ""]) {
      const { code, output } = r.check("v0.2.0", status);
      expect(code).not.toBe(0);
      expect(output).toBe("");
    }
  });

  test("a tag that is not the version of plugin.json fails before npm is asked", () => {
    const r = setup();
    const { code, said, output } = r.check("v0.3.0", "404");
    expect({ code, output }).toEqual({ code: 1, output: "" });
    expect(said).toContain("The tag is v0.3.0, but plugin.json has version 0.2.0.");
    expect(r.asked()).toBe("");
  });
});

describe("the jobs", () => {
  const { release, build, publish } = workflow.jobs;
  const all = Object.values(workflow.jobs) as Job[];

  test("only the publish job may ask for an npm identity, and only the release job may write", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(release.permissions).toEqual({ contents: "write" });
    expect(build.permissions).toEqual({ contents: "read" });
    expect(publish.permissions).toEqual({ "id-token": "write" });
  });

  test("the publish job runs nothing of the repo and installs nothing: it takes the package that the build job tested", () => {
    expect(publish.steps.map((s) => s.uses?.split("@")[0] ?? s.name)).toEqual(["actions/download-artifact", "actions/setup-node", "Publish to npm"]);
    expect(publish.needs).toEqual(["release", "build"]);
    expect(publish.if).toContain("needs.build.outputs.publish == 'true'");
    expect(publish.steps.at(-1)!.run).toContain('npm publish --ignore-scripts "./$PACKAGE"');
  });

  test("the build job takes the tag, and every step after the check waits for its answer", () => {
    expect(build.steps[0]!.with!.ref).toStartWith("refs/tags/");
    const after = build.steps.slice(build.steps.findIndex((s) => s.name === "Check the version") + 1);
    expect(after.map((s) => s.if)).toEqual(after.map(() => "steps.check.outputs.publish == 'true'"));
    expect(after.map((s) => s.uses)).toEqual([BUILD_ACTION]);
    const steps = action.runs.steps;
    expect(steps.filter((s) => s.if)).toEqual([]);
    const runs = steps.flatMap((s) => s.run ?? []).join("\n");
    for (const check of ["bun run check", "bun run test", "bun run harness lint", "bun run npm:build", "npm pack"]) expect(runs).toContain(check);
    expect(steps.at(-1)!.with!.name).toBe(publish.steps[0]!.with!.name!);
  });

  test("every pull request runs the same action on the same runner, and can publish nothing", () => {
    expect(onPullRequest.on).toEqual({ pull_request: null });
    expect(onPullRequest.permissions).toEqual({ contents: "read" });
    const [job, ...others] = Object.values(onPullRequest.jobs) as [Job, ...Job[]];
    expect(others).toEqual([]);
    expect(job.permissions).toBeUndefined();
    expect(job.if).toBeUndefined();
    expect(job["runs-on"]).toBe(build["runs-on"]!);
    // Before the action, only the checkout: a tool that is installed here but not in a release would hide a failure.
    expect(job.steps.slice(0, 2).map((s) => s.uses?.split("@")[0])).toEqual(["actions/checkout", BUILD_ACTION]);
    expect(job.steps[1]!.if).toBeUndefined();
    // The same version of the action that takes the package.
    expect(job.steps[2]!.uses).toBe(publish.steps[0]!.uses!);
  });

  test("every action is pinned to a commit, and every tool to a version", () => {
    for (const text of [TEXT, ACTION_TEXT, PACKAGE_TEXT]) {
      const uses = [...text.matchAll(/^\s*(?:- )?uses: (.*)$/gm)].map((m) => m[1]!).filter((one) => one !== BUILD_ACTION);
      expect(uses).not.toEqual([]);
      for (const one of uses) expect(one).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    }
    const versions = { "oven-sh/setup-bun": new Set<string>(), "actions/setup-node": new Set<string>() };
    for (const step of [...all, ...Object.values(onPullRequest.jobs)].flatMap((j) => j.steps).concat(action.runs.steps)) {
      if (step.uses?.startsWith("oven-sh/setup-bun@")) versions["oven-sh/setup-bun"].add(String(step.with!["bun-version"]));
      if (step.uses?.startsWith("actions/setup-node@")) versions["actions/setup-node"].add(String(step.with!["node-version"]));
    }
    // One version each, so the package is packed and published with the same npm.
    for (const found of Object.values(versions)) expect([...found]).toEqual([expect.stringMatching(/^\d+\.\d+\.\d+$/)]);
  });

  test("npm trusts the name of this file and no environment, so neither changes", () => {
    for (const job of all) expect(job.environment).toBeUndefined();
  });
});
