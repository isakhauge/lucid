// The git steps of a toss, on real repos in temporary folders. An agent carries them out from the text of
// git-arrange-checkouts and workspace-toss-version, so this does not prove that it does. It proves what those texts rely
// on: what git refuses, what it deletes without a warning, and that a tossed version comes back complete.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SKILLS_DIR } from "../src/core/paths";

const body = (skill: string) => readFileSync(join(SKILLS_DIR, skill, "SKILL.md"), "utf8");
const home = mkdtempSync(join(tmpdir(), "toss-"));
afterAll(() => rmSync(home, { recursive: true, force: true }));
writeFileSync(join(home, "gitconfig"), "[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n");

const run = (at: string, ...args: string[]) => {
  // Without the git variables of a hook that runs this test, which would point git at another repo.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")));
  const { status, stdout, stderr } = spawnSync("git", args, { cwd: at, encoding: "utf8", env: { ...env, GIT_CONFIG_GLOBAL: join(home, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1" } });
  return { ok: status === 0, out: stdout.trimEnd(), err: stderr };
};
const git = (at: string, ...args: string[]) => {
  const { ok, out, err } = run(at, ...args);
  if (!ok) throw new Error(`git ${args.join(" ")}: ${err}`);
  return out;
};

/** The commands that the skill gives, so that a change of its text changes what runs here. */
const command = (start: string) => {
  const found = [...body("git-arrange-checkouts").matchAll(/`git ([^`]+)`/g)].map((one) => one[1]!).find((one) => one.startsWith(start));
  if (!found) throw new Error(`git-arrange-checkouts no longer names git ${start}`);
  return found.split(" ");
};
const LOOK = command("status --porcelain");
const HIDDEN = command("ls-files -v");
const REMOVE = command("worktree remove");

let count = 0;
/** A repo, and a version in a worktree on a branch that is not merged, with one commit of its own. */
function version(hook?: string) {
  const at = join(home, String(++count));
  const shop = join(at, "shop");
  const tree = join(at, "mission", "shop");
  mkdirSync(shop, { recursive: true });
  git(shop, "init", "-q");
  writeFileSync(join(shop, ".gitignore"), ".env\ncache/\n");
  writeFileSync(join(shop, "page.js"), "one\n");
  if (hook) {
    mkdirSync(join(shop, "checks"));
    writeFileSync(join(shop, "checks", "pre-commit"), hook);
    chmodSync(join(shop, "checks", "pre-commit"), 0o755);
  }
  git(shop, "add", "-A");
  git(shop, "commit", "-qm", "Start");
  git(shop, "worktree", "add", "-q", "-b", "late-orders-a", tree);
  writeFileSync(join(tree, "page.js"), "two\n");
  git(tree, "commit", "-qam", "Mark late orders");
  if (hook) git(shop, "config", "core.hooksPath", "checks");
  return { shop, tree, remove: () => run(shop, ...REMOVE, tree) };
}
const unmerged = (shop: string) => git(shop, "branch", "--no-merged", "main", "--format=%(refname:short)");

describe("uncommitted work", () => {
  test("git refuses the removal, and after a commit it removes the worktree, keeps the branch and changes no checkout", () => {
    const { shop, tree, remove } = version();
    writeFileSync(join(tree, "page.js"), "three\n");
    writeFileSync(join(tree, "new.js"), "new\n");
    expect(remove().ok).toBe(false);
    expect(readFileSync(join(tree, "new.js"), "utf8")).toBe("new\n");

    git(tree, "add", "page.js", "new.js");
    git(tree, "commit", "-qm", "Keep unfinished work");
    expect(git(tree, ...LOOK)).toBe("");
    expect(remove().ok).toBe(true);
    expect(existsSync(tree)).toBe(false);
    expect(unmerged(shop)).toBe("late-orders-a");
    expect([git(shop, "branch", "--show-current"), git(shop, ...LOOK), readFileSync(join(shop, "page.js"), "utf8").trim()]).toEqual(["main", "", "one"]);
  });

  test("the look finds a new file also where the user's settings hide it and git would delete it", () => {
    const { shop, tree, remove } = version();
    git(shop, "config", "status.showUntrackedFiles", "no");
    writeFileSync(join(tree, "new.js"), "new\n");
    expect(git(tree, "status", "--porcelain")).toBe("");
    expect(git(tree, ...LOOK)).toBe("?? new.js");
    expect(remove().ok).toBe(true);
    expect(existsSync(join(tree, "new.js"))).toBe(false);
  });
});

describe("an ignored .env", () => {
  test("only the look names it: git status is clean, the commit leaves it out, and the removal deletes it without a word", () => {
    const { shop, tree, remove } = version();
    writeFileSync(join(tree, ".env"), "PORT=4100\n");
    git(tree, "add", "-A");
    expect(git(tree, "status", "--porcelain")).toBe("");
    expect(git(tree, ...LOOK)).toBe("!! .env");
    const { ok, out, err } = remove();
    expect([ok, out, err]).toEqual([true, "", ""]);
    expect(existsSync(join(tree, ".env"))).toBe(false);
    expect(git(shop, "ls-tree", "-r", "--name-only", "late-orders-a")).not.toContain(".env");
  });

  test("the skill takes the wish to set a version aside for no yes to it", () => {
    expect(body("workspace-toss-version")).toContain("the wish to set it aside is no such yes");
    expect(body("git-arrange-checkouts")).toContain("A yes to the removal alone is not enough");
  });
});

describe("a refused commit check", () => {
  test("nothing is committed or lost, and git refuses the removal, so the worktree stays", () => {
    const { shop, tree, remove } = version("#!/bin/sh\necho 'the build is broken' >&2\nexit 1\n");
    const before = git(shop, "rev-parse", "late-orders-a");
    writeFileSync(join(tree, "page.js"), "half\n");
    git(tree, "add", "page.js");
    const commit = run(tree, "commit", "-qm", "Keep unfinished work");
    expect(commit.ok).toBe(false);
    expect(commit.err).toContain("the build is broken");
    expect(git(shop, "rev-parse", "late-orders-a")).toBe(before);
    expect(remove().ok).toBe(false);
    expect(readFileSync(join(tree, "page.js"), "utf8")).toBe("half\n");
  });

  test("no skill on the way skips a check or forces a removal", () => {
    expect(body("git-commit-changes")).toContain("Never skip a hook with `--no-verify`");
    expect(body("git-arrange-checkouts")).toContain("never with `--force`");
    expect(body("workspace-toss-version")).toContain("Never skip a commit check, force a removal");
  });
});

test("a version comes back complete on its own branch, at the same path, without the ignored files", () => {
  const { shop, tree, remove } = version();
  writeFileSync(join(tree, "new.js"), "new\n");
  git(tree, "add", "new.js");
  git(tree, "commit", "-qm", "Keep unfinished work");
  const last = git(tree, "rev-parse", "HEAD");
  writeFileSync(join(tree, ".env"), "PORT=4100\n");
  expect(remove().ok).toBe(true);

  git(shop, "worktree", "add", "-q", tree, "late-orders-a");
  expect([git(tree, "branch", "--show-current"), git(tree, "rev-parse", "HEAD"), git(tree, ...LOOK)]).toEqual(["late-orders-a", last, ""]);
  expect([readFileSync(join(tree, "page.js"), "utf8").trim(), readFileSync(join(tree, "new.js"), "utf8").trim()]).toEqual(["two", "new"]);
  expect(existsSync(join(tree, ".env"))).toBe(false);
});

describe("what git would delete without a warning is seen first", () => {
  test("a commit on no branch", () => {
    const { shop, tree, remove } = version();
    git(tree, "switch", "-q", "--detach");
    git(tree, "commit", "-q", "--allow-empty", "-m", "On no branch");
    const lost = git(tree, "rev-parse", "HEAD");
    expect(git(tree, "for-each-ref", "--contains", "HEAD")).toBe("");
    expect(remove().ok).toBe(true);
    expect(git(shop, "log", "--all", "--format=%H")).not.toContain(lost);
  });

  test("a change in a file that git was told to overlook", () => {
    for (const [flag, mark] of [["--skip-worktree", "S"], ["--assume-unchanged", "h"]] as const) {
      const { tree, remove } = version();
      git(tree, "update-index", flag, "page.js");
      writeFileSync(join(tree, "page.js"), "mine\n");
      expect(git(tree, ...LOOK)).toBe("");
      expect(git(tree, ...HIDDEN)).toContain(`${mark} page.js`);
      expect(remove().ok).toBe(true);
    }
  });

  test("a repo of its own in an ignored folder", () => {
    const { tree, remove } = version();
    mkdirSync(join(tree, "cache", "other"), { recursive: true });
    git(join(tree, "cache", "other"), "init", "-q");
    expect(git(tree, ...LOOK)).toBe("!! cache/");
    expect(remove().ok).toBe(true);
    expect(existsSync(join(tree, "cache", "other", ".git"))).toBe(false);
  });
});
