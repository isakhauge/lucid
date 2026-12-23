import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { REPO_ROOT } from "../src/core/paths";
import { PACKAGE_NAME } from "../src/release/npm";
import { git } from "../src/release/plan";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

type Step = { name?: string; run?: string; if?: string; with?: Record<string, string> };
type Job = { steps: Step[]; permissions?: Record<string, string> };
const workflow = Bun.YAML.parse(readFileSync(join(REPO_ROOT, ".github/workflows/release.yml"), "utf8")) as { permissions: Record<string, string>; jobs: { release: Job; publish: Job } };
const SCRIPT = workflow.jobs.release.steps.find((s) => s.name === "Tag and publish")!.run!;
const CHECK = workflow.jobs.publish.steps.find((s) => s.name === "Check the version")!.run!;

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
function setup() {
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
  return {
    repo,
    commitAgain: () => run("commit", "-q", "--allow-empty", "-m", "later"),
    published: () => (existsSync(join(state, "v0.2.0")) ? readFileSync(join(state, "v0.2.0"), "utf8") : undefined),
    creates: () => readFileSync(join(state, "calls"), "utf8").split("\n").filter((l) => l.startsWith("release create")),
    remoteTag: () => Bun.spawnSync(["git", "rev-parse", "-q", "--verify", "refs/tags/v0.2.0"], { cwd: origin }).stdout.toString().trim(),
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

test("only the publish job may ask for an npm identity, and every step after the check waits for its answer", () => {
  const { release, publish } = workflow.jobs;
  expect(workflow.permissions).toEqual({ contents: "write" });
  expect(release.permissions).toBeUndefined();
  expect(publish.permissions).toEqual({ "id-token": "write", contents: "read" });
  expect(publish.steps[0]!.with!.ref).toStartWith("refs/tags/");
  expect(publish.steps.slice(2).map((step) => step.if)).toEqual(publish.steps.slice(2).map(() => "steps.check.outputs.publish == 'true'"));
  expect(publish.steps.at(-1)!.run).toBe("npm publish ./dist/npm");
});
