import { ruleLink } from "../standard/areas";
import type { Corpus } from "./corpus";
import { denylistNote } from "./privacy";
import type { Finding, Profile, Rule } from "./registry";
import { isCorpusRule, runCorpusRule, runRule } from "./registry";
import { listingChars, SKILL_LISTING_CHARS } from "./rules/size";

export interface LintReport {
  profile: Profile;
  /** The Skill Standard version the rules come from. */
  standard?: string;
  skills: number;
  findings: Finding[];
  errors: number;
  warnings: number;
  /** How many terms the local denylist has; null when there is none, so PRIV-001 did not run. */
  denylist: number | null;
  /** The room in the skill listing (SIZE-005), for a lint of the whole Plugin's source skills. */
  listing?: { used: number; limit: number };
}

/**
 * Runs every rule in the Profile: skill rules over each skill, Corpus rules once over the Plugin.
 * With `only`, checks those skills and keeps only their findings, and those of a rule that limits what all skills share.
 */
export function lint(corpus: Corpus, rules: Rule[], profile: Profile = "claude-code", only: string[] = []): LintReport {
  const active = rules.filter((r) => r.profiles.includes(profile));
  const skills = only.length === 0 ? corpus.skills : corpus.skills.filter((s) => only.includes(s.name));
  const raw = [
    ...skills.flatMap((s) => active.flatMap((r) => runRule(r, s))),
    ...active.flatMap((r) =>
      runCorpusRule(r, corpus).filter((f) => only.length === 0 || only.includes(f.skill) || (isCorpusRule(r) && r.wholePlugin)),
    ),
  ];
  const findings = raw.map((f) => ({ ...f, link: ruleLink(f.ruleId) }));
  return {
    profile,
    standard: corpus.standardVersion,
    skills: skills.length,
    findings,
    errors: findings.filter((f) => f.severity === "error").length,
    warnings: findings.filter((f) => f.severity === "warning").length,
    denylist: corpus.denylist?.length ?? null,
    ...(profile === "claude-code" && !corpus.partial ? { listing: { used: listingChars(corpus.skills), limit: SKILL_LISTING_CHARS } } : {}),
  };
}

/** One line per finding, then the room in the skill listing, the denylist and a summary line. */
export function formatReport(report: LintReport): string {
  const lines = report.findings.map((f) => `${f.skill === "" ? "" : `${f.skill}/`}${f.file}: ${f.severity} ${f.ruleId} ${f.message} (${f.link})`);
  const n = (x: number) => x.toLocaleString("en-US");
  if (report.listing) lines.push(`Skill listing: ${n(report.listing.used)} of ${n(report.listing.limit)} characters, ${n(report.listing.limit - report.listing.used)} left (SIZE-005)`);
  lines.push(denylistNote(report.denylist));
  const standard = report.standard ? `, Standard ${report.standard}` : "";
  lines.push(`${report.skills} skill(s), ${report.errors} error(s), ${report.warnings} warning(s) [${report.profile}${standard}]`);
  return lines.join("\n");
}
