import { defineRule, type CollectionViolation } from "../registry";
import type { Skill } from "../skill";
import { skillMd, VALID, VALID_METADATA } from "./fixture";
import { meta } from "./util";

export const PLUGIN = "isakhauge-skills";
const REFERENCE = new RegExp(`${PLUGIN}:([a-z0-9]+(?:-[a-z0-9]+)*)`, "g");

/** The skill names a skill declares in `metadata.requires`. */
export function declared(skill: Skill): string[] {
  const r = meta(skill)?.requires;
  if (typeof r !== "string") return [];
  return r.trim().split(/\s+/).filter((x) => x.startsWith(`${PLUGIN}:`)).map((x) => x.slice(PLUGIN.length + 1));
}

/** Skill names referenced as `isakhauge-skills:<name>` in the body and the skill's other markdown files, with the first file of each. */
export function referenced(skill: Skill): Map<string, string> {
  const out = new Map<string, string>();
  // Eval prompts are what a person types, not references the skill makes, so evals/ is left out.
  const texts: [string, string][] = [["SKILL.md", skill.body], ...[...skill.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
  for (const [file, text] of texts) for (const m of text.matchAll(REFERENCE)) if (m[1] !== skill.name && !out.has(m[1]!)) out.set(m[1]!, file);
  return out;
}

/** A fixture skill at skills/<name>/ that requires the given skills and has the given body. */
function skillAt(name: string, requires: string[] = [], body = "1. Do the job.\n") {
  const metadata = requires.length > 0 ? { ...VALID_METADATA, requires: requires.map((r) => `${PLUGIN}:${r}`).join(" ") } : VALID_METADATA;
  return { [`skills/${name}/SKILL.md`]: skillMd({ ...VALID, name, metadata }, body) };
}

const perSkill = (c: { skills: Skill[] }, check: (s: Skill, names: Set<string>) => string[]): CollectionViolation[] => {
  const names = new Set(c.skills.map((s) => s.name));
  return c.skills.flatMap((s) => check(s, names).map((message) => ({ skill: s.name, file: "SKILL.md", message })));
};

export const REQ_001 = defineRule({
  id: "REQ-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Every skill in `metadata.requires` exists in the Collection.",
  rationale: "A reference to a skill that does not exist fails at run time, after the agent has started the job (spec section 4).",
  fixtures: {
    pass: [{ note: "target exists", files: { ...skillAt("a-skill", ["b-skill"]), ...skillAt("b-skill") } }],
    fail: [{ note: "target missing", files: skillAt("a-skill", ["b-skill"]) }],
  },
  checkCollection: (c) => perSkill(c, (s, names) => declared(s).filter((n) => !names.has(n)).map((n) => `requires \`${PLUGIN}:${n}\`, which does not exist`)),
});

/** Skills on a cycle of `requires`, each with the cycle it sits on. */
export function cycles(skills: Skill[]): Map<string, string[]> {
  const graph = new Map(skills.map((s) => [s.name, declared(s)]));
  const out = new Map<string, string[]>();
  for (const start of graph.keys()) {
    // Depth-first search for a path from start back to start.
    const stack: { node: string; path: string[] }[] = [{ node: start, path: [start] }];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const { node, path } = stack.pop()!;
      for (const next of graph.get(node) ?? []) {
        if (next === start) {
          out.set(start, [...path, start]);
          stack.length = 0;
          break;
        }
        if (!seen.has(next)) {
          seen.add(next);
          stack.push({ node: next, path: [...path, next] });
        }
      }
    }
  }
  return out;
}

export const REQ_002 = defineRule({
  id: "REQ-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "The `requires` graph has no cycle.",
  rationale: "Skills that require each other in a loop have no order to load or build in, and usually mean one job split badly (spec section 4).",
  fixtures: {
    pass: [{ note: "a chain", files: { ...skillAt("a-skill", ["b-skill"]), ...skillAt("b-skill", ["c-skill"]), ...skillAt("c-skill") } }],
    fail: [
      { note: "two skills", files: { ...skillAt("a-skill", ["b-skill"]), ...skillAt("b-skill", ["a-skill"]) } },
      { note: "three skills", files: { ...skillAt("a-skill", ["b-skill"]), ...skillAt("b-skill", ["c-skill"]), ...skillAt("c-skill", ["a-skill"]) } },
    ],
  },
  checkCollection(c) {
    const found = cycles(c.skills);
    return perSkill(c, (s) => (found.has(s.name) ? [`requires a cycle: ${found.get(s.name)!.join(" -> ")}`] : []));
  },
});

export const REQ_003 = defineRule({
  id: "REQ-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: `Every \`${PLUGIN}:<name>\` reference in a skill's markdown is declared in its \`metadata.requires\`.`,
  rationale: "Declared references are what the Linter checks and what the Portable Export rewrites; an undeclared one escapes both (spec section 4).",
  fixtures: {
    pass: [
      { note: "declared", files: { ...skillAt("a-skill", ["b-skill"], `1. Run \`/${PLUGIN}:b-skill\`.\n`), ...skillAt("b-skill") } },
      { note: "an eval prompt is input, not a reference", files: { ...skillAt("a-skill"), "skills/a-skill/evals/trigger/one/prompt.md": `/${PLUGIN}:b-skill go\n`, ...skillAt("b-skill") } },
    ],
    fail: [
      { note: "undeclared, in the body", files: { ...skillAt("a-skill", [], `1. Run \`/${PLUGIN}:b-skill\`.\n`), ...skillAt("b-skill") } },
      {
        note: "undeclared, in a reference",
        files: { ...skillAt("a-skill"), "skills/a-skill/references/next.md": `Then run ${PLUGIN}:b-skill.\n`, ...skillAt("b-skill") },
      },
    ],
  },
  checkCollection(c) {
    const out: CollectionViolation[] = [];
    for (const s of c.skills) {
      const has = new Set(declared(s));
      for (const [name, file] of referenced(s))
        if (!has.has(name)) out.push({ skill: s.name, file, message: `references \`${PLUGIN}:${name}\` but does not declare it in \`metadata.requires\`` });
    }
    return out;
  },
});
