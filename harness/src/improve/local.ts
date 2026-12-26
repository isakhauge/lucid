import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { HarnessConfig } from "../core/config";
import { loadCorpus } from "../lint/corpus";
import { lint } from "../lint/lint";
import { RULES } from "../lint/rules";
import { contentHash } from "../store/fingerprint";
import type { QueryConfig } from "../store/queries";
import { detectFindings, queueFindings, type QueueResult, undecided } from "./findings";

/** The SKILL.md content hash of a skill, or of both skills of a merge pair (`a+b`). */
export function skillHash(skillsDir: string, skill: string): string {
  return contentHash(
    skill
      .split("+")
      .map((s) => join(skillsDir, s, "SKILL.md"))
      .map((f) => (existsSync(f) ? readFileSync(f, "utf8") : "missing"))
      .join("\0"),
  );
}

/** When a skill's SKILL.md first entered git, in unix ms. */
export function bornAt(repoRoot: string, skillsPrefix: string, skill: string): number | undefined {
  const r = Bun.spawnSync(["git", "log", "--diff-filter=A", "--format=%ct", "--", `${skillsPrefix}${skill}/SKILL.md`], { cwd: repoRoot });
  const lines = r.stdout.toString().trim().split("\n").filter(Boolean);
  return lines.length ? Number(lines.at(-1)) * 1000 : undefined;
}

/** Finds the Findings for the repo's own skills and queues them. Costs nothing. */
export function detectAndQueue(db: Database, repoRoot: string, skillsDir: string, skillsPrefix: string, config: HarnessConfig, now = Date.now()): QueueResult & { findings: number } {
  const corpus = loadCorpus(repoRoot, skillsDir, skillsPrefix);
  const warnings = lint(corpus, RULES).findings.filter((f) => f.severity === "warning" && f.skill && (f.ruleId.startsWith("SIZE-") || f.ruleId === "LANG-004"));
  const overBudget = [...new Set(warnings.map((w) => w.skill))].map((skill) => ({ skill, rules: [...new Set(warnings.filter((w) => w.skill === skill).map((w) => w.ruleId))] }));
  const cfg = config.improvement as unknown as QueryConfig;
  const findings = detectFindings(db, {
    config: cfg,
    now,
    skillBornAt: (s) => bornAt(repoRoot, skillsPrefix, s),
    overBudget,
  });
  const exists = (s: string) => existsSync(join(skillsDir, s, "SKILL.md"));
  return { findings: findings.filter((f) => f.skill.split("+").every(exists)).length, ...queueFindings(db, findings, (s) => skillHash(skillsDir, s), config.improvement.resurfaceWorsening ?? 0.5, now, exists, undecided(db, cfg, now)) };
}
