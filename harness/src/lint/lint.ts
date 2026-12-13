import { ruleLink } from "../standard/areas";
import type { Collection } from "./collection";
import type { Finding, Profile, Rule } from "./registry";
import { runCollectionRule, runRule } from "./registry";

export interface LintReport {
  profile: Profile;
  /** The Skill Standard version the rules come from. */
  standard?: string;
  skills: number;
  findings: Finding[];
  errors: number;
  warnings: number;
}

/**
 * Runs every rule in the Profile: skill rules over each skill, Collection rules once over the Collection.
 * With `only`, checks those skills and keeps only their findings.
 */
export function lint(collection: Collection, rules: Rule[], profile: Profile = "claude-code", only: string[] = []): LintReport {
  const active = rules.filter((r) => r.profiles.includes(profile));
  const skills = only.length === 0 ? collection.skills : collection.skills.filter((s) => only.includes(s.name));
  const raw = [
    ...skills.flatMap((s) => active.flatMap((r) => runRule(r, s))),
    ...active
      .flatMap((r) => runCollectionRule(r, collection))
      .filter((f) => only.length === 0 || only.includes(f.skill)),
  ];
  const findings = raw.map((f) => ({ ...f, link: ruleLink(f.ruleId) }));
  return {
    profile,
    standard: collection.standardVersion,
    skills: skills.length,
    findings,
    errors: findings.filter((f) => f.severity === "error").length,
    warnings: findings.filter((f) => f.severity === "warning").length,
  };
}

/** One line per finding, then a summary line. */
export function formatReport(report: LintReport): string {
  const lines = report.findings.map((f) => `${f.skill === "" ? "" : `${f.skill}/`}${f.file}: ${f.severity} ${f.ruleId} ${f.message} (${f.link})`);
  const standard = report.standard ? `, Standard ${report.standard}` : "";
  lines.push(`${report.skills} skill(s), ${report.errors} error(s), ${report.warnings} warning(s) [${report.profile}${standard}]`);
  return lines.join("\n");
}
