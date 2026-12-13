import { describe, expect, test } from "bun:test";
import { loadConfig, validateConfig } from "../src/core/config";
import { editDistance, notForTargets, triggerTerms, triggerText } from "../src/lint/collision";
import { embed, withoutDomainTerms } from "../src/lint/similarity";

describe("collision helpers", () => {
  test("edit distance", () => {
    expect(editDistance("language-name-concept", "language-name-concepts")).toBe(1);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });

  test("trigger terms come from the Use-when clause, without Domain ids, stopwords or plurals", () => {
    const d = "Compresses prose. Use when a language draft is too long, or when docs need fewer words. Not for notes, see x.";
    expect(triggerText(d)).not.toContain("notes");
    expect([...triggerTerms(d, ["language"])].sort()).toEqual(["doc", "draft", "fewer", "long", "too", "word"]);
  });

  test("Not-for targets, bare or namespaced", () => {
    expect(notForTargets("X. Not for notes, see b-compress-notes. Not for bugs, see isakhauge-skills:a-diagnose-bug.")).toEqual(["b-compress-notes", "a-diagnose-bug"]);
  });

  test("Domain terms are removed before similarity", () => {
    expect(withoutDomainTerms("Drafts an authoring skill for Authoring.", ["authoring"])).toBe("Drafts an skill for .");
  });
});

describe("embedding", () => {
  test("config pins the model and its revision", () => {
    expect(loadConfig().collision.embedding.revision).toMatch(/^[0-9a-f]{40}$/);
    const bad = { ...loadConfig(), collision: { embedding: { package: "p", model: "m", revision: "main" } } };
    expect(validateConfig(bad)).toEqual(["collision.embedding.revision: a pinned 40-character commit hash required"]);
  });

  test("without the package, similarity is skipped with a reason", async () => {
    const r = await embed(["a"], { package: "@nonexistent/embedder@1", model: "m", revision: "x" });
    expect(r.vectors).toBeUndefined();
    expect(r.reason).toContain("bun add --cwd harness --no-save @nonexistent/embedder@1");
  });
});
