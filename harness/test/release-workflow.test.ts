import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { REPO_ROOT } from "../src/core/paths";
import { git } from "../src/release/plan";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

type Step = { name?: string; run?: string };
const workflow = Bun.YAML.parse(readFileSync(join(REPO_ROOT, ".github/workflows/release.yml"), "utf8")) as { jobs: { release: { steps: Step[] } } };
const SCRIPT = workflow.jobs.release.steps.find((s) => s.name === "Tag and publish")!.run!;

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
  return {
    repo,
    commitAgain: () => run("commit", "-q", "--allow-empty", "-m", "later"),
    published: () => (existsSync(join(state, "v0.2.0")) ? readFileSync(join(state, "v0.2.0"), "utf8") : undefined),
    creates: () => readFileSync(join(state, "calls"), "utf8").split("\n").filter((l) => l.startsWith("release create")),
    remoteTag: () => Bun.spawnSync(["git", "rev-parse", "-q", "--verify", "refs/tags/v0.2.0"], { cwd: origin }).stdout.toString().trim(),
    // The shell line that GitHub Actions uses for `shell: bash`.
    step: (fail = false) =>
      Bun.spawnSync(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", SCRIPT], {
        cwd: repo,
        env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, GH_STATE: state, GH_FAIL: fail ? "1" : "" },
      }).exitCode,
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
});
