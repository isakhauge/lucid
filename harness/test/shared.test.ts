import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { vendor } from "../src/core/vendor";
import { loadCollection } from "../src/lint/collection";
import { lint } from "../src/lint/lint";
import { RULES } from "../src/lint/rules";
import { skillMd, VALID } from "../src/lint/rules/fixture";
import { header, vendoredFrom } from "../src/lint/shared";

const tmp = mkdtempSync(join(tmpdir(), "harness-shared-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A git repo with one Shared File and two skills. */
function repo() {
  const root = mkdtempSync(join(tmp, "repo-"));
  const write = (path: string, text: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write("shared/references/guide.md", "# Guide\n\nRead in order.\n");
  for (const name of ["a-skill", "b-skill"]) write(`skills/${name}/SKILL.md`, skillMd({ ...VALID, name }));
  const git = (...args: string[]) => Bun.spawnSync(["git", ...args], { cwd: root });
  git("init", "-q");
  return { root, skills: join(root, "skills"), git, write };
}

const ruleIds = (root: string, git: (...a: string[]) => unknown) => {
  git("add", "-A");
  return lint(loadCollection(root, join(root, "skills"), "skills/"), RULES).findings.filter((f) => /^(SHARE|REQ)-/.test(f.ruleId));
};

describe("harness vendor", () => {
  test("writes copies with the header, and an edited copy fails SHARE-001 until vendor refreshes it", () => {
    const { root, skills, git } = repo();
    expect(vendor(root, skills, "shared/references/guide.md", ["a-skill", "b-skill"]).written).toEqual([
      "a-skill/references/guide.md",
      "b-skill/references/guide.md",
    ]);
    const copy = join(skills, "a-skill", "references", "guide.md");
    expect(vendoredFrom(readFileSync(copy, "utf8"))).toBe("shared/references/guide.md");
    expect(ruleIds(root, git)).toEqual([]);

    writeFileSync(copy, `${readFileSync(copy, "utf8")}Edited.\n`);
    const findings = ruleIds(root, git);
    expect(findings.map((f) => `${f.ruleId} ${f.skill}/${f.file} ${f.severity}`)).toEqual(["SHARE-001 a-skill/references/guide.md error"]);

    expect(vendor(root, skills)).toEqual({ written: ["a-skill/references/guide.md"], unchanged: ["b-skill/references/guide.md"] });
    expect(ruleIds(root, git)).toEqual([]);
  });

  test("refuses a bad path, a type without comments, and an unknown skill", () => {
    const { root, skills, write } = repo();
    write("shared/assets/data.json", "{}\n");
    expect(() => vendor(root, skills, "shared/guide.md", ["a-skill"])).toThrow(/shared\/references/);
    expect(() => vendor(root, skills, "shared/assets/data.json", ["a-skill"])).toThrow(/header/);
    expect(() => vendor(root, skills, "shared/references/guide.md", ["nope"])).toThrow(/No such skill/);
  });
});

describe("requires", () => {
  test("a cycle fails lint with REQ-002 on each skill in it", () => {
    const { root, git, write } = repo();
    const req = (name: string, other: string) =>
      write(`skills/${name}/SKILL.md`, skillMd({ ...VALID, name, metadata: { ...(VALID.metadata as object), requires: `isakhauge-skills:${other}` } }));
    req("a-skill", "b-skill");
    req("b-skill", "a-skill");
    rmSync(join(root, "shared"), { recursive: true }); // keep SHARE-003 out of this test
    expect(ruleIds(root, git).map((f) => `${f.ruleId} ${f.skill}`)).toEqual(["REQ-002 a-skill", "REQ-002 b-skill"]);
  });
});

test("header uses the file's comment syntax", () => {
  expect(header("shared/scripts/run.ts")).toStartWith("// generated-from: shared/scripts/run.ts");
  expect(header("shared/references/x.md")).toStartWith("<!-- generated-from:");
});
