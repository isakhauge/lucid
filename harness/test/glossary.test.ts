import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GLOSSARY_FILE, SKILLS_DIR, SKILLS_PREFIX, REPO_ROOT } from "../src/core/paths";
import { loadCollection, locate } from "../src/lint/collection";
import { aliasPattern, isTerm, parseGlossary } from "../src/lint/glossary";
import { lint } from "../src/lint/lint";
import { RULES } from "../src/lint/rules";

// Test text never spells a real alias: GLOS-001 checks this file too.
const SYNTHETIC = "# G\n\n**Widget**:\nA part.\n_Avoid_: gizmo, thing-a-ma-bob\n\n## Next\n\n_Avoid_: orphan\n";

const tmp = mkdtempSync(join(tmpdir(), "harness-glossary-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("parseGlossary", () => {
  test("reads terms, aliases and lines, and drops an `_Avoid_:` line after a heading", () => {
    expect(parseGlossary(SYNTHETIC).terms).toEqual([{ term: "Widget", aliases: ["gizmo", "thing-a-ma-bob"], line: 3, definition: "A part." }]);
  });

  test("reads every `_Avoid_:` line of the repo's GLOSSARY.md", () => {
    const text = readFileSync(GLOSSARY_FILE, "utf8");
    const glossary = parseGlossary(text);
    const avoidLines = text.split(/\r?\n/).filter((l) => l.startsWith("_Avoid_:")).length;
    expect(glossary.terms.length).toBeGreaterThan(20);
    expect(glossary.terms.filter((t) => t.aliases.length > 0).length).toBe(avoidLines);
    expect(isTerm(glossary, "Leading Words")).toBe(true);
  });

  test("an alias matches across case, hyphens and plurals, not inside identifiers", () => {
    const re = aliasPattern("thing-a-ma-bob");
    expect("Two Thing A Ma Bobs.".match(re)).toHaveLength(1);
    expect("thing_a_ma_bob and thingamabob".match(re)).toBeNull();
  });
});

describe("loadCollection", () => {
  test("checks tracked files only, and maps skill files to their skill", () => {
    const root = mkdtempSync(join(tmp, "repo-"));
    const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: root });
    git("init", "-q");
    mkdirSync(join(root, "skills", "a-skill"), { recursive: true });
    writeFileSync(join(root, "GLOSSARY.md"), SYNTHETIC);
    writeFileSync(join(root, "tracked.md"), "One gizmo.\n");
    writeFileSync(join(root, "untracked.md"), "One gizmo.\n");
    writeFileSync(join(root, "skills", "a-skill", "SKILL.md"), "---\nname: a-skill\n---\nA gizmo.\n");
    git("add", "GLOSSARY.md", "tracked.md", "skills");

    const c = loadCollection(root, join(root, "skills"), "skills/");
    expect([...c.files.keys()].sort()).toEqual(["GLOSSARY.md", "skills/a-skill/SKILL.md", "tracked.md"]);
    expect(locate(c, "skills/a-skill/SKILL.md")).toEqual({ skill: "a-skill", file: "SKILL.md" });

    const glos = lint(c, RULES).findings.filter((f) => f.ruleId === "GLOS-001");
    expect(glos.map((f) => `${f.skill}|${f.file}`).sort()).toEqual(["a-skill|SKILL.md", "|tracked.md"]);
    expect(glos[0]?.severity).toBe("error");
  });

  test("the repo's skills folder sits at SKILLS_PREFIX", () => {
    expect(join(REPO_ROOT, ...SKILLS_PREFIX.split("/"))).toBe(join(SKILLS_DIR, ""));
  });
});
