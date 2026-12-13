import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { GLOSSARY_FILE, TAXONOMY_FILE } from "../src/core/paths";
import { isTerm, parseGlossary } from "../src/lint/glossary";
import { baseForms } from "../src/lint/rules/tax";
import { parseTaxonomy, splitName, verbForBanned } from "../src/lint/taxonomy";

describe("the repo's taxonomy.yaml", () => {
  const { taxonomy, errors } = parseTaxonomy(readFileSync(TAXONOMY_FILE, "utf8"));

  test("validates", () => {
    expect(errors).toEqual([]);
  });

  test("holds the five Domains, 22 capabilities and the closed list of 22 verbs", () => {
    expect(taxonomy!.domains.map((d) => d.id)).toEqual(["authoring", "language", "inquiry", "planning", "thinking"]);
    expect(taxonomy!.domains.flatMap((d) => d.capabilities)).toHaveLength(22);
    expect(taxonomy!.verbs.size).toBe(22);
  });

  test("authoring, language, inquiry and planning are active, and only authoring is repo-bound", () => {
    const authoring = taxonomy!.domains.find((d) => d.id === "authoring")!;
    expect([authoring.status, authoring.export]).toEqual(["active", false]);
    expect(taxonomy!.domains.filter((d) => d.status === "active").map((d) => d.id)).toEqual(["authoring", "language", "inquiry", "planning"]);
    expect(taxonomy!.domains.filter((d) => !d.export).map((d) => d.id)).toEqual(["authoring"]);
    expect(taxonomy!.domains.filter((d) => !d.export)).toHaveLength(1);
  });

  test("every Domain is a Glossary term", () => {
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
