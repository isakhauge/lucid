import { describe, expect, test } from "bun:test";
import { collectionFromFiles } from "../src/lint/collection";
import { type Fixture, type Rule, isCollectionRule, runCollectionRule, runRule } from "../src/lint/registry";
import { RULES } from "../src/lint/rules";
import { skillFromFiles } from "../src/lint/skill";

/** A skill rule reads a fixture as one skill; a Collection rule reads it as repo files. */
const run = (rule: Rule, f: Fixture) =>
  isCollectionRule(rule)
    ? runCollectionRule(rule, collectionFromFiles(f.files, "skills/", f.denylist))
    : runRule(rule, skillFromFiles(f.name ?? "fixture-skill", f.files));

// Every rule proves itself on its own fixtures: passing ones raise nothing, failing ones raise at least one finding.
for (const rule of RULES) {
  describe(rule.id, () => {
    for (const f of rule.fixtures.pass) {
      test(`passes: ${f.note}`, () => {
        expect(run(rule, f)).toEqual([]);
      });
    }
    for (const f of rule.fixtures.fail) {
      test(`fails: ${f.note}`, () => {
        const findings = run(rule, f);
        expect(findings.length).toBeGreaterThan(0);
        for (const finding of findings) expect(finding.ruleId).toBe(rule.id);
      });
    }
  });
}
