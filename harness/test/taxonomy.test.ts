import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { GLOSSARY_FILE, LAYERS_FILE, TAXONOMY_FILE } from "../src/core/paths";
import { isTerm, parseGlossary } from "../src/lint/glossary";
import { baseForms } from "../src/lint/rules/tax";
import { parseRegistry, splitName, verbForBanned } from "../src/lint/taxonomy";

describe("the repo's layers.yaml and taxonomy.yaml", () => {
  const { taxonomy, layerErrors, taxonomyErrors } = parseRegistry(readFileSync(LAYERS_FILE, "utf8"), readFileSync(TAXONOMY_FILE, "utf8"));

  test("validate", () => {
    expect([...layerErrors, ...taxonomyErrors]).toEqual([]);
  });

  test("hold the thirteen Skill Domains by Layer, apex first, 58 capabilities (four retired) and the closed list of 49 verbs", () => {
    expect(taxonomy!.domains.map((d) => [d.id, d.layer])).toEqual([
      ["ask", 7], ["dream", 6], ["exploring", 5], ["inventory", 5], ["authoring", 5], ["building", 5], ["planning", 4], ["thinking", 3], ["inquiry", 2], ["tracking", 2], ["language", 2], ["workspace", 1], ["git", 0],
    ]);
    expect(taxonomy!.domains.filter((d) => d.doors.length > 0).map((d) => [d.id, d.doors.map((x) => x.name)])).toEqual([["exploring", ["expedition"]], ["workspace", ["handoff"]]]);
    expect(taxonomy!.domains.flatMap((d) => d.capabilities)).toHaveLength(58);
    expect(taxonomy!.verbs.size).toBe(49);
  });

  test("authoring and inventory are repo-bound", () => {
    expect(taxonomy!.domains.filter((d) => !d.export).map((d) => d.id)).toEqual(["inventory", "authoring"]);
  });

  test("every Skill Domain is a Glossary term", () => {
    const glossary = parseGlossary(readFileSync(GLOSSARY_FILE, "utf8"));
    for (const d of taxonomy!.domains) expect(isTerm(glossary, d.id)).toBe(true);
  });

  test("a banned synonym maps back to its verb", () => {
    expect(verbForBanned(taxonomy!, "lint")).toBe("check");
    expect(verbForBanned(taxonomy!, "check")).toBeUndefined();
  });
});

describe("helpers", () => {
  test("splitName", () => {
    expect(splitName("authoring-reshape-skills")).toEqual({ domain: "authoring", verb: "reshape", object: "skills" });
    expect(splitName("authoring")).toEqual({ domain: "authoring", verb: undefined, object: undefined });
  });

  test("baseForms covers -s, -es and -ies", () => {
    expect(baseForms("Drafts")).toContain("draft");
    expect(baseForms("Diagnoses,")).toContain("diagnose");
    expect(baseForms("Researches")).toContain("research");
    expect(baseForms("Simplifies")).toContain("simplify");
  });
});
