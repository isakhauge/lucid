import { join } from "node:path";
import { loadConfig } from "../core/config";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { detectAndQueue } from "../improve/local";
import { closeStore, openStore, storePath } from "../store/db";
import { installHook, transcriptFromHookInput } from "../store/hook";
import { importFiles, purge, sessionFiles } from "../store/import";
import { formatNightly, nightlyDue, runNightly, startNightlyInBackground } from "../store/nightly";
import { boundaryViolations, NAMED_QUERIES, type QueryConfig, type QueryName, runQuery, toPublic } from "../store/queries";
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
      if (process.env.SKILLS_HARNESS_NO_HOOK) return { ok: true, message: "hook skipped inside a Harness run" };
      const transcript = transcriptFromHookInput(await Bun.stdin.text());
      if (!transcript) return { ok: true, message: "no transcript_path in the hook input" };
      paths = sessionFiles(transcript);
    }
    const db = openStore();
    try {
      const s = importFiles(db, paths.length ? paths : undefined);
      if (hook && nightlyDue(db)) startNightlyInBackground(join(REPO_ROOT, "harness", "src", "cli.ts"));
      const message = `${s.files} file(s): ${s.imported} imported, ${s.unchanged} unchanged, ${s.failed} failed; ${s.invocations} Invocation(s), ${s.evalRuns} Eval run(s). Store: ${storePath()}`;
      return { ok: s.failed === 0, message: json ? JSON.stringify(s) : message, data: s };
    } finally {
      closeStore(db);
    }
  },
};

export const storeNightlyCommand: Command = {
  path: ["store", "nightly"],
  summary: "Run the nightly pass now: store nightly [--no-judge] [--json]. The SessionEnd hook starts it when the last pass is over 24 hours old.",
  async run(args) {
    const db = openStore();
    try {
      const config = loadConfig();
      const report = await runNightly(db, { config, pluginRoot: PLUGIN_ROOT, judge: args.includes("--no-judge") ? null : undefined });
      const queue = detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
      const data = { ...report, findings: queue };
      const text = `${formatNightly(report)}\nImprovement Loop: ${queue.findings} Finding(s); ${queue.queued} queued, ${queue.updated} updated, ${queue.suppressed} suppressed`;
      return { ok: true, message: args.includes("--json") ? JSON.stringify(data) : text, data };
    } finally {
      closeStore(db);
    }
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
  summary: "Install the user-level SessionEnd hook that imports each session into the Store.",
  async run() {
    const result = installHook(join(REPO_ROOT, "harness", "src", "cli.ts"));
    return { ok: true, message: `SessionEnd hook ${result}.` };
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
