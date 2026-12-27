import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleMessage, SERVER_NAME } from "../src/mcp/protocol";
import { VERSION } from "../src/commands";

const SERVER = join(import.meta.dir, "..", "src", "mcp", "server.ts");
const REPO = join(import.meta.dir, "..", "..");

describe("mcp protocol", () => {
  test("initialize echoes the client protocol version and names the server", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
    expect(r?.result).toMatchObject({
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "lucid-harness", version: VERSION },
    });
  });

  test("initialize says what the server is, and that a paid Eval needs the user's yes", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 11, method: "initialize" });
    const { serverInfo, instructions } = r?.result as { serverInfo: { title: string }; instructions: string };
    expect(serverInfo.title).toBe("Lucid Harness");
    expect(instructions).toContain("only in a checkout of the Lucid repo");
    expect(instructions).toContain("`--paid` costs money: ask the user first");
    expect(instructions.length).toBeLessThan(4096); // Claude Code cuts the rest.
  });

  test("notifications get no response", async () => {
    expect(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
  });

  test("tools/list exposes the planned tool set", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const names = (r?.result as { tools: { name: string }[] }).tools.map((t) => t.name).sort();
    expect(names).toEqual(["eval", "lint", "standard_rule", "store_import", "suggest_add", "version"]);
  });

  test(".mcp.json and the authoring skills call the server by its name", async () => {
    const config = JSON.parse(readFileSync(join(REPO, ".mcp.json"), "utf8")) as { mcpServers: object };
    expect(Object.keys(config.mcpServers)).toEqual([SERVER_NAME]);

    const r = await handleMessage({ jsonrpc: "2.0", id: 10, method: "tools/list" });
    const tools = (r?.result as { tools: { name: string }[] }).tools.map((t) => t.name);
    const reference = new RegExp(`\\b([\\w-]+):(?:${tools.join("|")})\\b`, "g");
    const skills = join(REPO, "plugins", "lucid", "skills");
    const found = [...new Bun.Glob("authoring*/**/*.md").scanSync(skills)].flatMap((file) =>
      [...readFileSync(join(skills, file), "utf8").matchAll(reference)].map((m) => ({ file, server: m[1] })),
    );
    expect(found.length).toBeGreaterThan(0); // Else the next line checks nothing.
    expect(found.filter((f) => f.server !== SERVER_NAME)).toEqual([]);
  });

  test("tools/call runs the command", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "version", arguments: {} } });
    expect(r?.result).toEqual({ content: [{ type: "text", text: JSON.stringify({ version: VERSION }) }], isError: false });
  });

  test("a failing tool call returns isError", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "standard_rule", arguments: { args: ["NOPE-999"] } } });
    expect((r?.result as { isError: boolean }).isError).toBe(true);
  });

  test("the lint tool returns the report as JSON", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "lint", arguments: { args: [] } } });
    const result = r?.result as { content: { text: string }[]; isError: boolean };
    expect(result.isError).toBe(false);
    expect(JSON.parse(result.content[0]!.text)).toMatchObject({ profile: "claude-code", errors: 0 });
  });

  test("bad tool arguments and unknown methods return JSON-RPC errors", async () => {
    const bad = await handleMessage({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "version", arguments: { args: [1] } } });
    expect(bad?.error?.code).toBe(-32602);
    const unknown = await handleMessage({ jsonrpc: "2.0", id: 6, method: "resources/list" });
    expect(unknown?.error?.code).toBe(-32601);
  });

  test("a call with an unknown argument is refused, not run without it", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "version", arguments: { name: "x", static: "true" } } });
    expect(r?.error?.code).toBe(-32602);
    expect(r?.error?.message).toContain("name, static");
  });

  describe("the eval tool", () => {
    // A stand-in for claude, so that no test can start a paid run, and a Store of its own, because a run writes to it.
    const home = mkdtempSync(join(tmpdir(), "harness-mcp-test-"));
    const own: Record<string, string> = { HARNESS_CLAUDE: JSON.stringify(["false"]), LUCID_HARNESS_HOME: home, SKILLS_HARNESS_HOME: "" };
    const before = Object.keys(own).map((k) => [k, process.env[k]] as const);
    beforeAll(() => { Object.assign(process.env, own); });
    afterAll(() => {
      for (const [k, v] of before) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      rmSync(home, { recursive: true, force: true });
    });
    const call = (args?: string[]) =>
      handleMessage({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "eval", arguments: args ? { args } : {} } });

    test("shows only the plan when the call does not ask for a paid run", async () => {
      for (const args of [undefined, [], ["language-name-concept"]]) {
        const r = await call(args);
        const plan = JSON.parse((r?.result as { content: { text: string }[] }).content[0]!.text) as object;
        expect(plan).toMatchObject({ paid: false, note: expect.stringContaining("--paid") });
        expect(plan).not.toHaveProperty("reportFile");
      }
    });

    test("runs the free checks without --paid", async () => {
      for (const flag of ["--static", "--estimate"]) {
        const r = await call(["language-name-concept", flag]);
        expect(r?.error).toBeUndefined();
        expect((r?.result as { isError: boolean }).isError).toBe(false);
      }
    });

    test("starts the run when the call asks for it with --paid", async () => {
      const r = await call(["language-name-concept", "--kind", "trigger", "--paid"]);
      expect(r?.error).toBeUndefined();
      const text = (r?.result as { content: { text: string }[] }).content[0]!.text;
      expect(JSON.parse(text)).toHaveProperty("invocations");
    }, 60_000); // It starts a whole Eval run, which copies the plugin. On a Windows runner that took up to 12 seconds.
  });
});

describe("mcp stdio server", () => {
  test("answers initialize and tools/list over stdio", async () => {
    const lines = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
    ].map((m) => JSON.stringify(m)).join("\n") + "\n";
    const proc = Bun.spawn(["bun", SERVER], { stdin: new Blob([lines]), stdout: "pipe", stderr: "pipe" });
    const out = await new Response(proc.stdout).text();
    await proc.exited;
    const responses = out.trim().split("\n").map((l) => JSON.parse(l));
    expect(responses.map((r) => r.id)).toEqual([1, 2]);
    expect(responses[1].result.tools.length).toBeGreaterThan(0);
  });
});
