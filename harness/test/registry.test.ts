import { describe, expect, test } from "bun:test";
import { createRegistry, defineRule, runRule, type RuleSpec } from "../src/lint/registry";
import { parseSkillMd, skillFromFiles } from "../src/lint/skill";

const base: RuleSpec = {
  id: "TST-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A statement.",
  rationale: "A rationale.",
  fixtures: {
    pass: [{ note: "ok", files: { "SKILL.md": "---\nname: a\n---\n" } }],
    fail: [{ note: "bad", files: {} }],
  },
  check: () => [],
};

describe("defineRule", () => {
  test("accepts a complete rule and derives its area", () => {
    expect(defineRule(base).area).toBe("TST");
  });

  test("refuses a rule without a passing fixture", () => {
    expect(() => defineRule({ ...base, fixtures: { pass: [], fail: base.fixtures.fail } })).toThrow(/fixture/);
  });

  test("refuses a rule without a failing fixture", () => {
    expect(() => defineRule({ ...base, fixtures: { pass: base.fixtures.pass, fail: [] } })).toThrow(/fixture/);
  });

  test("refuses a malformed id", () => {
    for (const id of ["tst-001", "TST-1", "TST001", "T-001"]) expect(() => defineRule({ ...base, id })).toThrow(/AREA/);
  });

  test("refuses promotesIn on an error", () => {
    expect(() => defineRule({ ...base, promotesIn: "0.3.0" })).toThrow(/promotesIn/);
  });

  test("refuses a rule with no Profile or an empty statement", () => {
    expect(() => defineRule({ ...base, profiles: [] })).toThrow(/Profile/);
    expect(() => defineRule({ ...base, statement: " " })).toThrow(/statement/);
  });
});

describe("runRule", () => {
  test("relaxIn reports an error as a warning for a migrating skill only", () => {
    const rule = defineRule({ ...base, relaxIn: ["migrating"], check: () => [{ file: "SKILL.md", message: "x" }] });
    const skill = (status: string) => skillFromFiles("s", { "SKILL.md": `---\nmetadata: {status: ${status}}\n---\n` });
    expect(runRule(rule, skill("migrating"))[0]?.severity).toBe("warning");
    expect(runRule(rule, skill("active"))[0]?.severity).toBe("error");
  });
});

describe("createRegistry", () => {
  test("refuses duplicate ids and sorts by id", () => {
    const a = defineRule(base);
    const b = defineRule({ ...base, id: "TST-000" });
    expect(() => createRegistry([a, a])).toThrow(/Duplicate/);
    expect(createRegistry([a, b]).map((r) => r.id)).toEqual(["TST-000", "TST-001"]);
  });
});

describe("parseSkillMd", () => {
  test("handles CRLF line endings", () => {
    const r = parseSkillMd("---\r\nname: a\r\n---\r\nBody\r\n");
    expect(r.frontmatter).toEqual({ name: "a" });
    expect(r.body).toBe("Body\r\n");
  });

  test("returns undefined frontmatter when there is none", () => {
    expect(parseSkillMd("# Title\n").frontmatter).toBeUndefined();
  });
});
