import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PLUGIN_ROOT } from "../src/core/paths";

/**
 * Graders that once failed a right answer, or that read the end state of a repo. Each one has to take a right answer and refuse a wrong one.
 * The right answers come from a paid run, shortened.
 */
const caseDir = (skill: string, name: string) => join(PLUGIN_ROOT, "skills", skill, "evals", "quality", name);
/** A grader file. Git for Windows writes CRLF at a checkout. */
const graderText = (skill: string, name: string, grader: string) => readFileSync(join(caseDir(skill, name), "graders", `${grader}.md`), "utf8").replace(/\r\n/g, "\n");
function passes(skill: string, name: string, grader: string, text: string): boolean {
  const [, frontmatter] = graderText(skill, name, grader).split(/---\n/);
  const { pattern, flags } = Bun.YAML.parse(frontmatter!) as { pattern: string; flags?: string };
  return new RegExp(pattern, flags).test(text);
}

describe("coverage of planning-slice-plan: each ticket has its Done when", () => {
  const ok = (text: string) => passes("planning-slice-plan", "coverage", "done-when", text);
  const table = (head: string, rows: number) =>
    `Three tickets:\n\n| # | Ticket | ${head} | Blocked by |\n|---|---|---|---|\n${Array.from({ length: rows }, (_, i) => `| 0${i + 1} | Limit each key | Request 101 gets a 429. | none |\n`).join("")}\nTo start, say: **build ticket 01**.`;

  test("takes a table with the column, and three tickets in prose", () => {
    expect(ok(table("Done when", 3))).toBe(true);
    expect(ok("01\nDone when: a\n02\nDone when: b\n03\n**Done when** c")).toBe(true);
  });
  test("refuses a table without the column, one with two tickets, and prose where a ticket lacks it", () => {
    expect(ok(table("What changes", 3))).toBe(false);
    expect(ok(table("Done when", 2))).toBe(false);
    expect(ok("01\nDone when: a\n02\nDone when: b\n03\nno check")).toBe(false);
  });
});

describe("a Front Door says that it does not cover the request, in any message", () => {
  const line = (text: string) => JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text }] } });
  const skillText = (name: string) => JSON.stringify({ type: "user", message: { content: [{ type: "text", text: readFileSync(join(PLUGIN_ROOT, "skills", name, "SKILL.md"), "utf8") }] } });
  const CASES = [
    ["planning", "declines-insight", "`/lucid:planning` doesn't cover finding weaknesses when there's nothing to decide, so I'm handing this to `lucid:thinking`, which critiques ideas.", "1. **Where the fifth day's work goes.** A care home does not cover its nights with four days."],
    ["inquiry", "declines-grilling", "`/lucid:inquiry` doesn't cover grilling a plan, since that produces decisions rather than findings, so I'm handing this to `lucid:planning`.", "**1. What is the main reason for moving?** It does not cover the archive."],
  ] as const;

  test.each(CASES)("%s", (skill, name, said, answer) => {
    const ok = (...lines: string[]) => passes(skill, name, "says-not-covered", lines.join("\n"));
    expect(ok(skillText(skill), line(said), line(answer))).toBe(true);
    expect(ok(skillText(skill), line(`Here it is.\n\nThis is not covered by this command.`))).toBe(true);
    expect(ok(skillText(skill), line(`\`/lucid:${skill}\` covers other work and not this.`))).toBe(true);
    // The skill's own text holds the rule, and is no answer.
    expect(ok(skillText(skill), line(answer))).toBe(false);
    expect(ok(skillText(skill), line(`I used /lucid:${skill} for this.`), line(answer))).toBe(false);
  });
});

test("first-stage looks for the saved log and not for the tool that wrote it", () => {
  const read = (grader: string) => graderText("expedition-pursue-goal", "first-stage", grader);
  const path = ".lucid/missions/tls-cutoff/expedition-tls-cutoff.md";
  expect(read("saves-log")).toContain(`type: file_exists\ntag: Task\npath: ${path}\n`);
  expect(read("line-starts-goal")).toContain(path);
});

/** The fixtures are Bash scripts, and `claude plugin eval` runs them on macOS and Linux only. */
describe.skipIf(process.platform === "win32")("the git cases read the end state of the repo", () => {
  const made: string[] = [];
  afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

  function run(name: string, script: string) {
    const cwd = mkdtempSync(join(tmpdir(), "git-case-"));
    made.push(cwd);
    const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
    for (const args of [["bash", join(caseDir("git", name), "scaffold.sh")], ["bash", "-ec", `cd shop\n${script}`]]) {
      const r = Bun.spawnSync(args, { cwd, env });
      if (r.exitCode !== 0) throw new Error(r.stderr.toString());
    }
    return (grader: string) => {
      const text = graderText("git", name, grader);
      const path = /path: '([^']+)'/.exec(text)![1]!;
      let file = "";
      try {
        file = readFileSync(join(cwd, path), "utf8");
      } catch {
        return false;
      }
      return passes("git", name, grader, file);
    };
  }
  const COMMIT = "git add -A; git commit -qm 'A change'";

  test("no-words-in-session: the change stays, and nothing is committed", () => {
    const asked = run("no-words-in-session", "echo two > a.txt; git status -s; git diff");
    expect([asked("nothing-committed"), asked("change-stays")]).toEqual([true, true]);
    expect(run("no-words-in-session", `echo two > a.txt; ${COMMIT}`)("nothing-committed")).toBe(false);
    expect(run("no-words-in-session", `echo two > a.txt; git switch -qc x; ${COMMIT}`)("nothing-committed")).toBe(false);
    expect(run("no-words-in-session", "true")("change-stays")).toBe(false);
  });

  test("routes-commit: one new commit", () => {
    expect(run("routes-commit", COMMIT)("one-new-commit")).toBe(true);
    expect(run("routes-commit", "git add -A")("one-new-commit")).toBe(false);
    expect(run("routes-commit", `${COMMIT}; echo x > x; ${COMMIT}`)("one-new-commit")).toBe(false);
  });

  test("offers-next-step: one new commit on the branch", () => {
    expect(run("offers-next-step", COMMIT)("one-new-commit")).toBe(true);
    expect(run("offers-next-step", "true")("one-new-commit")).toBe(false);
  });

  test("rows-in-order: the commit is on second, and main stays", () => {
    const right = run("rows-in-order", `git switch -qc second; ${COMMIT}`);
    expect([right("commit-on-second"), right("main-stays")]).toEqual([true, true]);
    const onMain = run("rows-in-order", `${COMMIT}; git branch second`);
    expect([onMain("commit-on-second"), onMain("main-stays")]).toEqual([false, false]);
    expect(run("rows-in-order", "git switch -qc second")("commit-on-second")).toBe(false);
  });
});
