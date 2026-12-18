import { describe, expect, test } from "bun:test";
import { corpusFromFiles } from "../src/lint/corpus";
import { type Fixture, type Rule, isCorpusRule, runCorpusRule, runRule } from "../src/lint/registry";
import { RULES } from "../src/lint/rules";
import { skillFromFiles } from "../src/lint/skill";

/** A skill rule reads a fixture as one skill; a Plugin rule reads it as repo files. */
const run = (rule: Rule, f: Fixture) =>
  isCorpusRule(rule)
    ? runCorpusRule(rule, corpusFromFiles(f.files, "skills/", f.denylist))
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
