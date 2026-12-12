import { describe, expect, test } from "bun:test";
import { runRule } from "../src/lint/registry";
import { RULES } from "../src/lint/rules";
import { skillFromFiles } from "../src/lint/skill";

// Every rule proves itself on its own fixtures: passing ones raise nothing, failing ones raise at least one finding.
for (const rule of RULES) {
  describe(rule.id, () => {
    for (const f of rule.fixtures.pass) {
      test(`passes: ${f.note}`, () => {
        expect(runRule(rule, skillFromFiles(f.name ?? "fixture-skill", f.files))).toEqual([]);
      });
    }
    for (const f of rule.fixtures.fail) {
      test(`fails: ${f.note}`, () => {
        const findings = runRule(rule, skillFromFiles(f.name ?? "fixture-skill", f.files));
        expect(findings.length).toBeGreaterThan(0);
        for (const finding of findings) expect(finding.ruleId).toBe(rule.id);
      });
    }
  });
}
