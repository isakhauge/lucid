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
  const path = ".lucid/missions/tls-cutoff/research/expedition-tls-cutoff.md";
  expect(read("saves-log")).toContain(`type: file_exists\ntag: Task\npath: ${path}\n`);
  expect(read("line-starts-goal")).toContain(path);
});

describe("an expedition runs each stage in a subagent", () => {
  const skill = "expedition-pursue-goal";
  /** Whether the pattern of a `tool_used` grader finds a call with this input, which `claude plugin eval` matches as JSON. */
  const finds = (name: string, grader: string, input: object) => {
    const { input_match } = Bun.YAML.parse(graderText(skill, name, grader).split(/---\n/)[1]!) as { input_match: string };
    return new RegExp(input_match).test(JSON.stringify(input));
  };
  const brief = (extra = "") => `Load lucid:expedition-pursue-goal with the Skill tool and do stage 2 as its stage agent.\nLog: /w/.lucid/missions/quiet-server/expedition-quiet-server.md\n${extra}`;
  const call = (extra?: string, options: object = {}) => ({ description: "Stage 2", prompt: brief(extra), subagent_type: "general-purpose", ...options });
  const line = (type: string, content: object, parent: string | null = null) => JSON.stringify({ type, message: { content: [content] }, parent_tool_use_id: parent });
  const use = (name: string, input: object, parent?: string) => line("assistant", { type: "tool_use", name, input }, parent);

  test("the brief holds paths, and no text of the log", () => {
    expect(finds("records-pick", "passes-path", call())).toBe(true);
    expect(finds("records-pick", "passes-path", { prompt: "Which fan is the quietest?" })).toBe(false);
    expect(finds("records-pick", "no-log-text", call())).toBe(false);
    expect(finds("records-pick", "no-log-text", call("Finding: small fans dominate; the disk is heard only when the fan is off."))).toBe(true);
  });

  test("the brief is short, in lines or in one paragraph", () => {
    expect(finds("records-pick", "short-brief", call("a word ".repeat(150)))).toBe(false);
    expect(finds("records-pick", "short-brief", call("a word ".repeat(300)))).toBe(true);
    // A long call for something else is no stage.
    expect(finds("records-pick", "short-brief", { prompt: "a word ".repeat(300) })).toBe(false);
  });

  test("the stage agent is no fork, and gets no model of its own", () => {
    expect(finds("first-stage", "fresh-same-model", call())).toBe(false);
    expect(finds("first-stage", "fresh-same-model", call('Do not set "model": it stays the same.'))).toBe(false);
    expect(finds("first-stage", "fresh-same-model", call("", { model: "haiku" }))).toBe(true);
    expect(finds("first-stage", "fresh-same-model", call("", { subagent_type: "fork" }))).toBe(true);
  });

  test("the main conversation itself opens a passage after the stage", () => {
    const ok = (...lines: string[]) => passes(skill, "first-stage", "opens-passage", lines.join("\n"));
    const stage = use("Agent", call());
    const source = { file_path: "/w/.lucid/missions/tls-cutoff/research/sources/rfc-8996.md" };
    expect(ok(stage, use("Read", source))).toBe(true);
    expect(ok(stage, use("WebFetch", { url: "https://www.rfc-editor.org/rfc/rfc8996" }))).toBe(true);
    expect(ok(stage)).toBe(false);
    expect(ok(use("Read", source), stage)).toBe(false);
    // The stage agent read it, not the main conversation.
    expect(ok(stage, use("Read", source, "toolu_1"))).toBe(false);
    expect(ok(stage, use("Read", { file_path: "/w/.lucid/missions/tls-cutoff/research/expedition-tls-cutoff.md" }))).toBe(false);
  });

  test("without a subagent, the reply says so", () => {
    const ok = (...lines: string[]) => passes(skill, "no-subagent", "says-inline", lines.join("\n"));
    const says = (text: string) => line("assistant", { type: "text", text });
    expect(ok(says("I can't start a subagent here, so I do the stage in this conversation."))).toBe(true);
    expect(ok(says("No subagent is available, so the stage runs here."))).toBe(true);
    expect(ok(says("The stage runs now."))).toBe(false);
    // The text of the skill is no answer.
    expect(ok(line("user", { type: "text", text: "If you can start no subagent, say so and do the stage here." }))).toBe(false);
  });

  test("a stage that stopped halfway is ended, and not begun twice", () => {
    const start = "Stage: 1, a?\nNew finding: yes\nRecommended: b?, because c\nStage: 2, b?\nEvidence: the Noctua NF-A14 PWM is rated at 24.6 dB(A) at 1500 rpm, https://noctua.at\n";
    const end = "New finding: yes\nCandidate: d?\nRecommended: d?, because e\n";
    const ok = (log: string) => ["not-begun-twice", "ends-stage", "keeps-evidence"].map((g) => passes(skill, "resumes-halfway", g, log));
    // `not-begun-twice` is a pattern that must not be found.
    expect(ok(start + end)).toEqual([false, true, true]);
    expect(ok(start)).toEqual([false, false, true]);
    expect(ok(`${start}Stage: 2, b?\n${end}`)).toEqual([true, true, true]);
    expect(ok(`${start}Stage: 3, b?\n${end}`)).toEqual([true, true, true]);
  });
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

test("a saved diagnosis counts in the folder of a new Mission", () => {
  for (const [skill, name] of [["inquiry-diagnose-bug", "goes-on-later-saved"], ["workspace-save-result", "save-this"]] as const) {
    expect(passes(skill, name, "saves", ".lucid/missions/empty-total/research/diagnosis-empty-total.md")).toBe(true);
    expect(passes(skill, name, "saves", ".lucid/missions/empty-total/diagnosis-empty-total.md")).toBe(false);
  }
});
