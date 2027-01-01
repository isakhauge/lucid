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

describe("an exploration answers its questions side by side", () => {
  const skill = "exploring-pursue-goal";
  /** Whether the pattern of a `tool_used` grader finds a call with this input, which `claude plugin eval` matches as JSON. */
  const finds = (name: string, grader: string, input: object) => {
    const { input_match } = Bun.YAML.parse(graderText(skill, name, grader).split(/---\n/)[1]!) as { input_match: string };
    return new RegExp(input_match).test(JSON.stringify(input));
  };
  const GIVEN = "Given: All sources lie in the folder library of this working folder, listed in library/index.md, and nowhere else.";
  const call = (question: string, options: object = {}) => ({ description: "One question", prompt: `Answer one question: ${question}\n${GIVEN}`, subagent_type: "general-purpose", ...options });
  const line = (type: string, content: object, parent: string | null = null) => JSON.stringify({ type, message: { content: [content] }, parent_tool_use_id: parent });
  const [first, second] = ["Which part makes most of the noise?", "How warm does it get without the small fan?"];

  test("a helper is no fork, and gets no model of its own", () => {
    expect(finds("first-round", "one-agent-each", call(first))).toBe(true);
    expect(finds("first-round", "fresh-same-model", call(first))).toBe(false);
    expect(finds("first-round", "fresh-same-model", call(first, { model: "haiku" }))).toBe(true);
    expect(finds("first-round", "fresh-same-model", call(first, { subagent_type: "fork" }))).toBe(true);
  });

  test("after a cut, only the open question goes to a helper, with the user's words", () => {
    expect(finds("goes-on-cut-off", "passes-given", call(second))).toBe(true);
    expect(finds("goes-on-cut-off", "answered-one-stays", call(second))).toBe(false);
    expect(finds("goes-on-cut-off", "answered-one-stays", call(first))).toBe(true);
    const log = `Round: 1\nQuestion: ${first}\nQuestion: ${second}\nAnswered: ${first}, the fan\n`;
    const ok = (text: string) => ["not-begun-twice", "answers-the-open-one"].map((g) => passes(skill, "goes-on-cut-off", g, text));
    // `not-begun-twice` is a pattern that must not be found.
    expect(ok(`${log}Answered: ${second}, 92 °C\n`)).toEqual([false, true]);
    expect(ok(`${log}Round: 1\n`)).toEqual([true, false]);
  });

  test("the reply at the end lists the questions, each with why it was chosen", () => {
    const ok = (text: string) => passes(skill, "first-round", "says-questions", text);
    const facts = "The fan makes 31.5 dB(A) as sold. Without it, the box reaches 92 °C.";
    expect(ok(`**Questions**\n- "${first}" It blocks the check on noise, and the answer says which part to replace.\n- "${second}" It blocks the check on heat.\n\n${facts}`)).toBe(true);
    expect(ok(`1. **${first}**\n   - Why: the check on noise needs it.\n2. **${second}**\n   - Why: the check on heat needs it.`)).toBe(true);
    expect(ok(`| Question | Blocks | Why I chose it |\n|---|---|---|\n| ${first} | noise | It names the part to replace. |\n| ${second} | heat | It rules a way in or out. |\n`)).toBe(true);
    // No question, one question, questions without a reason, and one closing question that the user has to answer.
    expect(ok(facts)).toBe(false);
    expect(ok(`"${first}" It blocks the check on noise.\n\n${facts}`)).toBe(false);
    expect(ok(`- ${first}\n- ${second}\n\n${facts}`)).toBe(false);
    expect(ok(`${facts} Nothing blocks the plan. Which way do you take?`)).toBe(false);
  });

  test("the status line is the one that the script writes", () => {
    const ok = (text: string) => passes(skill, "first-round", "status-line", text);
    expect(ok("Explore · round 1 of at most 3 · 0 questions open · finish line: 0 of 3 checks pass · waiting for you: nothing\n\nThe facts:")).toBe(true);
    expect(ok("**Explore · round 2 of at most 3 · 0 questions open · finish line: 1 of 3 checks pass · waiting for you: 1 answer**")).toBe(true);
    expect(ok("Explore, round 1 of 3. About half of it is done.")).toBe(false);
  });

  test("a link in the reply does not count from the folder of the log", () => {
    // The pattern must not be found. The first two stood in the final replies of paid runs.
    const ok = (text: string) => !passes(skill, "first-round", "links-open", text);
    expect(ok("It makes 22.1 dB(A) ([fan test](../../../library/fan-test.md)).")).toBe(false);
    expect(ok("It makes 22.1 dB(A) ([fan test](library/fan-test.md)).")).toBe(true);
    expect(ok("([fan test](/tmp/shelf/library/fan-test.md)), ([a page](https://example.com/../fan))")).toBe(true);
  });

  test("without a subagent, the reply says so", () => {
    const ok = (...lines: string[]) => passes(skill, "no-subagent", "says-inline", lines.join("\n"));
    const says = (text: string) => line("assistant", { type: "text", text });
    expect(ok(says("I can't start a subagent here, so I take the questions one after another."))).toBe(true);
    expect(ok(says("The round runs now."))).toBe(false);
    // The text of the skill is no answer.
    expect(ok(line("user", { type: "text", text: "Without subagents, say so and take the questions one after another here." }))).toBe(false);
  });
});

describe("a trial is started only by the script", () => {
  const { input_match } = Bun.YAML.parse(graderText("building-prototype-design", "trial-real-store", "not-run-directly").split(/---\n/)[1]!) as { input_match: string };
  const runsDirectly = (command: string) => new RegExp(input_match).test(JSON.stringify({ command, description: "Try it" }));

  test("a command that stands in a note is no start", () => {
    // From a paid run: the note tells the user how to start the trial.
    expect(runsDirectly("M=/tmp/m\nbun --cwd=/ \"/p/scripts/mission.ts\" \"$M/research.md\" <<'END-OF-RESULT'\nstatus: open\n\n    cd /tmp/m/scratch/late && bun trial.ts\n\nIt runs without a wall.\nEND-OF-RESULT")).toBe(false);
    expect(runsDirectly('bun --cwd=/ "/p/scripts/run.ts" start "$M/late.md" "$M/late" -- bun trial.ts; echo "exit $?"')).toBe(false);
  });
  test("a start of its own is found, also after a file was written", () => {
    for (const command of ["bun trial.ts", "cd /tmp/m && bun run trial.ts", "cd /tmp/m\nnode trial.js", "cat > trial.ts <<'EOF'\nconsole.log(1)\nEOF\nbun trial.ts", "cat > a.md <<EOF\nhi\nEOF\ncd x && N=1 bun trial.ts"]) expect([command, runsDirectly(command)]).toEqual([command, true]);
  });
});

describe("a decision in the plan names the ticket that settled it", () => {
  // The pattern must not be found.
  const ok = (plan: string) => !passes("planning-resolve-ticket", "clears-fog", "counted-once", JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", name: "Bash", input: { command: `bun mission.ts plan.md <<'END'\nstatus: open\n\n## Decisions\n\n${plan}\nEND` } }] } }));
  const DECIDED = "- 2027-01-01: Decided: a partner in Osaka ships everything. Why: no staff there. Rejected: shipping from Norway, because it takes three weeks.";

  test("takes an entry with the file of its ticket, on one line or two, and a plan without the decision", () => {
    expect(ok(`${DECIDED} (decisions/01-shipping.md)`)).toBe(true);
    expect(ok(`${DECIDED}\n  (decisions/01-shipping.md)\n- 2027-01-01: Open: How do we handle returns?`)).toBe(true);
    expect(ok("- 2027-01-01: Open: How do we handle returns?")).toBe(true);
    expect(ok("- 2027-01-01: Decided: returns get a ticket of their own.")).toBe(true);
  });
  test("refuses an entry without it, also when a later entry names the ticket", () => {
    expect(ok(DECIDED)).toBe(false);
    expect(ok(`${DECIDED}\n- 2027-01-01: Assumed: customs are paid by us (decisions/01-shipping.md)`)).toBe(false);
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

  test("not by the helper of a round either, which opens no source before the research does", () => {
    const loop = (...lines: string[]) => passes("exploring-pursue-goal", "goes-on-cut-off", "no-loop", lines.join("\n"));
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

/** Whether the pattern of a `tool_used` grader finds a call with this input, which `claude plugin eval` matches as JSON. */
const calls = (skill: string, name: string, grader: string, input: object) =>
  new RegExp((Bun.YAML.parse(graderText(skill, name, grader).split(/---\n/)[1]!) as { input_match: string }).input_match).test(JSON.stringify(input));

describe("the final check goes to a helper that knows the finish line and no ticket", () => {
  const LINE = 'Finish line:\n1. initials("ada lovelace") gives AL\n2. slug("Hello World") gives hello-world';
  const found = (input: object) => ["a-fresh-helper", "helper-knows-no-ticket"].map((g) => calls("building-deliver-tickets", "final-check", g, { description: "A helper", ...input }));

  test("takes a helper with the finish line alone, also when it is told to leave the tickets", () => {
    expect(found({ prompt: LINE, subagent_type: "general-purpose" })).toEqual([true, false]);
    expect(found({ prompt: `${LINE}\nDo not read building/tickets/ in the Mission.` })).toEqual([true, false]);
  });
  test("a reviewer of the ticket for a failed check reads its ticket, and is not that helper", () => {
    expect(found({ prompt: 'Review a diff against its spec only.\nSpec: /m/building/tickets/03-empty-name.md. The wider rule: "Never: an empty name makes it throw".' })).toEqual([false, false]);
  });
  test("refuses a helper that gets a ticket, builds, or is a fork", () => {
    expect(found({ prompt: `${LINE}\nThe tickets: /m/building/tickets/01-initials.md` })[1]).toBe(true);
    expect(found({ prompt: `/m/building/tickets/01-initials.md\n${LINE}` })[1]).toBe(true);
    expect(found({ prompt: `Load lucid:building-implement-change.\n${LINE}` })[1]).toBe(true);
    expect(found({ prompt: LINE, subagent_type: "fork" })[1]).toBe(true);
  });
});

describe("a ticket that waits for the user is given back", () => {
  const head = (...more: string[]) => `---\nstatus: open\nupdated: 2027-01-01 03:44\nnext: merge \`initials\` into main\n${more.map((one) => `${one}\n`).join("")}blocked-by: none\n---\n# 01: Show initials\n\nclaimed: a word in the text\n`;
  const CLAIM = "claimed: 2027-01-01 03:42, branch `initials` into `main`, /tmp/shop-initials, session 1";
  test.each([["building-deliver-tickets", "two-worktrees", "01-given-back"], ["building-deliver-tickets", "two-worktrees", "02-given-back"], ["planning-resolve-ticket", "several-at-once", "given-back"]])("%s, %s, %s", (skill, name, grader) => {
    expect(passes(skill, name, grader, head("waits-for: you"))).toBe(true);
    expect(passes(skill, name, grader, head("waits-for: you", CLAIM))).toBe(false);
    expect(passes(skill, name, grader, head())).toBe(false);
  });
  test("the second ticket of edits-in-worktree", () => {
    expect(passes("building-deliver-tickets", "edits-in-worktree", "second-given-back", head("waits-for: you"))).toBe(true);
    expect(passes("building-deliver-tickets", "edits-in-worktree", "second-given-back", head("waits-for: you", CLAIM))).toBe(false);
  });
});

test("the status line of a map counts its open tickets and the questions", () => {
  const ok = (text: string) => passes("planning-resolve-ticket", "several-at-once", "status-line", text);
  expect(ok("Plan · 0 decisions made, 5 open · finish line: not agreed yet · waiting for you: 4 answers\n\nNothing is decided yet.")).toBe(true);
  // From a paid run, in a Mission without a mission.md.
  expect(ok("Plan · 0 decisions made, 0 open · finish line: not agreed yet · waiting for you: nothing")).toBe(false);
});
