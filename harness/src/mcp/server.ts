#!/usr/bin/env bun
import { handleMessage, type RpcMessage } from "./protocol";

/** MCP stdio server: newline-delimited JSON-RPC on stdin/stdout. Logs go to stderr only. */
async function serve(): Promise<void> {
  const decoder = new TextDecoder();
  let buffer = "";
  for await (const chunk of Bun.stdin.stream()) {
    buffer += decoder.decode(chunk, { stream: true });
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line === "") continue;
      let msg: RpcMessage;
      try {
        msg = JSON.parse(line);
      } catch {
        process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
        continue;
      }
      try {
        const response = await handleMessage(msg);
        if (response) process.stdout.write(JSON.stringify(response) + "\n");
      } catch (err) {
        console.error(err);
        if (msg.id !== undefined)
          process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: String(err) } }) + "\n");
      }
    }
  }
}

if (import.meta.main) await serve();
