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
  /** Why an MCP call with these arguments is refused, if it is. The CLI does not ask. */
  refuseTool?(args: string[]): string | undefined;
  run(args: string[]): Promise<CommandResult>;
}
