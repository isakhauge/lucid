import { GRADER_TAGS } from "../../eval/stage";
import { defineRule, type Violation } from "../registry";
import { parseSkillMd, type Skill } from "../skill";
import { files, frontDoor } from "./fixture";
import { isFrontDoor, meta, violation } from "./util";

/** prompt.md frontmatter keys `claude plugin eval` accepts; an unknown key fails the case there. */
const PROMPT_KEYS = [
  "schema_version", "name", "description", "tags", "plugins", "runs", "expected_outcome",
  "model", "max_turns", "timeout_seconds", "allowed_tools", "disallowed_tools", "append_system_prompt", "env",
];
const COMMON_GRADER_KEYS = ["type", "weight", "arm", "tag"];
/** Grader types, with their options and the options they need. */
const GRADERS: Record<string, { options: string[]; required: string[] }> = {
  regex: { options: ["pattern", "flags", "match", "target"], required: ["pattern"] },
  tool_used: { options: ["tool", "input_match", "min", "max"], required: ["tool"] },
  tool_order: { options: ["before", "after"], required: ["before", "after"] },
  file_exists: { options: ["path", "exists"], required: ["path"] },
  llm: { options: ["focus"], required: [] },
  baseline: { options: ["focus"], required: [] },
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
  if (typeof pattern !== "string") return "`pattern` must be a string";
  try {
    new RegExp(pattern, typeof flags === "string" ? flags : undefined);
    return undefined;
  } catch (err) {
    return `\`pattern\` is not a JavaScript regex: ${(err as Error).message}`;
  }
}

/** Problems in one grader file. */
function checkGrader(path: string, text: string): Violation[] {
  const { frontmatter: fm, body } = parseSkillMd(text);
  if (!fm) return [violation("a grader needs YAML frontmatter with `type`", path)];
  const type = String(fm.type ?? "");
  const spec = GRADERS[type];
  if (!spec) return [violation(`grader type "${type}" is not one of ${Object.keys(GRADERS).join(", ")}`, path)];
  const out: Violation[] = [];
  for (const key of Object.keys(fm))
    if (!COMMON_GRADER_KEYS.includes(key) && !spec.options.includes(key)) out.push(violation(`\`${key}\` is not an option of a ${type} grader`, path));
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
  if (fm.arm !== undefined && fm.arm !== "with-only" && fm.arm !== "both") out.push(violation("`arm` is `with-only` or `both`", path));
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
    "Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys and grader types `claude plugin eval` accepts, with valid regexes and no `max` below `min` (1 when left out).",
  rationale:
    "A malformed case fails only when a paid run loads it. Checking the format in the Linter costs nothing, so every PR runs it, forks included (spec section 8.7).",
  fixtures: {
    pass: [
      { note: "a case with a regex grader", files: okCase() },
      { note: "skills/ in a repo case", files: okCase({ "evals/trigger/one/prompt.md": "---\ntags: [trigger, repo]\n---\nGo.\n", "evals/trigger/one/skills/b-skill/SKILL.md": "x\n" }) },
      { note: "a tool never called", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: tool_used\ntool: Write\nmin: 0\nmax: 0\n---\n" }) },
      { note: "an llm grader with a rubric", files: okCase({ "evals/trigger/one/graders/rubric.md": "---\ntype: llm\n---\nPASS when the reply is short.\n" }) },
    ],
    fail: [
      { note: "no grader", files: files(undefined, undefined, { "evals/trigger/one/prompt.md": PROMPT }) },
      { note: "unknown prompt key", files: okCase({ "evals/trigger/one/prompt.md": "---\ntimeout: 5\n---\nGo.\n" }) },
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
        const { frontmatter: fm, frontmatterError } = parseSkillMd(prompt);
        if (fm === null) out.push(violation(`prompt.md frontmatter does not parse: ${frontmatterError}`, `${dir}/prompt.md`));
        for (const key of Object.keys(fm ?? {})) if (!PROMPT_KEYS.includes(key)) out.push(violation(`\`${key}\` is not a prompt.md key`, `${dir}/prompt.md`));
        const runs = fm?.runs;
        if (runs !== undefined && !(Number.isInteger(runs) && (runs as number) >= 1 && (runs as number) <= 50)) out.push(violation("`runs` is 1 to 50", `${dir}/prompt.md`));
        const turns = fm?.max_turns;
        if (turns !== undefined && !(Number.isInteger(turns) && (turns as number) >= 1 && (turns as number) <= 200)) out.push(violation("`max_turns` is 1 to 200", `${dir}/prompt.md`));
      }
      // A case's skills/ folder is laid over the repo copy's skills, so only a case tagged `repo` may have one.
      const tags = prompt === undefined ? [] : ((parseSkillMd(prompt).frontmatter?.tags as unknown[] | undefined) ?? []).map(String);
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
  severity: "warning",
  // A new error-severity rule ships as a warning for one Release (spec section 7, Rollout); 0.7.0 ships the warning.
  promotesIn: "0.8.0",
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
