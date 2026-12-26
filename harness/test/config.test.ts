import { describe, expect, test } from "bun:test";
import { loadConfig, validateConfig } from "../src/core/config";

describe("config", () => {
  test("the committed config is valid and matches the spec's caps", () => {
    const c = loadConfig();
    expect(c.budgetUsd).toEqual({ local: 1, ci: 5, nightly: 10, release: 15, storeJudge: 1, triggerTest: 2 });
    expect(c.judgeModel).toBe("opus");
    expect(c.targetModels).toContain("sonnet");
  });

  test("validation lists every problem", () => {
    const errors = validateConfig({ targetModels: [], judgeModel: "", tokens: { charsPerToken: 0 } });
    expect(errors).toContain("targetModels: non-empty string array required");
    expect(errors).toContain("judgeModel: string required");
    expect(errors).toContain("tokens.charsPerToken: positive number required");
    expect(errors).toContain("externalSkillSets: string array required");
  });

  test("a pinned model version is rejected, so that every run uses the latest", () => {
    const errors = validateConfig({ ...loadConfig(), targetModels: ["sonnet", "claude-sonnet-5-5"], judgeModel: "claude-opus-5-6" });
    expect(errors).toEqual([
      'targetModels: "claude-sonnet-5-5" is not an alias for the latest version (fable, opus, sonnet, haiku)',
      'judgeModel: "claude-opus-5-6" is not an alias for the latest version (fable, opus, sonnet, haiku)',
    ]);
  });

  test("a non-object is rejected", () => {
    expect(validateConfig(null)).toEqual(["config is not an object"]);
  });
});
