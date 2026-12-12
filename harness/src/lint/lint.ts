import type { Finding, Profile, Rule } from "./registry";
import { runRule } from "./registry";
import type { Skill } from "./skill";

export interface LintReport {
  profile: Profile;
  skills: number;
  findings: Finding[];
  errors: number;
  warnings: number;
}

/** Runs every rule in the Profile over every skill. */
export function lint(skills: Skill[], rules: Rule[], profile: Profile = "claude-code"): LintReport {
  const active = rules.filter((r) => r.profiles.includes(profile));
  const findings = skills.flatMap((s) => active.flatMap((r) => runRule(r, s)));
  return {
    profile,
    skills: skills.length,
    findings,
    errors: findings.filter((f) => f.severity === "error").length,
    warnings: findings.filter((f) => f.severity === "warning").length,
  };
}

/** One line per finding, then a summary line. */
export function formatReport(report: LintReport): string {
  const lines = report.findings.map((f) => `${f.skill}/${f.file}: ${f.severity} ${f.ruleId} ${f.message}`);
  lines.push(`${report.skills} skill(s), ${report.errors} error(s), ${report.warnings} warning(s) [${report.profile}]`);
  return lines.join("\n");
}
