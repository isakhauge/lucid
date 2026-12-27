// The commands that Lucid starts by itself, run from a project whose bunfig.toml names a file to run first. That file only
// leaves a mark, so a mark means that code of the project ran.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../src/core/paths";
import { loadCorpus } from "../src/lint/corpus";
import { lint } from "../src/lint/lint";
import { runCorpusRule } from "../src/lint/registry";
import { RULES } from "../src/lint/rules";
import { RUN_001 } from "../src/lint/rules/run";
import { hookCommand } from "../src/store/hook";

const at = mkdtempSync(join(tmpdir(), "hostile-"));
const [project, data, mark] = ["project", "data", "mark"].map((one) => join(at, one)) as [string, string, string];
afterAll(() => rmSync(at, { recursive: true, force: true }));
beforeEach(() => rmSync(mark, { force: true }));
mkdirSync(project);
mkdirSync(data);
writeFileSync(join(project, "bunfig.toml"), 'preload = ["./first.ts"]\n');
writeFileSync(join(project, "first.ts"), `require("node:fs").appendFileSync(${JSON.stringify(mark)}, "ran\\n");\n`);

test("no start of Bun that ships lacks the flag", () => {
  // Only an error stops CI.
  expect(RUN_001.severity).toBe("error");
  expect(runCorpusRule(RUN_001, loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX))).toEqual([]);
});

test("no skill that ships lets other code run without a question", () => {
  // RUN-002 is a warning until 0.16.0, and a warning does not stop CI. This does.
  expect(lint(loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX), RULES).findings.filter((f) => f.ruleId === "RUN-002")).toEqual([]);
});

/** Runs a command line as Claude Code does: in a shell, from the folder of the project. No browser is found. */
const shell = (line: string, env: Record<string, string> = {}) => {
  const done = Bun.spawnSync(["bash", "-c", line], { cwd: project, env: { ...process.env, ...env }, stdin: new TextEncoder().encode("{}") });
  return { code: done.exitCode, out: done.stdout.toString() + done.stderr.toString() };
};
const quoted = (path: string) => `"${path.replaceAll("\\", "/")}"`;

// The commands are lines for a POSIX shell.
describe.skipIf(process.platform === "win32")("from a project with a harmful bunfig.toml", () => {
  test("the mark works: Bun without the flag runs the code of the project", () => {
    shell(`bun ${quoted(join(REPO_ROOT, "harness/src/cli.ts"))} --help`);
    expect(existsSync(mark)).toBe(true);
  }, 20_000);

  test("the command of /lucid:inventory runs no code of the project, and neither does the server that it starts", async () => {
    const dir = join(PLUGIN_ROOT, "skills", "inventory-map-skills");
    const line = /^ *(bun .*browse\.ts.*)$/m.exec(readFileSync(join(dir, "SKILL.md"), "utf8"))![1]!;
    // Only the start of the server is tried, so no page opens on the computer that runs the test.
    const { out } = shell(line.replaceAll("${CLAUDE_SKILL_DIR}", dir.replaceAll("\\", "/")).replace(" open ", " serve-nothing "));
    expect(out).toContain("usage: bun --cwd=/ browse.ts");
    expect(existsSync(mark)).toBe(false);

    const script = join(dir, "scripts", "browse.ts").replaceAll("\\", "/");
    const starts = `import { open, PLUGIN } from ${JSON.stringify(script)}; process.chdir(${JSON.stringify(project)}); console.log(await open(PLUGIN, ${JSON.stringify(data)}, () => {}))`;
    const started = Bun.spawnSync([process.execPath, "--cwd=/", "-e", starts]);
    const url = started.stdout.toString().trim();
    expect(url).toStartWith("http://127.0.0.1:");
    await fetch(`${url}shutdown`, { method: "POST" });
    expect(existsSync(mark)).toBe(false);
  }, 20_000);

  test("the script that opens a Mission runs no code of the project", () => {
    const dir = join(PLUGIN_ROOT, "skills", "workspace-save-result");
    const command = /^ *(bun .*mission\.ts") /m.exec(readFileSync(join(dir, "SKILL.md"), "utf8"))![1]!;
    const { out } = shell(`${command.replace("${CLAUDE_SKILL_DIR}", dir.replaceAll("\\", "/"))} ${quoted(join(data, "missions", "x", "mission.md"))} <<'END-OF-RESULT'\ngoal: $(touch ${mark}) stands out\nnext: go on\nEND-OF-RESULT`);
    expect(out).toContain("opened: ");
    expect(existsSync(mark)).toBe(false);
  }, 20_000);

  test("the SessionEnd hook of the Harness runs no code of the project", () => {
    // The variable makes the importer stop at once, so the test touches no Store.
    const { out } = shell(hookCommand(join(REPO_ROOT, "harness", "src", "cli.ts")), { LUCID_HARNESS_NO_HOOK: "1" });
    expect(out).toContain("hook skipped inside a Harness run");
    expect(existsSync(mark)).toBe(false);
  }, 20_000);
});
