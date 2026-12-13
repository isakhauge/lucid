import { defineRule, type Violation } from "../registry";
import { parseSkillMd, type Skill } from "../skill";
import { files } from "./fixture";
import { violation } from "./util";

/** prompt.md frontmatter keys `claude plugin eval` accepts; an unknown key fails the case there. */
const PROMPT_KEYS = [
  "schema_version", "name", "description", "tags", "plugins", "runs", "expected_outcome",
  "model", "max_turns", "timeout_seconds", "allowed_tools", "disallowed_tools", "append_system_prompt", "env",
];
const COMMON_GRADER_KEYS = ["type", "weight", "arm"];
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
    "Each eval case is a folder in `evals/trigger/` or `evals/quality/` with a `prompt.md` (or `case.yaml`) and at least one grader, using only the keys and grader types `claude plugin eval` accepts, with valid regexes.",
  rationale:
    "A malformed case fails only when a paid run loads it. Checking the format in the Linter costs nothing, so every PR runs it, forks included (spec section 8.7).",
  fixtures: {
    pass: [
      { note: "a case with a regex grader", files: okCase() },
      { note: "skills/ in a repo case", files: okCase({ "evals/trigger/one/prompt.md": "---\ntags: [trigger, repo]\n---\nGo.\n", "evals/trigger/one/skills/b-skill/SKILL.md": "x\n" }) },
      { note: "an llm grader with a rubric", files: okCase({ "evals/trigger/one/graders/rubric.md": "---\ntype: llm\n---\nPASS when the reply is short.\n" }) },
    ],
    fail: [
      { note: "no grader", files: files(undefined, undefined, { "evals/trigger/one/prompt.md": PROMPT }) },
      { note: "unknown prompt key", files: okCase({ "evals/trigger/one/prompt.md": "---\ntimeout: 5\n---\nGo.\n" }) },
      { note: "unknown grader type", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: exact\n---\n" }) },
      { note: "missing option", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: tool_used\n---\n" }) },
      { note: "bad regex", files: okCase({ "evals/trigger/one/graders/x.md": "---\ntype: regex\npattern: '(['\n---\n" }) },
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

export const EVAL_002 = defineRule({
  id: "EVAL-002",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "A skill with scripts and no `evals/quality/` case is a Script Skill: it has a test file `scripts/*.test.ts`, whose tests stand in for its quality cases.",
  rationale:
    "A Script Skill's body only runs its own script, so a model-run quality case would grade a deterministic program at a model's price. Its Bun tests check the same behavior for free, so the Linter asks for them instead (spec section 3.8).",
  fixtures: {
    pass: [
      { note: "a quality case", files: files(undefined, undefined, { "evals/quality/one/prompt.md": PROMPT, "evals/quality/one/graders/done.md": REGEX }) },
      { note: "no scripts", files: okCase() },
      { note: "a Script Skill with a test", files: okCase({ "scripts/run.ts": "export {};\n", "scripts/run.test.ts": "export {};\n" }) },
    ],
    fail: [
      { note: "no quality case and no test", files: okCase({ "scripts/run.ts": "export {};\n" }) },
      { note: "a test in a subfolder of scripts/", files: okCase({ "scripts/run.ts": "export {};\n", "scripts/lib/run.test.ts": "export {};\n" }) },
    ],
  },
  check(skill) {
    const keys = [...skill.files.keys()];
    if (!keys.some((p) => p.startsWith("scripts/")) || keys.some((p) => p.startsWith("evals/quality/"))) return [];
    if (keys.some((p) => /^scripts\/[^/]+\.test\.ts$/.test(p))) return [];
    return [violation("a skill with no quality case needs a test file `scripts/*.test.ts`", "evals/quality")];
  },
});
