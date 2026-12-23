import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { GLOSSARY_FILE } from "../src/core/paths";
import { parseGlossary } from "../src/lint/glossary";
import { corpusFromFiles } from "../src/lint/corpus";
import { formatReport, lint } from "../src/lint/lint";
import { homeEnv } from "./fixtures/home";
import { delegatedBy, skillMd, withFm } from "../src/lint/rules/fixture";
import { listingChars, SIZE_005, SKILL_LISTING_CHARS } from "../src/lint/rules/size";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
// A skill that passes every rule: VALID drafts a fixture, so the name is authoring-draft-fixture, an Internal Skill of authoring.
const GOOD_NAME = "authoring-draft-fixture";
const GOOD_FM = withFm({ name: GOOD_NAME, description: `Drafts a fixture. ${delegatedBy("authoring")}` });
// The body follows the body template (BODY-004).
const GOOD_BODY = "## North star\n\nA fixture that a reader can run.\n\n## Moves\n\n1. Write the fixture. Done when the file exists.\n\n## Invariants\n\n- Write one fixture.\n\n## Definition of done\n\nThe fixture exists.\n";
const GOOD = {
  "SKILL.md": skillMd(GOOD_FM, GOOD_BODY),
  "evals/trigger/direct-request/prompt.md": "---\ntags: [trigger]\n---\ndraft a fixture\n",
  "evals/trigger/direct-request/graders/door.md": "---\ntype: tool_used\ntool: Skill\ninput_match: 'lucid:authoring(?!-)'\nmin: 1\n---\n",
};
const run = (...args: string[]) => Bun.spawnSync(["bun", CLI, ...args]);

const tmp = mkdtempSync(join(tmpdir(), "harness-lint-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

function skillsDir(skills: Record<string, Record<string, string>>): string {
  const dir = mkdtempSync(join(tmp, "skills-"));
  for (const [name, files] of Object.entries(skills)) {
    for (const [path, text] of Object.entries(files)) {
      const full = join(dir, name, path);
      mkdirSync(join(full, ".."), { recursive: true });
      writeFileSync(full, text);
    }
  }
  return dir;
}

describe("harness lint", () => {
  test("the repo's skills pass", () => {
    const r = run("lint");
    expect(r.exitCode).toBe(0);
    expect(r.stdout.toString()).toContain("0 error(s)");
  });

  test("an error finding exits 1 and names the rule", () => {
    const dir = skillsDir({ [GOOD_NAME]: GOOD, bad: { "SKILL.md": "# no frontmatter\n" } });
    const r = run("lint", "--dir", dir);
    expect(r.exitCode).toBe(1);
    const out = r.stderr.toString();
    expect(out).toContain("bad/SKILL.md: error FM-001");
    expect(out).not.toContain(`${GOOD_NAME}/`);
  });

  test("--json prints the report", () => {
    const dir = skillsDir({ bad: { "SKILL.md": "# no frontmatter\n" } });
    const report = JSON.parse(run("lint", "--dir", dir, "--json").stderr.toString());
    expect(report).toMatchObject({ skills: 1, errors: 1, profile: "claude-code" });
    expect(report.findings[0].ruleId).toBe("FM-001");
  });

  test("names filter the skills, and an unknown name fails", () => {
    const dir = skillsDir({ [GOOD_NAME]: GOOD, bad: { "SKILL.md": "x" } });
    expect(run("lint", "--dir", dir, GOOD_NAME).exitCode).toBe(0);
    expect(run("lint", "--dir", dir, "nope").exitCode).toBe(1);
  });

  test("an `_Avoid_` alias from the repo's Glossary fails with GLOS-001", () => {
    // Read the alias from GLOSSARY.md: spelling it here would fail GLOS-001 on this file.
    const alias = parseGlossary(readFileSync(GLOSSARY_FILE, "utf8")).terms.find((t) => t.aliases.length > 0)!.aliases[0]!;
    const dir = skillsDir({ [GOOD_NAME]: { "SKILL.md": skillMd(withFm({ name: GOOD_NAME }), `1. Write the ${alias}.\n`) } });
    const r = run("lint", "--dir", dir);
    expect(r.exitCode).toBe(1);
    expect(r.stderr.toString()).toContain(`${GOOD_NAME}/SKILL.md: error GLOS-001`);
  });

  test("a term from the local denylist fails with PRIV-001, and the finding does not print the term", () => {
    const denylist = join(tmp, "denylist.txt");
    writeFileSync(denylist, "# private names\nzanzibarco\n");
    const dir = skillsDir({ [GOOD_NAME]: { ...GOOD, "SKILL.md": skillMd(GOOD_FM, GOOD_BODY.replace("Write the fixture.", "Ship it for ZanzibarCo.")) } });
    const r = Bun.spawnSync(["bun", CLI, "lint", "--dir", dir], { env: { ...homeEnv(tmp), SKILLS_HARNESS_DENYLIST: denylist } });
    const out = r.stderr.toString();
    expect(r.exitCode).toBe(1);
    expect(out).toContain(`${GOOD_NAME}/SKILL.md: error PRIV-001`);
    expect(out).toContain("denylist entry on line 2");
    expect(out.toLowerCase()).not.toContain("zanzibarco");
    expect(out).toContain("Denylist: 1 term(s)");
    // Without a denylist, as in CI, the same skill passes, and the report says that the rule did not run.
    const env = homeEnv(mkdtempSync(join(tmp, "home-")));
    const ci = Bun.spawnSync(["bun", CLI, "lint", "--dir", dir], { env });
    expect(ci.exitCode).toBe(0);
    expect(ci.stdout.toString()).toContain("No denylist: PRIV-001 did not run");
    const json = (e: typeof env) => JSON.parse(Bun.spawnSync(["bun", CLI, "lint", "--dir", dir, "--json"], { env: e }).stdout.toString()) as { denylist: number | null };
    expect(json(env).denylist).toBeNull();
    writeFileSync(denylist, "# private names\nother-name\n");
    expect(json({ ...env, LUCID_HARNESS_DENYLIST: denylist }).denylist).toBe(1);
  });

  test("a variable that names a missing denylist is an error, under both names", () => {
    const dir = skillsDir({ [GOOD_NAME]: GOOD });
    const none = join(tmp, "none.txt");
    for (const name of ["LUCID_HARNESS_DENYLIST", "SKILLS_HARNESS_DENYLIST"]) {
      const r = Bun.spawnSync(["bun", CLI, "lint", "--dir", dir], { env: { ...homeEnv(tmp), [name]: none } });
      expect(r.exitCode).toBe(1);
      expect(r.stderr.toString().trim()).toBe(`The denylist ${none} does not exist. LUCID_HARNESS_DENYLIST or SKILLS_HARNESS_DENYLIST names it.`);
    }
  });

  test("an unknown profile fails", () => {
    expect(run("lint", "--profile", "nope").exitCode).toBe(1);
  });
});

describe("the room in the skill listing", () => {
  const skill = (name: string, description: string) => ({ [`skills/${name}/SKILL.md`]: skillMd(withFm({ name, description })) });
  const small = skill("git", "Commits.");

  test("counts each entry as Claude Code lists it: `- lucid:<name>: <description>` and a line break", () => {
    expect(listingChars(corpusFromFiles(small).skills)).toBe("- lucid:git: Commits.\n".length);
  });

  test("a lint of one skill reports the total, and fails when another skill's description breaks it", () => {
    const over = corpusFromFiles({ ...small, ...skill("git-trace-history", "x".repeat(SKILL_LISTING_CHARS)) });
    const report = lint(over, [SIZE_005], "claude-code", ["git"]);
    expect(report.findings.map((f) => f.ruleId)).toEqual(["SIZE-005"]);
    expect(report.errors).toBe(1);
  });

  test("the report gives the characters that are left", () => {
    const report = lint(corpusFromFiles(small), [SIZE_005], "claude-code", ["git"]);
    expect(report.listing).toEqual({ used: 22, limit: SKILL_LISTING_CHARS });
    expect(formatReport(report)).toContain(`Skill listing: 22 of ${SKILL_LISTING_CHARS.toLocaleString("en-US")} characters, ${(SKILL_LISTING_CHARS - 22).toLocaleString("en-US")} left (SIZE-005)`);
  });
});
