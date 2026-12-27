import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { claudeCommand } from "../core/claude";
import { loadConfig } from "../core/config";
import { canMove, moveHome, newHome, noHook, oldHome } from "../core/home";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { detectAndQueue } from "../improve/local";
import { parseDenylist } from "../lint/privacy";
import { claudeJudge } from "../store/audit";
import { closeStore, openStore, releaseStore, storePath } from "../store/db";
import { hookCommands, installHook, removeHook, START_FLAG, transcriptFromHookInput, userSettingsPath } from "../store/hook";
import { importFiles, purge, sessionFiles } from "../store/import";
import { formatNightly, nightlyDue, passProblem, runNightly, startNightlyInBackground } from "../store/nightly";
import { boundaryViolations, NAMED_QUERIES, type QueryConfig, type QueryName, runQuery, toPublic } from "../store/queries";
import { formatRepair, repairStore, StoreInUse } from "../store/repair";
import { isOwnSkill, OWN_PLUGIN } from "../store/registry";
import { formatRetro, retro } from "../store/retro";
import type { Command } from "./command";

export const storeImportCommand: Command = {
  path: ["store", "import"],
  summary: "Import transcripts and Eval reports into the Store: store import [path...] [--json]. With no path it reads every transcript, except those of headless runs (`claude -p`) that the Store does not hold; --hook reads the SessionEnd hook input, and with --start it only starts a nightly pass that is due.",
  tool: "store_import",
  async run(args) {
    const json = args.includes("--json");
    let paths = args.filter((a) => !a.startsWith("--"));
    const hook = args.includes("--hook");
    if (hook && args.includes(START_FLAG)) {
      startDuePass();
      // Claude Code gives Claude all that a hook prints at the start of a session, so this prints nothing.
      return { ok: true, message: "" };
    }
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
      const message = `${s.files} file(s): ${s.imported} imported, ${s.unchanged} unchanged, ${s.headless ? `${s.headless} headless left out, ` : ""}${s.failed} failed; ${s.invocations} Invocation(s), ${s.evalRuns} Eval run(s). Store: ${storePath()}${!hook && canMove() ? `\nThe data is still in ${oldHome()}. Run \`bun run harness store move\` to move it.` : ""}${withProblem(db)}`;
      return { ok: s.failed === 0, message: json ? JSON.stringify(s) : message, data: s };
    } finally {
      closeStore(db);
    }
  },
};

/** The line about a nightly pass that did not finish, or nothing. */
const withProblem = (db: Database) => {
  const p = passProblem(db);
  return p ? `\n${p}` : "";
};

/** Starts the nightly pass when it is due. Without a Store there is nothing to look at. */
function startDuePass(): void {
  if (noHook() || !existsSync(storePath())) return;
  const db = openStore();
  try {
    if (nightlyDue(db)) startNightlyInBackground(join(REPO_ROOT, "harness", "src", "cli.ts"));
  } finally {
    closeStore(db);
  }
}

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
  summary: "Run the nightly pass now: store nightly [--json]. It costs nothing, and shows how many requests wait for the judge and the most that can cost. With --paid the judge calls a model for each of them, up to its cap. The SessionEnd hook starts the pass without the judge when the last one is over 24 hours old.",
  async run(args) {
    // `--no-judge` is from before `--paid` was needed, and asks for what now happens without it.
    const unknown = args.find((a) => !["--paid", "--no-judge", "--json"].includes(a));
    if (unknown) return { ok: false, message: `Unknown argument: ${unknown}` };
    const paid = args.includes("--paid") && !args.includes("--no-judge");
    const db = openStore();
    try {
      const config = loadConfig();
      const data = await runNightly(db, {
        config,
        pluginRoot: PLUGIN_ROOT,
        judge: paid ? claudeJudge(config.storeJudgeModel, claudeCommand()) : undefined,
        detect: (d) => detectAndQueue(d, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config),
      });
      const queue = data.findings!;
      const text = `${formatNightly(data)}\nImprovement Loop: ${queue.findings} Finding(s); ${queue.queued} queued, ${queue.updated} updated, ${queue.closed.length} closed, ${queue.suppressed} suppressed`;
      const waiting = data.audit.unjudged;
      const cap = `$${config.budgetUsd.storeJudge.toFixed(2)}`;
      const offer =
        paid || waiting === 0
          ? ""
          : `\n${waiting} request(s) wait for the judge, one model call each. The cap is ${cap}, checked before each call, so the most it can cost is ${cap} plus the call that is under way.\nNothing was paid. To have them judged: bun run harness store nightly --paid`;
      return { ok: true, message: args.includes("--json") ? JSON.stringify(data) : text + offer, data };
    } finally {
      closeStore(db);
    }
  },
};

export const storeRepairCommand: Command = {
  path: ["store", "repair"],
  summary: "Repair old Store rows, with their tokens, cost and waiting time, and close the Findings that no longer hold: store repair [--apply] [--json]. Without --apply it only shows what it would change. It calls no model.",
  async run(args) {
    const unknown = args.filter((a) => a !== "--apply" && a !== "--json");
    if (unknown.length > 0) return { ok: false, message: `store repair takes --apply and --json only: ${unknown.join(" ")}` };
    const path = storePath();
    if (!existsSync(path)) return { ok: true, message: `There is no Store at ${path}, so there is nothing to repair.` };
    const config = loadConfig();
    try {
      const report = repairStore(path, args.includes("--apply"), {
        pluginRoot: PLUGIN_ROOT,
        prices: config.pricesUsdPerMillion,
        detect: (db) => detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config),
      });
      return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : formatRepair(report), data: report };
    } catch (err) {
      if (err instanceof StoreInUse) return { ok: false, message: err.message };
      throw err;
    }
  },
};

export const storeRetroCommand: Command = {
  path: ["store", "retro"],
  summary: "Look back at the use of Lucid's own skills, with their cost, time, ratings and missed starts: store retro [--days 30] [--skill <name>] [--json]. It calls no model.",
  async run(args) {
    let days = 30;
    let skill: string | undefined;
    for (let i = 0; i < args.length; i++) {
      const a = args[i]!;
      if (a === "--json") continue;
      if (a !== "--days" && a !== "--skill") return { ok: false, message: `store retro takes --days, --skill and --json only: ${a}` };
      const value = args[++i] ?? "";
      if (a === "--days") {
        if (!/^[1-9]\d{0,4}$/.test(value)) return { ok: false, message: "--days needs a number of days, such as 30" };
        days = Number(value);
      } else {
        skill = value.includes(":") ? value : `${OWN_PLUGIN}:${value}`;
        if (!/^[^-]/.test(value) || !isOwnSkill(skill)) return { ok: false, message: `--skill needs the name of one of Lucid's own skills, such as git${value ? `: ${value}` : ""}` };
      }
    }
    const path = storePath();
    if (!existsSync(path)) return { ok: true, message: `There is no Store at ${path}, so there is nothing to look back at.` };
    const config = loadConfig();
    const db = openStore();
    try {
      const report = retro(db, { days, skill, minUses: config.improvement.weakMinInvocations!, prices: config.pricesUsdPerMillion });
      return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : `${formatRetro(report)}${withProblem(db)}`, data: report };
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
  summary: "Install the user-level hooks: the SessionEnd hook imports each session into the Store, and the SessionStart hook starts the nightly pass when it is due. Hooks that run another checkout are pointed at this one.",
  async run() {
    const cli = join(REPO_ROOT, "harness", "src", "cli.ts");
    const { result, before } = installHook(cli);
    if (result === "custom") return customHook(before);
    return { ok: true, message: `SessionStart and SessionEnd hook ${result}.${result === "updated" ? `\nBefore: ${before.join("; ")}\nNow: ${hookCommands(cli).join("; ")}` : ""}` };
  },
};

/** A hook that a person changed is theirs: the commands only show it. */
const customHook = (commands: string[]) => ({
  ok: false,
  message: `The Harness hook in ${userSettingsPath()} was changed by hand, so it stays as it is. Change or remove it there: ${commands.join("; ")}`,
});

export const storeRemoveHookCommand: Command = {
  path: ["store", "remove-hook"],
  summary: "Remove the hooks that `store install-hook` added. Every other hook and setting stays, and so does the Store.",
  async run() {
    const { result, before } = removeHook();
    if (result === "custom") return customHook(before);
    return { ok: true, message: result === "removed" ? `SessionStart and SessionEnd hook removed: ${before.join("; ")}` : "The Harness hooks are not installed." };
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
