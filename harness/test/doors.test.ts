import { describe, expect, test } from "bun:test";
import { corpusFromFiles } from "../src/lint/corpus";
import { lint } from "../src/lint/lint";
import { RULES } from "../src/lint/rules";
import { domainOfName, doorNames, parseRegistry } from "../src/lint/taxonomy";
import { LAYERS, NOTES, SKILLS, skillText, TAXONOMY, twoDoors } from "./two-doors";

const registry = (layers = LAYERS, taxonomy = TAXONOMY) => parseRegistry(layers, taxonomy);

describe("the doors of a Skill Domain in layers.yaml", () => {
  test("are read with their concern, and a Skill Domain without any has an empty list", () => {
    const { taxonomy, layerErrors, taxonomyErrors } = registry();
    expect([...layerErrors, ...taxonomyErrors]).toEqual([]);
    expect(taxonomy!.domains.map((d) => [d.id, d.doors])).toEqual([["ask", []], ["top", []], ["notes", [{ name: "memo", concern: "Passing a note to somebody else.", card: "Send a note." }]], ["ground", []]]);
    expect(doorNames(taxonomy)).toEqual(["ask", "top", "notes", "memo", "ground"]);
  });

  test("give the Skill Domain of a name: its first word, or the Skill Domain that lists that word as a door", () => {
    const { taxonomy } = registry();
    expect(["notes", "notes-draft-page", "memo", "memo-draft-letter", "other-draft-page"].map((n) => domainOfName(n, taxonomy))).toEqual(["notes", "notes", "notes", "notes", "other"]);
    expect(domainOfName("memo-draft-letter", undefined)).toBe("memo");
  });

  const memo = "    - name: memo\n      concern: Passing a note to somebody else.\n      card: Send a note.\n";
  test.each([
    ["a name of two words", LAYERS.replace("name: memo", "name: memo-box"), "one lowercase word"],
    ["a name of 13 letters", LAYERS.replace("name: memo", "name: abcdefghijklm"), "at most 12 letters"],
    ["no concern", LAYERS.replace("      concern: Passing a note to somebody else.\n", ""), "one-sentence `concern`"],
    ["no card", LAYERS.replace("      card: Send a note.\n", ""), "needs a `card`"],
    ["a card of 41 characters", LAYERS.replace("Send a note.", "x".repeat(41)), "at most 40 characters"],
    ["no name", LAYERS.replace("    - name: memo\n      concern", "    - concern"), "needs a `name`"],
    ["an unknown key", LAYERS.replace(memo, `${memo}      layer: 2\n`), "unknown key `layer`"],
    ["no list", LAYERS.replace(`doors:\n${memo}`, "doors: memo\n"), "`doors` must be a list"],
    ["one name twice", LAYERS.replace(memo, memo + memo), "`memo` is listed twice"],
    ["one name in two Skill Domains", LAYERS.replace("  concern: The apex.\n", `  concern: The apex.\n  doors:\n${memo}`), "`memo` is listed twice"],
    ["the id of a Skill Domain", LAYERS.replace("name: memo", "name: ground"), "`ground` is the id of a Skill Domain"],
    ["a verb", LAYERS.replace("name: memo", "name: check"), "`check` is a verb"],
  ])("fail with %s", (_note, layers, message) => {
    const { layerErrors } = registry(layers);
    expect(layerErrors).toHaveLength(1);
    expect(layerErrors[0]).toContain(message);
  });

  test("may have a banned synonym as their name", () => {
    expect(registry(LAYERS.replace("name: memo", "name: review"), TAXONOMY.replaceAll("memo-", "review-"))).toMatchObject({ layerErrors: [], taxonomyErrors: [] });
  });

  test("have their capabilities under the Skill Domain, not under the door", () => {
    const own = TAXONOMY.replace("    - name: memo-draft-letter", "  memo:\n    - name: memo-draft-letter");
    expect(registry(LAYERS, own).taxonomyErrors[0]).toContain("Skill Domain `memo` is not in layers.yaml");
    expect(registry(LAYERS.replace("    - name: memo", "    - name: post")).taxonomyErrors).toHaveLength(2);
  });

  test("leave their retired capabilities behind when a door is removed", () => {
    const layers = LAYERS.replace(/ {2}doors:\n(?: {4}.*\n)+/, "");
    const retired = TAXONOMY.replace(/(memo-.*\n.*\n) {6}status: active/g, "$1      status: retired\n      successor: none");
    expect(registry(layers, retired).taxonomyErrors).toEqual([]);
    // Another Skill Domain's prefix stays wrong.
    expect(registry(layers, retired.replaceAll("memo-", "ground-")).taxonomyErrors).toHaveLength(2);
  });
});

describe("the Linter on a Plugin with two doors in one Skill Domain", () => {
  /** The findings of the rules on names, doors and links; the rest of the Standard is not what this Plugin tests. */
  const findings = (files: Record<string, string>) =>
    lint(corpusFromFiles(files), RULES)
      .findings.filter((f) => /^(REG|TAX|NAME|FD|INT|DL|REQ|COLL)-|^FM-009/.test(f.ruleId))
      .map((f) => `${f.ruleId} ${f.skill || f.file}`);

  test("has no finding", () => {
    expect(findings(twoDoors())).toEqual([]);
  });

  test.each<[string, Record<string, string>, string[]]>([
    ["a door that layers.yaml does not list", twoDoors({}, LAYERS.replace(/ {2}doors:\n(?: {4}.*\n)+/, "")), ["REG-003 memo"]],
    ["a listed door with no skill", twoDoors({ memo: undefined, notes: skillText("notes", ["notes-draft-page", "notes-check-page"], { description: NOTES }), top: skillText("top", ["notes"], { description: "Summit of mountains. Use when climbing." }) }), ["FD-001 layers.yaml"]],
    ["a main door with no row to it", twoDoors({ notes: skillText("notes", ["notes-draft-page", "notes-check-page"], { description: NOTES }) }), ["FD-004 notes"]],
    ["an Internal Skill that names a door of its Skill Domain", twoDoors({ "memo-draft-letter": skillText("memo-draft-letter", ["notes"]) }), ["FD-004 memo-draft-letter"]],
    ["an extra door with one skill", twoDoors({ "memo-check-letter": undefined, memo: skillText("memo", ["memo-draft-letter"], { description: "Courier that carries letters. Use when a letter goes to somebody else." }) }), ["FD-005 memo"]],
    ["an Internal Skill with two homes", twoDoors({ notes: skillText("notes", ["notes-draft-page", "notes-check-page", "memo", "memo-check-letter"], { description: NOTES }) }), ["INT-003 memo-check-letter"]],
    ["an Internal Skill that its home door does not name", twoDoors({ memo: skillText("memo", ["memo-draft-letter"], { description: "Courier that carries letters. Use when a letter goes to somebody else." }), "memo-draft-letter": skillText("memo-draft-letter", ["memo-check-letter"]) }), ["INT-003 memo-check-letter"]],
    ["a link past the door from another Skill Domain", twoDoors({ top: skillText("top", ["memo-check-letter"], { description: "Summit of mountains. Use when climbing." }) }), ["DL-001 top"]],
    ["a link up to a door", twoDoors({ ground: skillText("ground", ["memo"], { description: "Bedrock of stones. Use when digging." }), top: skillText("top", ["notes"], { description: "Summit of mountains. Use when climbing." }) }), ["DL-002 ground"]],
    ["two doors that claim the same requests", twoDoors({ memo: SKILLS.memo!.replace("Use when a letter goes to somebody else.", "Use when a page needs keeping.") }), ["COLL-001 memo", "COLL-001 notes"]],
  ])("finds %s", (_note, files, expected) => {
    const found = findings(files);
    for (const one of expected) expect(found).toContain(one);
  });

  test.each<[string, Record<string, string>]>([
    ["FD-004", twoDoors({ notes: skillText("notes", ["notes-draft-page", "notes-check-page"], { description: NOTES }) })],
    ["FD-005", twoDoors({ "memo-check-letter": undefined, memo: skillText("memo", ["memo-draft-letter"], { description: "Courier that carries letters. Use when a letter goes to somebody else." }) })],
    ["INT-003", twoDoors({ notes: skillText("notes", ["notes-draft-page", "notes-check-page", "memo", "memo-check-letter"], { description: NOTES }) })],
  ])("reports %s as an error since 0.10.0, after one Release as a warning (spec section 7, Rollout)", (id, files) => {
    const found = lint(corpusFromFiles(files), RULES).findings.filter((f) => f.ruleId === id);
    expect(found.map((f) => f.severity)).toEqual(["error"]);
    expect(RULES.find((r) => r.id === id)!.promotesIn).toBeUndefined();
  });

  test("leaves the names of doors out of the trigger words, as it does with ids", () => {
    const say = (name: string, text: string) => SKILLS[name]!.replace(/Use when [^."]*\./, `Use when a memo needs notes, or ${text}.`);
    expect(findings(twoDoors({ memo: say("memo", "sending"), notes: say("notes", "keeping") })).filter((f) => f.startsWith("COLL"))).toEqual([]);
  });

  test("sends a skill of another Skill Domain to the home door of the Internal Skill it names", () => {
    const files = twoDoors({ top: skillText("top", ["memo-check-letter"], { description: "Summit of mountains. Use when climbing." }) });
    const found = lint(corpusFromFiles(files), RULES).findings.find((f) => f.ruleId === "DL-001")!;
    expect(found.message).toContain("an Internal Skill of `notes`; go through `lucid:memo`");
  });
});
