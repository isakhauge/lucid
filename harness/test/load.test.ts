import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PLUGIN_ROOT, REPO_ROOT } from "../src/core/paths";
import { KNOWN, loadCases, MAKES_REPO } from "../src/eval/load";
import { parseCaseName, SCAFFOLD_FILE } from "../src/eval/stage";

const made: string[] = [];
afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

const PROMPT = "---\ntags: [quality]\nmax_turns: 3\nallowed_tools: [Bash]\n---\n";
const GRADER = "---\ntype: regex\ntag: Task\npattern: 'done'\n---\n";

/** A plugin with one skill, whose quality cases have these files. */
function plugin(cases: Record<string, Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "load-test-"));
  made.push(root);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write(".claude-plugin/plugin.json", '{"name":"fixture","version":"0.0.1","description":"A fixture"}');
  write("skills/a/SKILL.md", "---\nname: a\ndescription: A fixture.\n---\nSay hi.\n");
  for (const [name, files] of Object.entries(cases)) for (const [path, text] of Object.entries({ "prompt.md": `${PROMPT}Say hi\n`, "graders/done.md": GRADER, ...files })) write(`skills/a/evals/quality/${name}/${path}`, text);
  return root;
}
const load = (root: string, more: { claude?: string[]; known?: string[] } = {}) => loadCases({ pluginRoot: root, repoRoot: REPO_ROOT, skills: ["a"], ...more });

describe("harness eval --load", () => {
  // No login and no model. CI runs the command itself, after it installed Claude Code.
  test.skipIf(process.platform === "win32" || !Bun.which("claude"))("the real tool names a case that does not load, a scaffold that fails, and a repo made in the prompt", async () => {
    const root = plugin({
      good: { [SCAFFOLD_FILE]: "set -e\ngit init -q -b main shop\n" },
      plain: {},
      cut: { "graders/open.md": "---\ntype: regex\ntag: Task\npattern: '^status: open\\n---$'\n---\n" },
      breaks: { [SCAFFOLD_FILE]: "echo 'no such folder' >&2\nexit 3\n" },
      repo: { "prompt.md": `${PROMPT}First run \`git init -b main shop\`. Then say hi\n` },
      older: { "prompt.md": `${PROMPT}First run \`git init -b main shop\`. Then say hi\n` },
    });
    const r = await load(root, { known: ["a--quality--older"] });
    expect(r).toMatchObject({ cases: 6, scaffolds: 2, known: ["a--quality--older"] });
    expect(r.problems.map((p) => p.case).sort()).toEqual(["a--quality--breaks", "a--quality--cut", "a--quality--repo"]);
    const said = (name: string) => r.problems.find((p) => p.case === `a--quality--${name}`)!.problem;
    expect(said("cut")).toContain("does not load: open.md");
    expect(said("breaks")).toContain("scaffold failed (exit 3): no such folder");
    expect(said("repo")).toContain("makes a git repo in its prompt");
    // Cases that are all in order give no problem, so silence of the tool does not count as one.
    expect((await load(plugin({ good: { [SCAFFOLD_FILE]: "echo hi > a.txt\n" }, plain: {} }))).problems).toEqual([]);
  }, 60_000);

  test("a Claude Code that loads nothing is a problem, and not a pass", async () => {
    const r = await load(plugin({ good: {} }), { claude: [process.execPath, "-e", "console.error('error: unknown command')"] });
    expect(r.problems).toEqual([{ case: "all", problem: "Claude Code loaded nothing: error: unknown command" }]);
  });

  test("the list of older cases holds only cases that still make their repo in the prompt", () => {
    const wrong = KNOWN.filter((name) => {
      const { skill, kind } = parseCaseName(name)!;
      const dir = join(PLUGIN_ROOT, "skills", skill, "evals", kind, name.split("--").slice(2).join("--"));
      return existsSync(join(dir, SCAFFOLD_FILE)) || !existsSync(join(dir, "prompt.md")) || !MAKES_REPO.test(readFileSync(join(dir, "prompt.md"), "utf8"));
    });
    expect(wrong).toEqual([]);
  });
});
