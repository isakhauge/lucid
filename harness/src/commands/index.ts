import type { Command } from "./command";
import { evalCommand } from "./eval";
import { vendorCommand, catalogCommand } from "./generated";
import { improveCommand, improveFailedCommand, improveMeasureCommand, improveRetryCommand } from "./improve";
import { lintCommand, collisionsCommand } from "./lint";
import { exportCommand, importCommand } from "./portable";
import { releaseCommand } from "./release";
import { standardBuildCommand, standardRuleCommand } from "./standard";
import { storeImportCommand, storeMoveCommand, storeNightlyCommand, storeQueryCommand, storeRepairCommand, storeRetroCommand, storeInstallHookCommand, storeRemoveHookCommand, storePurgeCommand } from "./store";
import { suggestCommand, suggestAddCommand, suggestAcceptCommand, suggestRejectCommand, suggestDeferCommand, suggestScanCommand } from "./suggest";
import { versionCommand, VERSION } from "./version";

export { VERSION };

/** Every command, in the order that the help and the MCP tool list show them. */
export const COMMANDS: Command[] = [
  versionCommand,
  lintCommand,
  vendorCommand,
  catalogCommand,
  evalCommand,
  collisionsCommand,
  exportCommand,
  standardBuildCommand,
  storeImportCommand,
  storeMoveCommand,
  storeNightlyCommand,
  storeQueryCommand,
  storeRepairCommand,
  storeRetroCommand,
  storeInstallHookCommand,
  storeRemoveHookCommand,
  storePurgeCommand,
  improveCommand,
  improveMeasureCommand,
  improveFailedCommand,
  improveRetryCommand,
  suggestCommand,
  suggestAddCommand,
  suggestAcceptCommand,
  suggestRejectCommand,
  suggestDeferCommand,
  suggestScanCommand,
  releaseCommand,
  importCommand,
  standardRuleCommand,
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
