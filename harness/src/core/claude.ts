/** The command that stands in for `claude`, from HARNESS_CLAUDE (a JSON list), or undefined for the real one. Tests set it. */
export const claudeCommand = (): string[] | undefined => (process.env.HARNESS_CLAUDE ? (JSON.parse(process.env.HARNESS_CLAUDE) as string[]) : undefined);
