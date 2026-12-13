import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { COMMANDS, helpText, resolveCommand, VERSION } from "../src/core/commands";

const CLI = join(import.meta.dir, "..", "src", "cli.ts");
const run = (...args: string[]) => Bun.spawnSync(["bun", CLI, ...args]);

describe("command registry", () => {
  test("every command path is unique", () => {
    const paths = COMMANDS.map((c) => c.path.join(" "));
    expect(new Set(paths).size).toBe(paths.length);
  });

  test("every MCP tool name is unique", () => {
    const tools = COMMANDS.flatMap((c) => (c.tool ? [c.tool] : []));
    expect(new Set(tools).size).toBe(tools.length);
  });

  test("resolves the longest matching path", () => {
    expect(resolveCommand(["suggest", "add", "an idea"])?.command.path).toEqual(["suggest", "add"]);
    expect(resolveCommand(["suggest", "--all"])?.command.path).toEqual(["suggest"]);
    expect(resolveCommand(["store", "purge", "--before", "2026-01-01"])?.args).toEqual(["--before", "2026-01-01"]);
    expect(resolveCommand(["nope"])).toBeUndefined();
  });

  test("help lists every command", () => {
    const help = helpText();
    for (const c of COMMANDS) expect(help).toContain(c.path.join(" "));
  });
});

describe("cli", () => {
  test("--help exits 0 and lists commands", () => {
    const r = run("--help");
    expect(r.exitCode).toBe(0);
    expect(r.stdout.toString()).toContain("store install-hook");
  });

  test("--version prints the package version", () => {
    const r = run("--version");
    expect(r.exitCode).toBe(0);
    expect(r.stdout.toString().trim()).toBe(VERSION);
  });

  test("unknown command exits 2", () => {
    expect(run("frobnicate").exitCode).toBe(2);
  });

  test("a planned command exits 1 and points at its issue", () => {
    const r = run("export");
    expect(r.exitCode).toBe(1);
    expect(r.stderr.toString()).toContain("github.com/isakhauge/skills/issues/46");
  });
});
