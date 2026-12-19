import { describe, expect, test } from "bun:test";
import { loadConfig, validateConfig } from "../src/core/config";

describe("config", () => {
  test("the committed config is valid and matches the spec's caps", () => {
    const c = loadConfig();
    expect(c.budgetUsd).toEqual({ local: 1, ci: 5, nightly: 10, release: 15, storeJudge: 1 });
    expect(c.judgeModel).toBe("claude-opus-5-5");
    expect(c.targetModels).toContain("claude-sonnet-5-5");
  });

  test("validation lists every problem", () => {
    const errors = validateConfig({ targetModels: [], judgeModel: "", tokens: { charsPerToken: 0 } });
    expect(errors).toContain("targetModels: non-empty string array required");
    expect(errors).toContain("judgeModel: string required");
    expect(errors).toContain("tokens.charsPerToken: positive number required");
    expect(errors).toContain("externalSkillSets: string array required");
  });

  test("a non-object is rejected", () => {
    expect(validateConfig(null)).toEqual(["config is not an object"]);
  });
});
