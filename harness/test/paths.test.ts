import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR } from "../src/core/paths";

test("paths point at the plugin subfolder", () => {
  expect(existsSync(join(REPO_ROOT, "harness", "package.json"))).toBe(true);
  expect(existsSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"))).toBe(true);
  expect(existsSync(SKILLS_DIR)).toBe(true);
});

test("the marketplace source points at the plugin root", async () => {
  const market = await Bun.file(join(REPO_ROOT, ".claude-plugin", "marketplace.json")).json();
  expect(market.plugins[0].source).toBe("./plugins/isakhauge-skills");
});

test("the dev .mcp.json is outside the plugin root", () => {
  expect(existsSync(join(REPO_ROOT, ".mcp.json"))).toBe(true);
  expect(existsSync(join(PLUGIN_ROOT, ".mcp.json"))).toBe(false);
});
