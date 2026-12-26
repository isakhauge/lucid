import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLUGIN_ROOT } from "../src/core/paths";

/**
 * A `skill-unchanged` grader holds the whole text of the SKILL.md that its case lays over the repo copy, so it sees a change made with any tool.
 * The case has a copy of its own, so that a new version of the real skill does not fail the grader.
 */
const graders = [...new Bun.Glob("skills/*/evals/*/*/graders/skill-unchanged.md").scanSync(PLUGIN_ROOT)].map((p) => p.replaceAll("\\", "/")).sort();

describe("skill-unchanged graders", () => {
  test("there are some", () => expect(graders.length).toBeGreaterThan(0));

  test.each(graders)("%s passes on the case's own SKILL.md, and fails on any change", (path) => {
    // `claude plugin eval` ends the frontmatter at the first `---` before a line end, also inside the pattern, and then checks only what came before it. Write `-{3}` there.
    const [, frontmatter, rest] = readFileSync(join(PLUGIN_ROOT, path), "utf8").replace(/\r\n/g, "\n").split(/---\n/);
    expect(rest).toBe("");
    const grader = Bun.YAML.parse(frontmatter!) as { target: { path: string }; pattern: string };
    const fixture = join(PLUGIN_ROOT, path, "../..", grader.target.path.replace(/^plugins\/lucid\//, ""));
    const text = readFileSync(fixture, "utf8").replace(/\r\n/g, "\n");
    const pattern = new RegExp(grader.pattern);
    expect(pattern.test(text)).toBe(true);
    for (let i = 0; i < text.length; i++) {
      if (pattern.test(text.slice(0, i) + text.slice(i + 1))) throw new Error(`a missing character at ${i} is not seen`);
      if (pattern.test(`${text.slice(0, i)}\u0001${text.slice(i + 1)}`)) throw new Error(`another character at ${i} is not seen`);
    }
    for (const changed of ["", `${text}\n- One more rule.\n`, `One more line.\n${text}`]) expect(pattern.test(changed)).toBe(false);
  });
});
