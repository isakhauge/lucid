import { describe, expect, test } from "bun:test";
import { validateConfig, loadConfig } from "../src/core/config";
import { runRule } from "../src/lint/registry";
import { blankCode, proseTexts, where } from "../src/lint/prose";
import { RULES } from "../src/lint/rules";
import { files, withMeta } from "../src/lint/rules/fixture";
import { americanFor, LANG_002 } from "../src/lint/rules/lang";
import { skillFromFiles } from "../src/lint/skill";

describe("severities follow spec section 6", () => {
  const severity = (id: string) => RULES.find((r) => r.id === id)?.severity;
  test("emphasis and filler are errors; negation, prose metrics and spelling are warnings", () => {
    expect(["LANG-001", "LANG-002", "LANG-003", "LANG-004", "LANG-005"].map(severity)).toEqual(["error", "error", "warning", "warning", "warning"]);
  });

  test("a migrating skill gets a warning for filler", () => {
    const skill = skillFromFiles("fixture-skill", files(withMeta({ status: "migrating" }), "1. Please run it.\n"));
    expect(runRule(LANG_002, skill)[0]?.severity).toBe("warning");
  });
});

describe("prose", () => {
  test("blankCode keeps line breaks and hides code", () => {
    const md = "a\n```\nMUST\n```\nb `MUST` c\n";
    const out = blankCode(md);
    expect(out.split("\n")).toHaveLength(md.split("\n").length);
    expect(out).not.toContain("MUST");
  });

  test("line numbers count from the top of SKILL.md", () => {
    const skill = skillFromFiles("fixture-skill", files(undefined, "1. One.\n2. Please two.\n"));
    const body = proseTexts(skill).find((p) => p.file === "SKILL.md" && p.part === undefined)!;
    const line = skill.skillMd!.split("\n").findIndex((l) => l.includes("Please")) + 1;
    expect(where(body, body.text.indexOf("Please"))).toBe(`line ${line}`);
  });
});

describe("americanFor", () => {
  test("maps British variants", () => {
    expect(americanFor("Organisation")).toBe("organization");
    expect(americanFor("behaviours")).toBe("behaviors");
    expect(americanFor("centre")).toBe("center");
    expect(americanFor("promise")).toBeUndefined();
  });
});

describe("config.prose", () => {
  test("is present and validated", () => {
    expect(loadConfig().prose).toEqual({ minSkills: 3, factor: 2 });
    const bad = { ...loadConfig(), prose: { minSkills: 1, factor: 1 } };
    expect(validateConfig(bad)).toEqual(["prose.minSkills: number of at least 2 required", "prose.factor: number above 1 required"]);
  });
});
