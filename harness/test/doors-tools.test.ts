import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { exportDomain } from "../src/export/portable";
import { CATALOG_FILE, CATALOG_SKILL } from "../src/lint/catalog";
import { corpusFromFiles } from "../src/lint/corpus";
import { lint } from "../src/lint/lint";
import { RULES } from "../src/lint/rules";
import { parseRegistry } from "../src/lint/taxonomy";
import { applyRelease, dropDoor } from "../src/release/apply";
import { git, planRelease } from "../src/release/plan";
import { openStore } from "../src/store/db";
import { accept } from "../src/suggest/accept";
import { allCandidates, ingest, scopeBar } from "../src/suggest/candidates";
import { LAYERS, MEMO, NOTES, skillText, TAXONOMY, twoDoors } from "./two-doors";

const tmp = mkdtempSync(join(tmpdir(), "harness-doors-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("the Portable Export of a Skill Domain with two doors", () => {
  const c = corpusFromFiles(twoDoors());
  const of = (id: string, corpus = c) => {
    const e = exportDomain(corpus, corpus.taxonomy!.domains.find((d) => d.id === id)!, "1.0.0");
    if ("skip" in e) throw new Error(e.skip);
    return e;
  };

  test("is one skill named with the id, with the extra door and all Internal Skills as references", () => {
    const { files, skills } = of("notes");
    expect(Object.keys(files).sort()).toEqual(["SKILL.md", "references/memo-check-letter.md", "references/memo-draft-letter.md", "references/memo.md", "references/notes-check-page.md", "references/notes-draft-page.md"]);
    expect(skills).toHaveLength(6);
    expect(files["SKILL.md"]).toContain("name: \"notes\"");
    expect(files["SKILL.md"]).toContain("[memo](references/memo.md)");
    expect(files["references/memo.md"]).toContain("[memo-draft-letter](memo-draft-letter.md)");
  });

  test("is found by the requests of both doors: its description joins theirs, the main one first", () => {
    expect(of("notes").files["SKILL.md"]).toContain(`description: ${JSON.stringify(`${NOTES} ${MEMO}`)}`);
  });

  test("leaves out a door that does not ship", () => {
    const scoped = corpusFromFiles(twoDoors({ memo: skillText("memo", ["memo-draft-letter", "memo-check-letter"], { description: MEMO, status: "scoped" }) }));
    expect(of("notes", scoped).files["SKILL.md"]).toContain(`description: ${JSON.stringify(NOTES)}`);
  });

  test("is in the catalog of ask once, with the requests of both doors", () => {
    const rows = of("ask").files[`references/${CATALOG_SKILL}-front-doors.md`]!.split("\n").filter((l) => l.startsWith("- "));
    expect(rows).toEqual(["- the `ground` skill: Bedrock of stones. Use when digging.", `- the \`notes\` skill: ${NOTES} ${MEMO}`, "- the `top` skill: Summit of mountains. Use when climbing."]);
  });

  test("is the skill that another export names for the extra door", () => {
    const body = of("top").files["SKILL.md"]!;
    expect(body).toContain("| a memo job | the `notes` skill, which this export does not include |");
    expect(body).not.toContain("the `memo` skill");
  });

  test("passes the portable Profile", () => {
    for (const id of ["ask", "top", "notes", "ground"]) {
      const files = Object.fromEntries(Object.entries(of(id).files).map(([p, t]) => [`skills/${id}/${p}`, t]));
      expect(lint(corpusFromFiles(files), RULES, "portable").findings).toEqual([]);
    }
  });
});

describe("a Release that removes an extra door", () => {
  const P = "plugins/lucid";
  const without = LAYERS.replace(/ {2}doors:\n(?: {4}.*\n)+/, "");

  test("dropDoor takes out the entry, the empty list with it, and nothing else", () => {
    expect(dropDoor(LAYERS, "memo")).toBe(without);
    const two = LAYERS.replace("    - name: memo\n", "    - name: post\n      concern: Mail.\n    - name: memo\n");
    expect(dropDoor(two, "post")).toBe(LAYERS);
    expect(dropDoor(two, "memo")).toBe(LAYERS.replace("name: memo", "name: post").replace("Passing a note to somebody else.\n      card: Send a note.", "Mail."));
    // A list may stand at the same indent as its key.
    expect(dropDoor(LAYERS.replace(/^ {4}(- name: memo\n) {2}/m, "  $1"), "memo")).toBe(without);
    expect(dropDoor(LAYERS, "notes")).toBe(LAYERS);
  });

  test("removes it from both copies of layers.yaml, from the main door and from the catalog of ask, and the result passes lint", () => {
    const root = join(tmp, "release");
    const gone = { status: "deprecated", successor: "none" };
    const files = twoDoors({
      memo: skillText("memo", ["memo-draft-letter", "memo-check-letter"], { description: MEMO, ...gone }),
      "memo-draft-letter": skillText("memo-draft-letter", ["notes-draft-page"], gone),
      "memo-check-letter": skillText("memo-check-letter", [], gone),
    });
    for (const [path, text] of Object.entries({
      ...Object.fromEntries(Object.entries(files).map(([p, t]) => [p.startsWith("skills/") ? `${P}/${p}` : p, t])),
      [`${P}/layers.yaml`]: LAYERS,
      [`${P}/.claude-plugin/plugin.json`]: '{ "name": "lucid", "version": "0.2.0" }\n',
      "CHANGELOG.md": "# Changelog\n\n## Unreleased\n\n- Memos are gone.\n\n## 0.2.0 - 2026-01-01\n",
    })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    for (const args of [["init", "-q", "-b", "main"], ["config", "user.name", "Test"], ["config", "user.email", "test@example.com"], ["config", "core.autocrlf", "false"], ["add", "-A"], ["commit", "-q", "-m", "chore: start"], ["tag", "v0.2.0"]])
      expect(git(root, ...args).ok).toBe(true);

    const plan = planRelease({ repoRoot: root, pluginDir: P });
    expect(plan.blocked).toEqual([]);
    expect(plan.skills.map((s) => [s.skill, s.remove, s.level, s.next])).toEqual([
      [CATALOG_SKILL, false, "patch", "0.1.1"], ["memo", true, "none", "0.1.0"], ["memo-check-letter", true, "none", "0.1.0"], ["memo-draft-letter", true, "none", "0.1.0"], ["notes", false, "patch", "0.1.1"], ["top", false, "patch", "0.1.1"],
    ]);
    applyRelease(plan, { repoRoot: root, pluginDir: P, staticEntry: () => ({ hash: "h", errors: 0, warnings: 0 }) });

    const read = (p: string) => readFileSync(join(root, p), "utf8");
    expect(read("layers.yaml")).toBe(without);
    expect(read(`${P}/layers.yaml`)).toBe(without);
    expect(existsSync(join(root, P, "skills", "memo"))).toBe(false);
    for (const p of [`notes/SKILL.md`, `top/SKILL.md`, `${CATALOG_SKILL}/SKILL.md`, `${CATALOG_SKILL}/${CATALOG_FILE}`]) expect(read(`${P}/skills/${p}`)).not.toContain("memo");
    const left = git(root, "ls-files", "-co", "--exclude-standard").out.split("\n").filter((p) => existsSync(join(root, p)));
    const after = corpusFromFiles(Object.fromEntries(left.map((p) => [p, read(p)])), `${P}/skills/`);
    expect(lint(after, RULES).findings.filter((f) => /^(REG|TAX|NAME|FD|INT|DL|REQ)-/.test(f.ruleId))).toEqual([]);
  }, 60_000);
});

describe("suggestions", () => {
  test("accept puts a capability under the Skill Domain of its door, and adds no Skill Domain", () => {
    const db = openStore(":memory:");
    ingest(db, [{ origin: "manual", key: "manual:1", title: "x", text: "stamp every envelope", support: 0 }], [], []);
    const at = { layersFile: join(tmp, "layers.yaml"), taxonomyFile: join(tmp, "taxonomy.yaml"), glossaryFile: join(tmp, "GLOSSARY.md") };
    writeFileSync(at.layersFile, LAYERS);
    writeFileSync(at.taxonomyFile, TAXONOMY);
    writeFileSync(at.glossaryFile, "## Skill Domains\n");
    expect(accept(db, { id: allCandidates(db)[0]!.id, name: "memo-check-stamp", deliverable: "a checked stamp", own: [], ...at })).toEqual({ ok: true });
    const { taxonomy, layerErrors, taxonomyErrors } = parseRegistry(readFileSync(at.layersFile, "utf8"), readFileSync(at.taxonomyFile, "utf8"));
    expect([...layerErrors, ...taxonomyErrors]).toEqual([]);
    expect(taxonomy!.domains.find((d) => d.id === "notes")!.capabilities.at(-1)).toMatchObject({ name: "memo-check-stamp", status: "planned" });
    expect(readFileSync(at.layersFile, "utf8")).toBe(LAYERS);
    expect(readFileSync(at.glossaryFile, "utf8")).toBe("## Skill Domains\n");
    db.close();
  });

  test("the scope bar knows a door, and does not count its name as a trigger word", () => {
    const { taxonomy } = parseRegistry(LAYERS, TAXONOMY);
    const bar = (name: string, own: { name: string; description: string }[] = []) => scopeBar({ name, deliverable: "a memo with a stamp", taxonomy: taxonomy!, own });
    expect(bar("memo-check-stamp")).toEqual([]);
    expect(bar("other-check-stamp")).toHaveLength(1);
    expect(bar("memo-check-stamp", [{ name: "x", description: "Use when a memo needs a stamp." }])).toEqual([]);
  });
});
