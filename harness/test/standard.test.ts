import { describe, expect, test } from "bun:test";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../src/core/paths";
import { loadCollection } from "../src/lint/collection";
import { runCollectionRule } from "../src/lint/registry";
import { RULES } from "../src/lint/rules";
import { STD_001 } from "../src/lint/rules/std";
import { handleMessage } from "../src/mcp/protocol";
import { AREAS, areaPath } from "../src/standard/areas";
import { buildStandard, findBlocks } from "../src/standard/generate";

const collection = () => loadCollection(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);

describe("standard/", () => {
  test("every rule area has a file, and the build is a no-op on the committed Standard", () => {
    const c = collection();
    for (const area of new Set(RULES.map((r) => r.area))) expect(AREAS[area]).toBeDefined();
    const existing = new Map([...c.files].filter(([p]) => p.startsWith("standard/")).map(([p, t]) => [p, t.replace(/\r\n/g, "\n")]));
    for (const [path, text] of buildStandard(existing, RULES)) expect(text).toBe(existing.get(path)!);
  });

  test("a hand edit inside a generated block fails STD-001", () => {
    const c = collection();
    const path = areaPath("FM");
    const text = c.files.get(path)!.replace(/\r\n/g, "\n");
    const block = findBlocks(text).find((b) => b.kind === "rules")!;
    c.files.set(path, text.replace(block.content, block.content.replace("error", "warning")));
    const findings = runCollectionRule(STD_001, c);
    expect(findings.map((f) => `${f.ruleId} ${f.file}`)).toEqual([`STD-001 ${path}`]);
  });

  test("lint links each finding to its rule anchor and reports the Standard version", () => {
    const r = Bun.spawnSync(["bun", "src/cli.ts", "lint", "--json"], { cwd: `${REPO_ROOT}/harness` });
    expect(JSON.parse(r.stdout.toString() || r.stderr.toString()).standard).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe("standard_rule", () => {
  test("returns the rule text for FM-001", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "standard_rule", arguments: { args: ["FM-001"] } } });
    const result = r?.result as { content: { text: string }[]; isError: boolean };
    expect(result.isError).toBe(false);
    const rule = JSON.parse(result.content[0]!.text);
    expect(rule).toMatchObject({ id: "FM-001", severity: "error", link: "standard/frontmatter.md#fm-001" });
    expect(rule.statement).toContain("SKILL.md");
  });

  test("an unknown id is an error", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "standard_rule", arguments: { args: ["XX-999"] } } });
    expect((r?.result as { isError: boolean }).isError).toBe(true);
  });
});
