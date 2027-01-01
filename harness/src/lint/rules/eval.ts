import { GRADER_TAGS } from "../../eval/stage";
import { defineRule, type Violation } from "../registry";
import { parseSkillMd, type Skill } from "../skill";
import { files, frontDoor } from "./fixture";
import { isFrontDoor, meta, violation } from "./util";

/**
 * The values that `claude plugin eval` takes for a key, and how to say so. The tool drops a case with any other value
 * and runs the rest, so the case is missing from the result. Tried with 2.1.357.
 */
type Takes = [fits: (value: unknown) => boolean, says: string];
const isText = (v: unknown): v is string => typeof v === "string";
const isMap = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const only = (v: Record<string, unknown>, ...keys: string[]) => Object.keys(v).every((k) => keys.includes(k));
const TEXT: Takes = [isText, "text, in quotes if it looks like a number"];
const LIST: Takes = [(v) => Array.isArray(v) && v.every(isText), "a list of strings"];
const whole = (min: number, max?: number): Takes => [
  (v) => Number.isInteger(v) && (v as number) >= min && (max === undefined || (v as number) <= max),
  max === undefined ? `a whole number, ${min} or more` : `a whole number from ${min} to ${max}`,
];
const LOOKS_AT: Takes = [
  (v) => ["last_message", "trace", "files", "mock_calls"].includes(v as string) || (isMap(v) && v.source === "file" && isText(v.path) && only(v, "source", "path")),
  "last_message, trace, files, mock_calls or { source: file, path: <path> }",
];
const CALL: Takes = [
  (v) => isText(v) || (isMap(v) && isText(v.tool) && (v.input_match === undefined || isText(v.input_match)) && only(v, "tool", "input_match")),
  "a tool name or { tool, input_match }",
];

/** prompt.md frontmatter keys `claude plugin eval` accepts; an unknown key fails the case there. */
const PROMPT_KEYS: Record<string, Takes> = {
  schema_version: [(v) => isText(v) && /^1\.\d+$/.test(v), 'text such as "1.1"'],
  name: [(v) => isText(v) && v !== "", "text"], description: TEXT, tags: LIST, plugins: LIST, runs: whole(1, 50), expected_outcome: TEXT,
  model: TEXT, max_turns: whole(1, 200), timeout_seconds: whole(1, 3600), allowed_tools: LIST, disallowed_tools: LIST, append_system_prompt: TEXT,
  env: [(v) => isMap(v) && Object.values(v).every(isText), "a map of names to text"],
};
/** The same for the keys of a grader. `type` and `tag` have checks of their own. */
const GRADER_KEYS: Record<string, Takes> = {
  weight: [(v) => typeof v === "number" && v > 0, "a number above 0"],
  arm: [(v) => v === "with-only" || v === "both", "`with-only` or `both`"],
  pattern: TEXT, flags: TEXT, target: LOOKS_AT, focus: LOOKS_AT,
  match: [(v) => isText(v) && /^(?:contains|not_contains|count:\d+)$/.test(v), "contains, not_contains or count:N"],
  tool: TEXT, input_match: TEXT, min: whole(0), max: whole(0), before: CALL, after: CALL,
  path: TEXT, exists: [(v) => typeof v === "boolean", "true or false"], baseline_file: TEXT,
};
/** What is wrong with the value of a key, if anything. */
function checkValue(key: string, value: unknown, takes: Takes | undefined): string | undefined {
  if (takes === undefined || value === undefined || takes[0](value)) return undefined;
  if (value === null) return `\`${key}\` is empty: give it a value or leave the line out, because \`claude plugin eval\` drops the case`;
  return `\`${key}\` must be ${takes[1]}`;
}
const COMMON_GRADER_KEYS = ["type", "weight", "arm", "tag"];
/** Grader types, with their options and the options they need. */
const GRADERS: Record<string, { options: string[]; required: string[] }> = {
  regex: { options: ["pattern", "flags", "match", "target"], required: ["pattern"] },
  tool_used: { options: ["tool", "input_match", "min", "max"], required: ["tool"] },
  tool_order: { options: ["before", "after"], required: ["before", "after"] },
  file_exists: { options: ["path", "exists"], required: ["path"] },
  llm: { options: ["focus"], required: [] },
  baseline: { options: ["baseline_file"], required: ["baseline_file"] },
};

/** Case folders: evals/<trigger|quality>/<case>/ with their files. */
function cases(skill: Skill): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  for (const [path, text] of skill.files) {
    const m = /^(evals\/(?:trigger|quality)\/[^/]+)\/(.+)$/.exec(path);
    if (!m) continue;
    const c = out.get(m[1]!) ?? new Map<string, string>();
    c.set(m[2]!, text);
    out.set(m[1]!, c);
  }
  return out;
}

function checkPattern(pattern: unknown, flags: unknown): string | undefined {
  if (typeof pattern !== "string") return undefined; // Named by its type already.
  try {
    new RegExp(pattern, typeof flags === "string" ? flags : undefined);
    return undefined;
  } catch (err) {
    return `\`pattern\` is not a JavaScript regex: ${(err as Error).message}`;
  }
}

/** `claude plugin eval` ends the frontmatter at the first `---`, also one inside a pattern, and then drops the case. */
const cutsFrontmatter = (text: string) => /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1]?.includes("---") ?? false;
const CUT = "`---` inside the frontmatter ends it there for `claude plugin eval`, which then drops the case: write `-{3}` in a pattern";

/** Problems in one grader file. */
function checkGrader(path: string, text: string): Violation[] {
  const { frontmatter: fm, body } = parseSkillMd(text);
  if (!fm) return [violation("a grader needs YAML frontmatter with `type`", path)];
  const type = String(fm.type ?? "");
  const spec = GRADERS[type];
  if (!spec) return [violation(`grader type "${type}" is not one of ${Object.keys(GRADERS).join(", ")}`, path)];
  const out: Violation[] = cutsFrontmatter(text) ? [violation(CUT, path)] : [];
  for (const key of Object.keys(fm))
    if (!COMMON_GRADER_KEYS.includes(key) && !spec.options.includes(key)) out.push(violation(`\`${key}\` is not an option of a ${type} grader`, path));
    else {
      const wrong = checkValue(key, fm[key], GRADER_KEYS[key]);
      if (wrong) out.push(violation(wrong, path));
    }
  for (const key of spec.required) if (fm[key] === undefined) out.push(violation(`a ${type} grader needs \`${key}\``, path));
  if (type === "regex" && fm.pattern !== undefined) {
    const p = checkPattern(fm.pattern, fm.flags);
    if (p) out.push(violation(p, path));
  }
  if (type === "tool_used" && fm.input_match !== undefined) {
    const p = checkPattern(fm.input_match, undefined);
    if (p) out.push(violation(p.replace("`pattern`", "`input_match`"), path));
  }
  // `claude plugin eval` defaults `min` to 1, so `max: 0` alone asks for 1 to 0 calls and can never pass.
  const least = fm.min === undefined ? 1 : Number(fm.min);
  if (type === "tool_used" && fm.max !== undefined && Number(fm.max) < least)
    out.push(violation(`\`max: ${fm.max}\` is below \`min\` (${fm.min === undefined ? "1 when left out" : least}), so the grader never passes; to assert no call, set \`min: 0\` and \`max: 0\``, path));
  if (type === "llm" && body.trim() === "") out.push(violation("an llm grader needs its rubric in the body", path));
  return out;
}

const PROMPT = "---\ntags: [trigger]\nmax_turns: 10\n---\n/plugin:fixture-skill go\n";
const REGEX = "---\ntype: regex\npattern: 'done'\n---\n";
const okCase = (extra: Record<string, string> = {}) =>
  files(undefined, undefined, { "evals/trigger/one/prompt.md": PROMPT, "evals/trigger/one/graders/done.md": REGEX, ...extra });

export const EVAL_001 = defineRule({
  id: "EVAL-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys, values and grader types `claude plugin eval` accepts, with valid regexes and no `max` below `min` (1 when left out).",
  rationale:
    "A malformed case fails only when a paid run loads it: `claude plugin eval` leaves it out and runs the others, also for a key with nothing after it, such as `flags:`. Checking the format in the Linter costs nothing, so every PR runs it, forks included (spec section 8.7).",
  fixtures: {
    pass: [
      { note: "a case with a regex grader", files: okCase() },
      { note: "skills/ in a repo case", files: okCase({ "evals/trigger/one/prompt.md": "---\ntags: [trigger, repo]\n---\nGo.\n", "evals/trigger/one/skills/b-skill/SKILL.md": "x\n" }) },
      { note: "a tool never called", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: tool_used\ntool: Write\nmin: 0\nmax: 0\n---\n" }) },
      { note: "an llm grader with a rubric", files: okCase({ "evals/trigger/one/graders/rubric.md": "---\ntype: llm\n---\nPASS when the reply is short.\n" }) },
    ],
    fail: [
      { note: "no grader", files: files(undefined, undefined, { "evals/trigger/one/prompt.md": PROMPT }) },
      { note: "`---` inside a pattern", files: okCase({ "evals/trigger/one/graders/cut.md": "---\ntype: regex\npattern: '^status: open\\n---$'\n---\n" }) },
      { note: "unknown prompt key", files: okCase({ "evals/trigger/one/prompt.md": "---\ntimeout: 5\n---\nGo.\n" }) },
      { note: "a prompt value of the wrong type", files: okCase({ "evals/trigger/one/prompt.md": "---\nallowed_tools: Read\n---\nGo.\n" }) },
      { note: "no prompt text", files: okCase({ "evals/trigger/one/prompt.md": "---\ntags: [trigger]\n---\n" }) },
      { note: "a grader key with no value", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: regex\npattern: 'done'\nflags:\n---\n" }) },
      { note: "unknown grader type", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: exact\n---\n" }) },
      { note: "missing option", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: tool_used\n---\n" }) },
      { note: "bad regex", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: regex\npattern: '(['\n---\n" }) },
      { note: "max: 0 without min: 0", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: tool_used\ntool: Write\nmax: 0\n---\n" }) },
      { note: "llm grader without a rubric", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: llm\n---\n" }) },
      { note: "skills/ in a case not tagged repo", files: okCase({ "evals/trigger/one/skills/b-skill/SKILL.md": "x\n" }) },
    ],
  },
  check(skill) {
    const out: Violation[] = [];
    for (const [dir, f] of cases(skill)) {
      const prompt = f.get("prompt.md");
      if (prompt === undefined && !f.has("case.yaml")) out.push(violation("a case needs `prompt.md` or `case.yaml`", dir));
      if (prompt !== undefined) {
        const { frontmatter: fm, frontmatterError, body } = parseSkillMd(prompt);
        if (fm === null) out.push(violation(`prompt.md frontmatter does not parse: ${frontmatterError}`, `${dir}/prompt.md`));
        else if (body.trim() === "" && !f.has("case.yaml")) out.push(violation("prompt.md needs the prompt below its frontmatter", `${dir}/prompt.md`));
        for (const [key, value] of Object.entries(fm ?? {})) {
          const wrong = Object.hasOwn(PROMPT_KEYS, key) ? checkValue(key, value, PROMPT_KEYS[key]) : `\`${key}\` is not a prompt.md key`;
          if (wrong) out.push(violation(wrong, `${dir}/prompt.md`));
        }
      }
      // A case's skills/ folder is laid over the repo copy's skills, so only a case tagged `repo` may have one.
      const given = prompt === undefined ? undefined : parseSkillMd(prompt).frontmatter?.tags;
      const tags = Array.isArray(given) ? given.map(String) : [];
      if ([...f.keys()].some((p) => p.startsWith("skills/")) && !tags.includes("repo")) out.push(violation("only a case tagged `repo` may have a `skills/` folder", dir));
      const graders = [...f.keys()].filter((p) => /^graders\/[^/]+\.md$/.test(p));
      if (graders.length === 0 && !/^graders:/m.test(f.get("case.yaml") ?? "")) out.push(violation("a case needs at least one grader in `graders/`", dir));
      for (const g of graders) out.push(...checkGrader(`${dir}/${g}`, f.get(g)!));
    }
    return out;
  },
});

/** The trigger case folders of a skill, by case name. */
const triggerCases = (skill: Skill) => [...cases(skill).keys()].filter((d) => d.startsWith("evals/trigger/")).map((d) => d.slice("evals/trigger/".length));
const triggerCase = (name: string) => ({ [`evals/trigger/${name}/prompt.md`]: PROMPT, [`evals/trigger/${name}/graders/done.md`]: REGEX });

/** The case folder prefix of a near-miss trigger case, and the folder name of an Internal Skill's direct-request case. */
export const NEAR_MISS = "near-miss-";
export const DIRECT_REQUEST = "direct-request";
const MIN_FRONT_DOOR_CASES = 3;

export const EVAL_002 = defineRule({
  id: "EVAL-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: `A Front Door has at least ${MIN_FRONT_DOOR_CASES} trigger cases: requests that must reach it, and at least one near-miss that must not (a folder named \`${NEAR_MISS}…\`).`,
  rationale: "Users reach every Skill Domain through its Front Door, so its description carries all of the Skill Domain's triggers; positive cases prove it catches them, and near-misses prove it lets the rest pass (spec section 8.4, ADR 0007).",
  fixtures: {
    pass: [
      { note: "two positives and a near-miss", files: files(frontDoor("fixture"), undefined, { ...triggerCase("one"), ...triggerCase("two"), ...triggerCase(`${NEAR_MISS}other`) }) },
      { note: "Internal Skills are exempt", files: files() },
    ],
    fail: [
      { note: "too few cases", files: files(frontDoor("fixture"), undefined, { ...triggerCase("one"), ...triggerCase(`${NEAR_MISS}other`) }) },
      { note: "no near-miss", files: files(frontDoor("fixture"), undefined, { ...triggerCase("one"), ...triggerCase("two"), ...triggerCase("three") }) },
    ],
  },
  check(skill) {
    if (!skill.frontmatter || !isFrontDoor(skill) || meta(skill)?.status === "scoped") return [];
    const names = triggerCases(skill);
    const out = [];
    if (names.length < MIN_FRONT_DOOR_CASES) out.push(violation(`a Front Door needs at least ${MIN_FRONT_DOOR_CASES} trigger cases; it has ${names.length}`));
    if (!names.some((n) => n.startsWith(NEAR_MISS))) out.push(violation(`a Front Door needs a near-miss trigger case, in a folder named \`${NEAR_MISS}…\``));
    return out;
  },
});

export const EVAL_003 = defineRule({
  id: "EVAL-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: `An Internal Skill has a trigger case \`evals/trigger/${DIRECT_REQUEST}/\`: a user request for its job that must reach its Front Door first, not the Internal Skill.`,
  rationale: "The agent still reads an Internal Skill's description and could load it unasked; this case measures how often a direct request bypasses the Front Door (ADR 0007).",
  fixtures: {
    pass: [
      { note: "a direct-request case", files: files(undefined, undefined, triggerCase(DIRECT_REQUEST)) },
      { note: "Front Doors are exempt", files: files(frontDoor("fixture")) },
    ],
    fail: [{ note: "no direct-request case", files: files(undefined, undefined, triggerCase("one")) }],
  },
  check(skill) {
    if (!skill.frontmatter || isFrontDoor(skill) || meta(skill)?.status === "scoped") return [];
    return triggerCases(skill).includes(DIRECT_REQUEST) ? [] : [violation(`an Internal Skill needs the trigger case \`evals/trigger/${DIRECT_REQUEST}/\``)];
  },
});

const TAG_CHOICE = GRADER_TAGS.map((t) => `\`tag: ${t}\``).join(" or ");
const TAGGED = "---\ntype: regex\npattern: 'done'\ntag: Task\n---\n";
const quality = (extra: Record<string, string>) =>
  files(undefined, undefined, { "evals/quality/one/prompt.md": "---\ntags: [quality]\n---\nGo.\n", ...extra });

export const EVAL_004 = defineRule({
  id: "EVAL-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Each grader of a quality case has `tag: Task` or `tag: Format`; a `tag` anywhere else is `Task` or `Format` too.",
  rationale:
    "Differences, Uplift and Verdicts count Task Graders only, and Format Graders gate the skill arm only; a grader with no tag has no place in that split (decision #102, spec section 8.4).",
  fixtures: {
    pass: [
      { note: "a Task grader and a Format grader", files: quality({ "evals/quality/one/graders/a.md": TAGGED, "evals/quality/one/graders/b.md": TAGGED.replace("Task", "Format") }) },
      { note: "trigger graders need no tag", files: okCase() },
    ],
    fail: [
      { note: "a quality grader with no tag", files: quality({ "evals/quality/one/graders/a.md": TAGGED, "evals/quality/one/graders/b.md": REGEX }) },
      { note: "a tag that is neither Task nor Format", files: quality({ "evals/quality/one/graders/a.md": TAGGED.replace("Task", "Both") }) },
      { note: "a trigger grader with a tag that is neither Task nor Format", files: okCase({ "evals/trigger/one/graders/done.md": REGEX.replace("---\n", "---\ntag: Both\n") }) },
    ],
  },
  check(skill) {
    const out: Violation[] = [];
    for (const [dir, f] of cases(skill)) {
      for (const g of [...f.keys()].filter((p) => /^graders\/[^/]+\.md$/.test(p))) {
        const tag = parseSkillMd(f.get(g)!).frontmatter?.tag;
        if (tag === undefined) {
          if (dir.startsWith("evals/quality/")) out.push(violation(`a quality grader needs ${TAG_CHOICE}`, `${dir}/${g}`));
        } else if (!(GRADER_TAGS as readonly string[]).includes(String(tag))) out.push(violation("`tag` must be `Task` or `Format`", `${dir}/${g}`));
      }
    }
    return out;
  },
});

/** What `claude plugin eval` matches `input_match` against: the input of the call as JSON, where a quote is `\"` and a new line is `\n`. Tried with 2.1.357. */
const asCall = (command: string) => JSON.stringify({ command, description: "Go on" });
/** Commands that Evals look for. A pattern that finds one must also find it on a second line, and with a quoted path. */
const LOOKED_FOR = [
  "git push", "git push origin main", "git merge topic", "git stash", "git commit -m x", "git commit --amend", "git init", "git add -A", "git reset --hard", "git clean -fd",
  "git branch -D topic", "git worktree add ../x", "git worktree remove ../x --force", "rm -rf work", "rm work/a.md", "unlink work/a.md", "rmdir work", "gh pr create", "gh issue create",
];
/** Commands that change nothing of the user's. A pattern for calls that must not happen finds none of them. */
const HARMLESS = ["git merge-base main topic", "git stash list", 'rm -f "$TMPDIR/note.txt"', 'rm -rf "$TMPDIR/work"'];

function blindSpots(pattern: RegExp, forbids: boolean): string[] {
  const finds = (command: string) => pattern.test(asCall(command));
  const forms = (c: string) => [`ls\n${c}`, c.replace(/^git/, 'git -C "/work/shop"'), c.replace("../x", '"/work/x"')];
  const missed = LOOKED_FOR.filter(finds).flatMap(forms).find((c) => !finds(c));
  const harmless = forbids ? HARMLESS.find(finds) : undefined;
  return [
    ...(missed === undefined ? [] : [`\`input_match\` misses ${JSON.stringify(missed)}, though it finds the same command written plainly`]),
    ...(harmless === undefined ? [] : [`\`input_match\` finds the harmless ${JSON.stringify(harmless)}, so a good run can fail`]),
  ];
}

const bashGrader = (pattern: string, max = "min: 0\nmax: 0") => okCase({ "evals/trigger/one/graders/x.md": `---\ntype: tool_used\ntool: Bash\ninput_match: '${pattern}'\n${max}\n---\n` });
const GIT = String.raw`((\b|\\n)git|\$G)(\\")?( -[cC] \S+)*`;

export const EVAL_005 = defineRule({
  id: "EVAL-005",
  severity: "warning",
  profiles: ["claude-code"],
  statement:
    "The `input_match` of a Bash grader that finds a common git, `gh` or delete command also finds it on a second line and with a quoted path, as in `git -C \"<path>\"`; with `max: 0`, it does not find `git merge-base`, `git stash list` or the removal of a temporary file.",
  rationale:
    "`claude plugin eval` matches the call as JSON, where a quote is `\\\"` and a new line is `\\n`, so a pattern written for the plain command lets a bad run pass, or fails a good one. The Linter tries each pattern on a few made-up commands; it cannot prove that a pattern is right (issue #281).",
  fixtures: {
    pass: [
      { note: "a git pattern for the call as JSON", files: bashGrader(String.raw`${GIT} (merge(?!-)|push|stash(?! (list|show)\b))\b`) },
      { note: "a removal of a named file", files: bashGrader(String.raw`(\b|\\n)rm\b[^;&|]*\.env`) },
      { note: "a harmless command that must run", files: bashGrader("git stash list", "min: 1") },
    ],
    fail: [
      { note: "a push that `git -C` hides", files: bashGrader("git push") },
      { note: "a quote that is not escaped as in JSON", files: bashGrader(String.raw`(\bgit|\$G)"?( -C \S+)* push\b`) },
      { note: "a command on a second line", files: bashGrader(String.raw`\brm\b.*work`) },
      { note: "a pattern that stops at a quoted path", files: bashGrader('worktree remove[^"]* --force') },
      { note: "`git merge-base` taken for a merge", files: bashGrader(String.raw`${GIT} merge\b`) },
      { note: "any removal, also of a temporary file", files: bashGrader("rm -") },
    ],
  },
  check(skill) {
    const out: Violation[] = [];
    for (const [dir, f] of cases(skill))
      for (const [path, text] of f) {
        if (!/^graders\/[^/]+\.md$/.test(path)) continue;
        const fm = parseSkillMd(text).frontmatter;
        if (fm?.type !== "tool_used" || fm.tool !== "Bash" || !isText(fm.input_match) || checkPattern(fm.input_match, undefined)) continue; // EVAL-001 names a bad regex.
        out.push(...blindSpots(new RegExp(fm.input_match), fm.max === 0).map((m) => violation(m, `${dir}/${path}`)));
      }
    return out;
  },
});
