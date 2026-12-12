import type { Skill } from "./skill";

export type Severity = "error" | "warning";
export type Profile = "claude-code" | "portable";

/** A skill given as files, for fixtures: { "SKILL.md": "...", "references/x.md": "..." }. */
export interface Fixture {
  /** Folder name; defaults to "fixture-skill". */
  name?: string;
  /** What the fixture shows; used as the Standard's example caption. */
  note: string;
  files: Record<string, string>;
}

export interface Finding {
  ruleId: string;
  severity: Severity;
  skill: string;
  /** Relative file path inside the skill, e.g. "SKILL.md". */
  file: string;
  message: string;
}

export interface RuleSpec {
  /** `<AREA>-<NNN>`, e.g. FM-001. */
  id: string;
  severity: Severity;
  profiles: Profile[];
  /** One line: what the rule requires. */
  statement: string;
  /** Why the rule exists; cites ADRs or research. */
  rationale: string;
  /** Release in which a warning becomes an error (Standard rollout). */
  promotesIn?: string;
  /** Skill statuses in which an error is reported as a warning (spec section 14: `migrating` body and size rules). */
  relaxIn?: ("scoped" | "migrating")[];
  fixtures: { pass: Fixture[]; fail: Fixture[] };
  /** Returns one message per violation; an empty list means the skill passes. */
  check(skill: Skill): { file: string; message: string }[];
}

export interface Rule extends RuleSpec {
  area: string;
}

export const RULE_ID = /^([A-Z]{2,5})-(\d{3})$/;

/** Validates a rule definition; throws on a bad id or missing fixtures. */
export function defineRule(spec: RuleSpec): Rule {
  const m = RULE_ID.exec(spec.id);
  if (!m) throw new Error(`Rule id "${spec.id}" must match <AREA>-<NNN>`);
  if (spec.profiles.length === 0) throw new Error(`${spec.id}: at least one Profile required`);
  if (spec.statement.trim() === "" || spec.rationale.trim() === "")
    throw new Error(`${spec.id}: statement and rationale required`);
  if (spec.fixtures.pass.length === 0 || spec.fixtures.fail.length === 0)
    throw new Error(`${spec.id}: needs at least one passing and one failing fixture`);
  if (spec.promotesIn !== undefined && spec.severity !== "warning")
    throw new Error(`${spec.id}: promotesIn only applies to a warning`);
  return { ...spec, area: m[1]! };
}

/** Builds a registry; throws on duplicate ids. */
export function createRegistry(rules: Rule[]): Rule[] {
  const seen = new Set<string>();
  for (const r of rules) {
    if (seen.has(r.id)) throw new Error(`Duplicate rule id ${r.id}`);
    seen.add(r.id);
  }
  return [...rules].sort((a, b) => a.id.localeCompare(b.id));
}

/** Runs one rule on one skill. */
export function runRule(rule: Rule, skill: Skill): Finding[] {
  const meta = skill.frontmatter?.metadata as Record<string, unknown> | undefined;
  const status = typeof meta === "object" && meta !== null ? meta.status : undefined;
  const relaxed = rule.relaxIn?.some((s) => s === status) ?? false;
  const severity: Severity = relaxed ? "warning" : rule.severity;
  return rule.check(skill).map((v) => ({ ruleId: rule.id, severity, skill: skill.name, ...v }));
}
