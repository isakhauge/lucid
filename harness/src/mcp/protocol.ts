import { COMMANDS, VERSION } from "../commands";

/** JSON-RPC 2.0 message as MCP sends it over stdio (one JSON object per line). */
export interface RpcMessage {
  jsonrpc: "2.0";
  id?: number | string | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface RpcResponse {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export const SERVER_NAME = "lucid-harness";
/** The name that people read. */
export const SERVER_TITLE = "Lucid Harness";
/** Claude Code gives this to Claude at the start of a session, so that it knows when to use the tools. */
export const INSTRUCTIONS = [
  "The Lucid Harness checks and evaluates the skills of the Lucid plugin. It works only in a checkout of the Lucid repo.",
  "Use its tools to lint a skill against the Skill Standard, read a rule of the Standard, run Evals, import transcripts into the Store, or save an idea for a new skill.",
  'Put every argument in `args`, as on the CLI, such as {"args": ["<skill>", "--static"]}.',
  "`eval` with `--paid` costs money: ask the user first. `--static` and `--estimate` are free.",
].join("\n");
export const DEFAULT_PROTOCOL_VERSION = "2025-06-18";

const ARGS_SCHEMA = {
  type: "object",
  properties: {
    args: { type: "array", items: { type: "string" }, description: "Arguments, as on the CLI." },
  },
  additionalProperties: false,
};

const tools = () =>
  COMMANDS.filter((c) => c.tool).map((c) => ({
    name: c.tool!,
    description: c.summary,
    inputSchema: ARGS_SCHEMA,
  }));

/** Handles one message; returns the response, or null for a notification. */
export async function handleMessage(msg: RpcMessage): Promise<RpcResponse | null> {
  if (msg.id === undefined) return null; // notification, e.g. notifications/initialized
  const id = msg.id;
  const reply = (result: unknown): RpcResponse => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string): RpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });

  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: (msg.params?.protocolVersion as string | undefined) ?? DEFAULT_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, title: SERVER_TITLE, version: VERSION },
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: tools() });
    case "tools/call": {
      const name = msg.params?.name;
      const command = COMMANDS.find((c) => c.tool && c.tool === name);
      if (!command) return fail(-32602, `Unknown tool: ${String(name)}`);
      const given = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      // Without this check, a call that names its arguments runs as one with none.
      const unknown = Object.keys(given).filter((key) => key !== "args");
      if (unknown.length > 0)
        return fail(-32602, `Unknown arguments: ${unknown.join(", ")}. Put everything in args, as on the CLI, such as {"args": ["<name>", "--static"]}`);
      const rawArgs = given.args ?? [];
      if (!Array.isArray(rawArgs) || !rawArgs.every((a) => typeof a === "string"))
        return fail(-32602, "arguments.args must be an array of strings");
      const refusal = command.refuseTool?.(rawArgs);
      if (refusal) return fail(-32602, `${command.tool}: ${refusal}`);
      const result = await command.run(rawArgs);
      const text = result.data === undefined ? result.message : JSON.stringify(result.data);
      return reply({ content: [{ type: "text", text }], isError: !result.ok });
    }
    default:
      return fail(-32601, `Method not found: ${String(msg.method)}`);
  }
}
