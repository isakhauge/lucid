import type { Corpus } from "./corpus";
import type { Skill } from "./skill";

export type Severity = "error" | "warning";
export type Profile = "claude-code" | "portable";

/**
 * Files for a fixture. A skill rule reads them as one skill: { "SKILL.md": "...", "references/x.md": "..." }.
 * A Plugin rule reads them as repo files: { "GLOSSARY.md": "...", "skills/<name>/SKILL.md": "..." }.
 */
export interface Fixture {
  /** Folder name; defaults to "fixture-skill". */
  name?: string;
  /** What the fixture shows; used as the Standard's example caption. */
  note: string;
  files: Record<string, string>;
  /** For a Plugin rule: the local denylist the fixture runs with (PRIV-001). */
  denylist?: string[];
}

export interface Finding {
  ruleId: string;
  severity: Severity;
  /** Skill name; "" for a repo file outside every skill. */
  skill: string;
  /** Path inside the skill, e.g. "SKILL.md"; the repo path when skill is "". */
  file: string;
  message: string;
  /** The rule's anchor in the Standard, e.g. standard/frontmatter.md#fm-001. */
  link?: string;
}

export interface Violation {
  file: string;
  message: string;
}

/** A Plugin rule's violation; skill and file come from `locate`. */
export interface CorpusViolation extends Violation {
  skill: string;
}

interface RuleBase {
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
}

/** A rule that checks one skill at a time. */
export interface SkillRuleSpec extends RuleBase {
  /** Returns one violation per problem; an empty list means the skill passes. */
  check(skill: Skill): Violation[];
}

/** A rule that checks the Plugin as a whole: every repo file, or what skills share. */
export interface CorpusRuleSpec extends RuleBase {
  /** True when the rule limits what all skills share, so that a lint of a few named skills reports it too. */
  wholePlugin?: boolean;
  checkCorpus(corpus: Corpus): CorpusViolation[];
}

export type RuleSpec = SkillRuleSpec | CorpusRuleSpec;
export type Rule = RuleSpec & { area: string };

export const isCorpusRule = (r: RuleSpec): r is CorpusRuleSpec & { area: string } => "checkCorpus" in r;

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

/** The rule's severity for a finding in this skill: relaxIn turns an error into a warning. */
function severityFor(rule: Rule, skill: Skill | undefined): Severity {
  const meta = skill?.frontmatter?.metadata as Record<string, unknown> | undefined;
  const status = typeof meta === "object" && meta !== null ? meta.status : undefined;
  return rule.relaxIn?.some((s) => s === status) ? "warning" : rule.severity;
}

/** Runs one skill rule on one skill; a Plugin rule returns nothing here. */
export function runRule(rule: Rule, skill: Skill): Finding[] {
  if (isCorpusRule(rule)) return [];
  const severity = severityFor(rule, skill);
  return rule.check(skill).map((v) => ({ ruleId: rule.id, severity, skill: skill.name, ...v }));
}

/** Runs one Plugin rule; a skill rule returns nothing here. */
export function runCorpusRule(rule: Rule, corpus: Corpus): Finding[] {
  if (!isCorpusRule(rule)) return [];
  return rule.checkCorpus(corpus).map((v) => ({
    ruleId: rule.id,
    severity: severityFor(rule, corpus.skills.find((s) => s.name === v.skill)),
    ...v,
  }));
}
