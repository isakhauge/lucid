#!/usr/bin/env bun
import { HomeError } from "./core/home";
import { helpText, resolveCommand } from "./commands";

/** Runs the CLI and returns the exit code: 0 ok, 1 command failed, 2 usage error. */
export async function main(argv: string[]): Promise<number> {
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h" || argv[0] === "help") {
    console.log(helpText());
    return 0;
  }
  if (argv[0] === "--version" || argv[0] === "-v") argv = ["version"];
  const resolved = resolveCommand(argv);
  if (!resolved) {
    console.error(`Unknown command: ${argv.join(" ")}\n\n${helpText()}`);
    return 2;
  }
  // Asking for help must never run the command: `release` commits, pushes and opens a pull request.
  if (resolved.args.includes("--help") || resolved.args.includes("-h")) {
    console.log(resolved.command.summary);
    return 0;
  }
  const result = await resolved.command.run(resolved.args).catch((err: unknown) => {
    if (err instanceof HomeError) return { ok: false, message: err.message };
    throw err;
  });
  if (result.message) (result.ok ? console.log : console.error)(result.message);
  return result.ok ? 0 : 1;
}

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)));
}
