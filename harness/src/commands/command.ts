export interface CommandResult {
  ok: boolean;
  message: string;
  data?: unknown;
}

export interface Command {
  /** Words that select the command, e.g. ["store", "import"]. */
  path: string[];
  summary: string;
  /** MCP tool name, when the command is exposed to Authoring Skills. */
  tool?: string;
  run(args: string[]): Promise<CommandResult>;
}
