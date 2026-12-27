import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** The user-level settings file. CLAUDE_CONFIG_DIR moves it, as it does for Claude Code. */
export const userSettingsPath = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json");

/** Marks the Harness's hook, so a second install finds it. */
export const HOOK_MARK = "store import --hook";

/** `--cwd=/` matters: a session ends in any project, and Bun runs the code that a bunfig.toml in the working folder names. */
export const hookCommand = (cliPath: string) => `bun --cwd=/ "${cliPath.replace(/\\/g, "/")}" ${HOOK_MARK}`;

/** The exact command that `installHook` writes, with any path, or wrote up to 0.13.0, without `--cwd=/`. A command that a person wrote around it does not match. */
const OWN_COMMAND = new RegExp(`^bun (?:--cwd=/ )?"[^"]*harness/src/cli\\.ts" ${HOOK_MARK}$`);

interface HookEntry {
  matcher?: string;
  hooks?: { type: string; command?: string; timeout?: number }[];
}

type Settings = Record<string, unknown> & { hooks?: Record<string, HookEntry[]> };

const readSettings = (path: string): Settings => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Settings) : {});

function writeSettings(path: string, settings: Settings): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`);
}

/** The commands of the SessionEnd hooks that run the importer: the Harness's own, and those that a person changed. */
function importHooks(settings: Settings): { own: string[]; custom: string[] } {
  const commands = (settings.hooks?.SessionEnd ?? []).flatMap((e) => e.hooks ?? []).flatMap((h) => (h.command?.includes(HOOK_MARK) ? [h.command] : []));
  return { own: commands.filter((c) => OWN_COMMAND.test(c)), custom: commands.filter((c) => !OWN_COMMAND.test(c)) };
}

/** `before` holds the commands that were there. `custom`: a person changed the hook, so it stays as it is. */
export interface HookChange<R extends string> {
  result: R | "custom";
  before: string[];
}

/**
 * Adds a SessionEnd hook that imports the session's transcript, or points the one that is there at this checkout.
 * Every other setting and hook stays. A second install changes nothing.
 */
export function installHook(cliPath: string, settingsPath = userSettingsPath()): HookChange<"installed" | "updated" | "already installed"> {
  const settings = readSettings(settingsPath);
  const { own, custom } = importHooks(settings);
  const command = hookCommand(cliPath);
  if (own.length > 0) {
    if (own.every((c) => c === command)) return { result: "already installed", before: own };
    for (const h of settings.hooks!.SessionEnd!.flatMap((e) => e.hooks ?? [])) if (h.command && OWN_COMMAND.test(h.command)) h.command = command;
    writeSettings(settingsPath, settings);
    return { result: "updated", before: own };
  }
  if (custom.length > 0) return { result: "custom", before: custom };
  ((settings.hooks ??= {}).SessionEnd ??= []).push({ hooks: [{ type: "command", command, timeout: 60 }] });
  writeSettings(settingsPath, settings);
  return { result: "installed", before: [] };
}

/** Takes the Harness's own SessionEnd hook out of the settings, with the lists that this empties. Everything else stays. */
export function removeHook(settingsPath = userSettingsPath()): HookChange<"removed" | "not installed"> {
  const settings = readSettings(settingsPath);
  const { own, custom } = importHooks(settings);
  if (own.length === 0) return custom.length > 0 ? { result: "custom", before: custom } : { result: "not installed", before: [] };
  const hooks = settings.hooks!;
  hooks.SessionEnd = hooks.SessionEnd!.flatMap((e) => {
    const left = e.hooks?.filter((h) => !h.command || !OWN_COMMAND.test(h.command));
    if (left?.length === e.hooks?.length) return [e];
    return left?.length ? [{ ...e, hooks: left }] : [];
  });
  if (hooks.SessionEnd.length === 0) delete hooks.SessionEnd;
  if (Object.keys(hooks).length === 0) delete settings.hooks;
  writeSettings(settingsPath, settings);
  return { result: "removed", before: own };
}

/** The transcript path from a hook's JSON input on stdin. */
export function transcriptFromHookInput(input: string): string | undefined {
  try {
    const p = (JSON.parse(input) as { transcript_path?: unknown }).transcript_path;
    return typeof p === "string" && p ? p : undefined;
  } catch {
    return undefined;
  }
}
