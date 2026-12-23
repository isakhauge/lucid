import pkg from "../../package.json" with { type: "json" };
import type { Command } from "./command";

export const VERSION: string = pkg.version;

export const versionCommand: Command = {
  path: ["version"],
  summary: "Print the Harness version.",
  tool: "version",
  async run() {
    return { ok: true, message: VERSION, data: { version: VERSION } };
  },
};
