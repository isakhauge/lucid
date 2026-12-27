import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** The user-level settings file. CLAUDE_CONFIG_DIR moves it, as it does for Claude Code. */
export const userSettingsPath = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json");

/** Marks the Harness's hook, so a second install finds it. */
export const HOOK_MARK = "store import --hook";

/** `--cwd=/` matters: a session ends in any project, and Bun runs the code that a bunfig.toml in the working folder names. */
export const hookCommand = (cliPath: string) => `bun --cwd=/ "${cliPath.replace(/\\/g, "/")}" ${HOOK_MARK}`;

/** The flag of the hook at the start of a session, which imports nothing and only starts a nightly pass that is due. */
export const START_FLAG = "--start";

/**
 * The events that the Harness hooks. The end of a session imports it. The nightly pass starts at the beginning of one, because
 * a program that closes a session can end all that it started: Orca does so within a second, and the pass needs longer.
 */
const EVENTS = { SessionEnd: { command: hookCommand, timeout: 60 }, SessionStart: { command: (cli: string) => `${hookCommand(cli)} ${START_FLAG}`, timeout: 10 } } as const;
type HookEvent = keyof typeof EVENTS;
const EVENT_NAMES = Object.keys(EVENTS) as HookEvent[];
export const hookCommands = (cliPath: string) => EVENT_NAMES.map((e) => EVENTS[e].command(cliPath));

/** The exact commands that `installHook` writes, with any path, or wrote up to 0.13.0, without `--cwd=/`. A command that a person wrote around one does not match. */
const OWN_COMMAND = new RegExp(`^bun (?:--cwd=/ )?"[^"]*harness/src/cli\\.ts" ${HOOK_MARK}(?: ${START_FLAG})?$`);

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

/** The commands of an event's hooks that run the importer: the Harness's own, and those that a person changed. */
function importHooks(settings: Settings, event: HookEvent): { own: string[]; custom: string[] } {
  const commands = (settings.hooks?.[event] ?? []).flatMap((e) => e.hooks ?? []).flatMap((h) => (h.command?.includes(HOOK_MARK) ? [h.command] : []));
  return { own: commands.filter((c) => OWN_COMMAND.test(c)), custom: commands.filter((c) => !OWN_COMMAND.test(c)) };
}

/** The same for all events together. */
function allImportHooks(settings: Settings): { own: string[]; custom: string[] } {
  const all = EVENT_NAMES.map((e) => importHooks(settings, e));
  return { own: all.flatMap((h) => h.own), custom: all.flatMap((h) => h.custom) };
}

/** `before` holds the commands that were there. `custom`: a person changed the hook, so it stays as it is. */
export interface HookChange<R extends string> {
  result: R | "custom";
  before: string[];
}

/**
 * Adds the hooks at the start and the end of a session, or points those that are there at this checkout. An install from
 * before the start hook gets it too. Every other setting and hook stays. A second install changes nothing.
 */
export function installHook(cliPath: string, settingsPath = userSettingsPath()): HookChange<"installed" | "updated" | "already installed"> {
  const settings = readSettings(settingsPath);
  const { own, custom } = allImportHooks(settings);
  if (own.length === 0 && custom.length > 0) return { result: "custom", before: custom };
  let changed = false;
  for (const event of EVENT_NAMES) {
    const { command: commandFor, timeout } = EVENTS[event];
    const command = commandFor(cliPath);
    const there = importHooks(settings, event);
    if (there.own.length === 0) {
      if (there.custom.length > 0) continue;
      ((settings.hooks ??= {})[event] ??= []).push({ hooks: [{ type: "command", command, timeout }] });
      changed = true;
    }
    for (const h of settings.hooks![event]!.flatMap((e) => e.hooks ?? []))
      if (h.command && h.command !== command && OWN_COMMAND.test(h.command)) {
        h.command = command;
        changed = true;
      }
  }
  if (!changed) return { result: "already installed", before: own };
  writeSettings(settingsPath, settings);
  return { result: own.length > 0 ? "updated" : "installed", before: own };
}

/** Takes the Harness's own hooks out of the settings, with the lists that this empties. Everything else stays. */
export function removeHook(settingsPath = userSettingsPath()): HookChange<"removed" | "not installed"> {
  const settings = readSettings(settingsPath);
  const { own, custom } = allImportHooks(settings);
  if (own.length === 0) return custom.length > 0 ? { result: "custom", before: custom } : { result: "not installed", before: [] };
  const hooks = settings.hooks!;
  for (const event of EVENT_NAMES) {
    if (!hooks[event]) continue;
    hooks[event] = hooks[event].flatMap((e) => {
      const left = e.hooks?.filter((h) => !h.command || !OWN_COMMAND.test(h.command));
      if (left?.length === e.hooks?.length) return [e];
      return left?.length ? [{ ...e, hooks: left }] : [];
    });
    if (hooks[event].length === 0) delete hooks[event];
  }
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
