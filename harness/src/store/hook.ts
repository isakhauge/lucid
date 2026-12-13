import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** The user-level settings file. CLAUDE_CONFIG_DIR moves it, as it does for Claude Code. */
export const userSettingsPath = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json");

/** Marks the Harness's hook, so a second install finds it. */
export const HOOK_MARK = "store import --hook";

export const hookCommand = (cliPath: string) => `bun "${cliPath.replace(/\\/g, "/")}" ${HOOK_MARK}`;

interface HookEntry {
  matcher?: string;
  hooks?: { type: string; command?: string; timeout?: number }[];
}

/**
 * Adds a SessionEnd hook that imports the session's transcript. It only appends to settings.json:
 * every other setting and hook stays. A second install changes nothing.
 */
export function installHook(cliPath: string, settingsPath = userSettingsPath()): "installed" | "already installed" {
  const settings = existsSync(settingsPath) ? (JSON.parse(readFileSync(settingsPath, "utf8")) as Record<string, unknown>) : {};
  const hooks = (settings.hooks ??= {}) as Record<string, HookEntry[]>;
  const sessionEnd = (hooks.SessionEnd ??= []);
  if (sessionEnd.some((e) => e.hooks?.some((h) => h.command?.includes(HOOK_MARK)))) return "already installed";
  sessionEnd.push({ hooks: [{ type: "command", command: hookCommand(cliPath), timeout: 60 }] });
  mkdirSync(dirname(settingsPath), { recursive: true });
  writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
  return "installed";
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
