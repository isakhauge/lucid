import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../core/config";
import { canMove, moveHome, newHome, noHook, oldHome } from "../core/home";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { detectAndQueue } from "../improve/local";
import { parseDenylist } from "../lint/privacy";
import { closeStore, openStore, releaseStore, storePath } from "../store/db";
import { hookCommand, installHook, removeHook, transcriptFromHookInput, userSettingsPath } from "../store/hook";
import { importFiles, purge, sessionFiles } from "../store/import";
import { formatNightly, nightlyDue, runNightly, startNightlyInBackground } from "../store/nightly";
import { boundaryViolations, NAMED_QUERIES, type QueryConfig, type QueryName, runQuery, toPublic } from "../store/queries";
import { formatRepair, repairStore } from "../store/repair";
import type { Command } from "./command";

export const storeImportCommand: Command = {
  path: ["store", "import"],
  summary: "Import transcripts and Eval reports into the Store: store import [path...] [--json]. With no path it reads every transcript; --hook reads the SessionEnd hook input.",
  tool: "store_import",
  async run(args) {
    const json = args.includes("--json");
    let paths = args.filter((a) => !a.startsWith("--"));
    const hook = args.includes("--hook");
    if (hook) {
      // A judge run or a nightly pass sets this, so their own sessions do not start another pass.
      if (noHook()) return { ok: true, message: "hook skipped inside a Harness run" };
      const transcript = transcriptFromHookInput(await Bun.stdin.text());
      if (!transcript) return { ok: true, message: "no transcript_path in the hook input" };
      paths = sessionFiles(transcript);
    }
    const db = openStore();
    try {
      const s = importFiles(db, paths.length ? paths : undefined);
      if (hook && nightlyDue(db)) startNightlyInBackground(join(REPO_ROOT, "harness", "src", "cli.ts"));
      const message = `${s.files} file(s): ${s.imported} imported, ${s.unchanged} unchanged, ${s.failed} failed; ${s.invocations} Invocation(s), ${s.evalRuns} Eval run(s). Store: ${storePath()}${!hook && canMove() ? `\nThe data is still in ${oldHome()}. Run \`bun run harness store move\` to move it.` : ""}`;
      return { ok: s.failed === 0, message: json ? JSON.stringify(s) : message, data: s };
    } finally {
      closeStore(db);
    }
  },
};

/** The commands that undo a move, for the shell that reads them. */
const GO_BACK =
  process.platform === "win32"
    ? 'in cmd.exe: rmdir "%USERPROFILE%\\.skills-harness" && move "%USERPROFILE%\\.lucid\\harness" "%USERPROFILE%\\.skills-harness"'
    : "rm ~/.skills-harness && mv ~/.lucid/harness ~/.skills-harness";

export const storeMoveCommand: Command = {
  path: ["store", "move"],
  summary: "Move the Harness's data from ~/.skills-harness to ~/.lucid/harness, and leave a link at the old place: store move. Run no lint or commit in an older checkout meanwhile.",
  async run(args) {
    if (args.length > 0) return { ok: false, message: `store move takes no arguments: ${args.join(" ")}` };
    const result = moveHome(releaseStore);
    if (result === "no data") return { ok: true, message: `There is no data to move. New data goes to ${newHome()}.` };
    const first = { moved: `Moved ${oldHome()} to ${newHome()}.`, "link added": `The data was already in ${newHome()}. Added the missing link.`, "already moved": `The data is already in ${newHome()}.` }[result];
    const list = join(newHome(), "denylist.txt");
    const message = [
      first,
      `Store: ${existsSync(storePath()) ? "ok" : "none"}. Denylist: ${existsSync(list) ? `${parseDenylist(readFileSync(list, "utf8")).length} term(s)` : "none, so PRIV-001 does not run"}.`,
      `${oldHome()} is now a link, so older checkouts still work. Leave it there.`,
      `To go back: ${GO_BACK}`,
    ].join("\n");
    return { ok: true, message };
  },
};

export const storeNightlyCommand: Command = {
  path: ["store", "nightly"],
  summary: "Run the nightly pass now: store nightly [--no-judge] [--json]. Its judge calls a model and costs money, up to its cap; --no-judge leaves it out. The SessionEnd hook starts the pass with --no-judge when the last one is over 24 hours old.",
  async run(args) {
    const db = openStore();
    try {
      const config = loadConfig();
      const report = await runNightly(db, { config, pluginRoot: PLUGIN_ROOT, judge: args.includes("--no-judge") ? null : undefined });
      const queue = detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
      const data = { ...report, findings: queue };
      const text = `${formatNightly(report)}\nImprovement Loop: ${queue.findings} Finding(s); ${queue.queued} queued, ${queue.updated} updated, ${queue.closed.length} closed, ${queue.suppressed} suppressed`;
      return { ok: true, message: args.includes("--json") ? JSON.stringify(data) : text, data };
    } finally {
      closeStore(db);
    }
  },
};

export const storeRepairCommand: Command = {
  path: ["store", "repair"],
  summary: "Repair old Store rows and close the Findings that no longer hold: store repair [--apply] [--json]. Without --apply it only shows what it would change. It calls no model.",
  async run(args) {
    const unknown = args.filter((a) => a !== "--apply" && a !== "--json");
    if (unknown.length > 0) return { ok: false, message: `store repair takes --apply and --json only: ${unknown.join(" ")}` };
    const path = storePath();
    if (!existsSync(path)) return { ok: true, message: `There is no Store at ${path}, so there is nothing to repair.` };
    const config = loadConfig();
    const report = repairStore(path, args.includes("--apply"), {
      pluginRoot: PLUGIN_ROOT,
      detect: (db) => detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config),
    });
    return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : formatRepair(report), data: report };
  },
};

export const storeQueryCommand: Command = {
  path: ["store", "query"],
  summary: `Run a named query: store query <${NAMED_QUERIES.join("|")}> [--public] [--json]. --public applies the public boundary.`,
  async run(args) {
    const name = args.find((a) => !a.startsWith("--")) as QueryName | undefined;
    if (!name || !NAMED_QUERIES.includes(name)) return { ok: false, message: `Name a query: ${NAMED_QUERIES.join(", ")}` };
    const db = openStore();
    try {
      let rows = runQuery(db, name, loadConfig().improvement as unknown as QueryConfig);
      if (args.includes("--public")) {
        try {
          rows = toPublic(name, rows);
        } catch (e) {
          return { ok: false, message: (e as Error).message };
        }
        const bad = boundaryViolations(db, rows);
        if (bad.length > 0) return { ok: false, message: `${bad.length} value(s) would break the public boundary; nothing was printed.` };
      }
      const text = rows.length === 0 ? `${name}: none` : rows.map((r) => JSON.stringify(r)).join("\n");
      return { ok: true, message: args.includes("--json") ? JSON.stringify(rows) : text, data: rows };
    } finally {
      closeStore(db);
    }
  },
};

export const storeInstallHookCommand: Command = {
  path: ["store", "install-hook"],
  summary: "Install the user-level SessionEnd hook that imports each session into the Store. When it already runs another checkout, it is pointed at this one.",
  async run() {
    const cli = join(REPO_ROOT, "harness", "src", "cli.ts");
    const { result, before } = installHook(cli);
    if (result === "custom") return customHook(before);
    return { ok: true, message: `SessionEnd hook ${result}.${result === "updated" ? `\nBefore: ${before.join("; ")}\nNow: ${hookCommand(cli)}` : ""}` };
  },
};

/** A hook that a person changed is theirs: the commands only show it. */
const customHook = (commands: string[]) => ({
  ok: false,
  message: `The SessionEnd hook in ${userSettingsPath()} was changed by hand, so it stays as it is. Change or remove it there: ${commands.join("; ")}`,
});

export const storeRemoveHookCommand: Command = {
  path: ["store", "remove-hook"],
  summary: "Remove the SessionEnd hook that `store install-hook` added. Every other hook and setting stays, and so does the Store.",
  async run() {
    const { result, before } = removeHook();
    if (result === "custom") return customHook(before);
    return { ok: true, message: result === "removed" ? `SessionEnd hook removed: ${before.join("; ")}` : "The SessionEnd hook is not installed." };
  },
};

export const storePurgeCommand: Command = {
  path: ["store", "purge"],
  summary: "Delete Store rows from before a date: store purge --before <YYYY-MM-DD>.",
  async run(args) {
    const i = args.indexOf("--before");
    const date = i >= 0 ? new Date(`${args[i + 1]}T00:00:00Z`) : undefined;
    if (!date || Number.isNaN(date.getTime())) return { ok: false, message: "store purge needs --before <YYYY-MM-DD>" };
    const db = openStore();
    try {
      const counts = purge(db, date);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      return { ok: true, message: `${total} row(s) deleted from before ${date.toISOString().slice(0, 10)}.`, data: counts };
    } finally {
      closeStore(db);
    }
  },
};
