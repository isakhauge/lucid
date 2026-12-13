import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { importSkill, migratingSkillMd } from "../src/import/skill";
import { parseDenylist } from "../src/lint/privacy";
import { parseSkillMd } from "../src/lint/skill";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));

function folder(files: Record<string, string | Uint8Array>): string {
  const root = mkdtempSync(join(tmpdir(), "import-"));
  tmp.push(root);
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), t);
  }
  return root;
}

const SKILL = "---\nname: old-name\ndescription: Writes notes from a meeting.\nmetadata:\n  version: 2.3.0\n  owner: me\n---\n1. Write the notes.\n";

function fixture(extra: Record<string, string | Uint8Array> = {}) {
  const src = folder({ "notes/SKILL.md": SKILL, "notes/references/form.md": "# Form\n", "notes/.git/config": "x\n", ...extra });
  const skillsDir = folder({ ".keep": "" });
  return { from: join(src, "notes"), skillsDir };
}

describe("harness import", () => {
  test("a fixture skill imports as migrating at 0.1.0", () => {
    const f = fixture();
    const r = importSkill({ ...f, name: "planning-record-meeting", domain: "planning", denylist: parseDenylist("acmecorp\n") });
    expect(r).toMatchObject({ ok: true, name: "planning-record-meeting", files: ["SKILL.md", "references/form.md"] });
    const dir = join(f.skillsDir, "planning-record-meeting");
    expect(readdirSync(dir).sort()).toEqual(["SKILL.md", "references"]);
    const { frontmatter, body } = parseSkillMd(readFileSync(join(dir, "SKILL.md"), "utf8"));
    expect(frontmatter).toEqual({
      name: "planning-record-meeting",
      description: "Writes notes from a meeting.",
      metadata: { version: "0.1.0", owner: "me", domain: "planning", status: "migrating" },
    });
    expect(body).toBe("1. Write the notes.\n");
  });

  test("a denylisted skill is refused, and nothing is copied", () => {
    const f = fixture({ "notes/references/client.md": "Built for AcmeCorp.\n" });
    const r = importSkill({ ...f, denylist: parseDenylist("# clients\nacmecorp\n") });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.privacy).toEqual([{ rule: "PRIV-001", file: "references/client.md", message: "line 1: matches denylist entry on line 2" }]);
    // The finding cites the denylist line, never the term.
    expect(JSON.stringify(r).toLowerCase()).not.toContain("acmecorp");
    expect(existsSync(join(f.skillsDir, "notes"))).toBe(false);
  });

  test("a denylisted name and a generic hit are refused too", () => {
    const f = fixture({ "notes/SKILL.md": SKILL.replace("1. Write", `1. Mail ${["ada", "lovelace.dev"].join("@")} and write`) });
    const r = importSkill({ ...f, name: "acmecorp-notes", denylist: parseDenylist("acmecorp\n") });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.privacy!.map((h) => `${h.rule} ${h.file}`).sort()).toEqual(["PRIV-001 (the skill name)", "PRIV-002 SKILL.md"]);
  });

  test("a binary file is refused, because the privacy rules cannot read it", () => {
    const r = importSkill({ ...fixture({ "notes/assets/logo.png": new Uint8Array([137, 80, 0, 1]) }) });
    expect(r.ok).toBe(false);
  });

  test("refuses a bad name, a taken name and a folder without SKILL.md", () => {
    const f = fixture();
    expect(importSkill({ ...f, name: "Bad Name" })).toMatchObject({ ok: false });
    mkdirSync(join(f.skillsDir, "notes"));
    expect(importSkill(f)).toMatchObject({ ok: false, reason: "A skill named notes exists already: pass --name" });
    expect(importSkill({ ...f, from: dirname(f.from) })).toMatchObject({ ok: false });
  });

  test("a dry run copies nothing", () => {
    const f = fixture();
    expect(importSkill({ ...f, dryRun: true })).toMatchObject({ ok: true, name: "notes" });
    expect(existsSync(join(f.skillsDir, "notes"))).toBe(false);
  });

  test("a SKILL.md without frontmatter gets one", () => {
    expect(parseSkillMd(migratingSkillMd("1. Do it.\n", "x-y")).frontmatter).toEqual({ name: "x-y", metadata: { version: "0.1.0", status: "migrating" }, description: "" });
  });
});
