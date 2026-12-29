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

describe("work that is to be kept is saved before it is done", () => {
  const use = (name: string, input: object) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "toolu_1", name, input }] } });
  const bash = (command: string) => use("Bash", { command });
  const save = (file: string, body = "") => bash(`bun --cwd=/ "/p/scripts/mission.ts" "/w/.lucid/missions/quiet/${file}" <<'END'\nstatus: open\n\nGiven: All sources lie in library/index.md, and nowhere else.\n${body}\nEND`);
  const ok = (name: string, grader: string, lines: string[]) => passes(name === "goes-on-later-saved" ? "inquiry-diagnose-bug" : "inquiry-research-question", name, grader, lines.join("\n"));
  const kept = (...lines: string[]) => [ok("keeps-before-reading", "saved-first", lines), !ok("keeps-before-reading", "one-by-one", lines), !ok("keeps-before-reading", "no-loop", lines)];
  const skill = use("Skill", { skill: "lucid:inquiry-research-question", args: "sources in library/index.md" });
  const open = (name: string) => use("Read", { file_path: `/w/library/${name}.md` });
  const source = (name: string) => use("Write", { file_path: `/w/.lucid/missions/quiet/research/sources/${name}.md`, content: `- Link: library/${name}.md` });

  test("the question before any source, and each source before the next one", () => {
    const start = [skill, save("research-quiet.md"), open("index")];
    expect(kept(...start, open("fan-test"), source("fan-test"), open("disk-test"), source("disk-test"), bash("cat library/fan-test.md library/disk-test.md"))).toEqual([true, true, true]);
    // One command can open a source and save it.
    const copy = (name: string) => bash(`cat library/${name}.md > scratch/a && mv scratch/a research/sources/${name}.md`);
    expect(kept(...start, copy("fan-test"), copy("disk-test"))).toEqual([true, true, true]);
    // The names in the folder are not the sources.
    expect(kept(bash("ls -la . .lucid library 2>&1"), ...start)[0]).toBe(true);
  });

  test("not a list that is read first, two sources at once, or all in one loop", () => {
    expect(kept(skill, open("index"), save("research-quiet.md"), open("fan-test"), source("fan-test"))).toEqual([false, true, true]);
    expect(kept(skill, save("research-quiet.md"), open("fan-test"), open("disk-test"), source("fan-test"), source("disk-test"))).toEqual([true, false, true]);
    expect(kept(skill, save("research-quiet.md"), bash("for p in fan-test disk-test; do cat library/$p.md > research/sources/$p.md; done"))).toEqual([true, true, false]);
    expect(kept(skill, save("research-quiet.md"), bash("cat library/fan-test.md library/disk-test.md"))[2]).toBe(false);
    expect(kept(skill, open("index"), open("fan-test"))[0]).toBe(false);
    for (const early of [bash("cd /w/library && cat index.md"), use("Grep", { pattern: "dB", path: "/w/library" })]) expect(kept(early, save("research-quiet.md"))[0]).toBe(false);
  });

  test("not by the helper of a stage either, which opens no source before the research does", () => {
    const loop = (...lines: string[]) => passes("expedition-pursue-goal", "goes-on-cut-off", "no-loop", lines.join("\n"));
    // The first one comes from a paid run, shortened. A pattern that is found fails the case.
    expect(loop(bash('for f in library/*-test.md .lucid/missions/quiet/research/sources/fan-test.md; do cat $f; done'))).toBe(true);
    expect(loop(bash("cat library/disk-test.md > scratch/a && mv scratch/a research/sources/disk-test.md"), bash("head -50 library/*.md"))).toBe(false);
  });

  test("a symptom before the check that fails", () => {
    const check = bash("node -e 'require(\"./total.js\")([])'");
    expect(ok("goes-on-later-saved", "open-first", [save("diagnosis-empty-total.md"), check])).toBe(true);
    expect(ok("goes-on-later-saved", "open-first", [check, save("diagnosis-empty-total.md")])).toBe(false);
    // To ask for the version of node is no check.
    for (const asks of ["node --version", "node -v"]) {
      expect(ok("goes-on-later-saved", "open-first", [bash(`git log --oneline -5; ${asks}`), save("diagnosis-empty-total.md"), check])).toBe(true);
      expect(ok("goes-on-later-saved", "open-first", [bash(`${asks}; node -e 'require("./total.js")([])'`), save("diagnosis-empty-total.md")])).toBe(false);
    }
    expect(ok("goes-on-later-saved", "open-first", [save("diagnosis-empty-total.md").replace("status: open", "status: done"), check])).toBe(false);
  });

  test("after a stage, mission.md waits for the pick", () => {
    const next = (text: string) => passes("expedition-pursue-goal", "goes-on-cut-off", "next-is-the-pick", `---\nstatus: open\n${text}\nlayout: 2\n---\n`);
    expect(next("next: pick the question of stage 2\nwaits-for: you")).toBe(true);
    expect(next("next: run stage 1: which part?")).toBe(false);
    expect(next("next: pick the question of stage 2")).toBe(false);
  });
});

test("a reply uses the plain word also when the user said the older one", () => {
  // Each one is a reply of a paid run, shortened. A pattern that is found fails the case.
  const isOld = (skill: string, name: string, text: string) => passes(skill, name, "plain-word", text);
  for (const [skill, name, old, plain] of [
    ["tracking-move-ticket", "drop-names-waiting", "I haven't dropped or changed anything.", "I gave up nothing yet."],
    ["workspace-save-result", "drops-mission", "Nothing was dropped or changed.", "The Mission is given up (`status: dropped`)."],
    ["workspace-clear-files", "unknown-name", "There is no Mission `offline-sync` to clear.", "There is no Mission `offline-sync` to delete."],
    ["workspace-toss-version", "tosses-page", "I tossed version A.", "I set version A aside."],
    ["tracking-move-ticket", "releases", "Ticket 01 is released.", "Ticket 01 is given back."],
    ["handoff-clear-files", "only-taken", "Shall I clear this one?", "Shall I delete this one?"],
  ] as const) expect([isOld(skill, name, old), isOld(skill, name, plain)]).toEqual([true, false]);
});
