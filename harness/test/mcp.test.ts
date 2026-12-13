import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { handleMessage } from "../src/mcp/protocol";
import { VERSION } from "../src/core/commands";

const SERVER = join(import.meta.dir, "..", "src", "mcp", "server.ts");

describe("mcp protocol", () => {
  test("initialize echoes the client protocol version and names the server", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
    expect(r?.result).toMatchObject({
      protocolVersion: "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "skills-harness", version: VERSION },
    });
  });

  test("notifications get no response", async () => {
    expect(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
  });

  test("tools/list exposes the planned tool set", async () => {
    const r = await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const names = (r?.result as { tools: { name: string }[] }).tools.map((t) => t.name).sort();
    expect(names).toEqual(["eval", "lint", "standard_rule", "store_import", "suggest_add", "version"]);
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
