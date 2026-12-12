import pkg from "../../package.json" with { type: "json" };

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

export const VERSION: string = pkg.version;

const ISSUES = "https://github.com/isakhauge/skills/issues";

/** A command that exists in the interface but is not built yet. */
function planned(path: string[], summary: string, issue: number, tool?: string): Command {
  return {
    path,
    summary,
    tool,
    async run() {
      return { ok: false, message: `\`harness ${path.join(" ")}\` is not built yet: ${ISSUES}/${issue}` };
    },
  };
}

export const COMMANDS: Command[] = [
  {
    path: ["version"],
    summary: "Print the Harness version.",
    tool: "version",
    async run() {
      return { ok: true, message: VERSION, data: { version: VERSION } };
    },
  },
  planned(["lint"], "Check skills against the Skill Standard.", 26, "lint"),
  planned(["eval"], "Run Evals through the Eval Runner.", 36, "eval"),
  planned(["export"], "Write the Portable Export to dist/portable/<domain>/.", 46),
  planned(["standard", "build"], "Rewrite the Skill Standard's generated blocks.", 33),
  planned(["store", "import"], "Import transcripts and CI artifacts into the Store.", 40, "store_import"),
  planned(["store", "install-hook"], "Install the user-level SessionEnd hook.", 40),
  planned(["store", "purge"], "Delete Store rows before a date (--before <date>).", 40),
  planned(["improve"], "Turn queued Findings into Improvement Proposals.", 43),
  planned(["suggest"], "Review Skill Suggestions and Gaps.", 44),
  planned(["suggest", "add"], "Add an idea to the Skill Suggestion inbox.", 44, "suggest_add"),
  planned(["release"], "Open a Release PR.", 45),
  planned(["import"], "Bring one of your own skills into the Collection.", 47),
  planned(["standard", "rule"], "Print one rule of the Skill Standard by id.", 33, "standard_rule"),
];

/** Finds the command whose path is the longest prefix of argv; returns it with the remaining args. */
export function resolveCommand(argv: string[]): { command: Command; args: string[] } | undefined {
  let best: Command | undefined;
  for (const c of COMMANDS) {
    const matches = c.path.every((w, i) => argv[i] === w);
    if (matches && (!best || c.path.length > best.path.length)) best = c;
  }
  return best && { command: best, args: argv.slice(best.path.length) };
}

export function helpText(): string {
  const width = Math.max(...COMMANDS.map((c) => c.path.join(" ").length));
  const lines = COMMANDS.map((c) => `  ${c.path.join(" ").padEnd(width)}  ${c.summary}`);
  return [`harness ${VERSION}`, "", "Usage: harness <command> [args]", "", "Commands:", ...lines].join("\n");
}
