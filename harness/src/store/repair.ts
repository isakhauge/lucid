import type { Database } from "bun:sqlite";
import { Database as Sqlite } from "bun:sqlite";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Prices } from "../core/config";
import { excludeMisses } from "./audit";
import { checkPrices, costUsd, formatPrices, type PriceCheck, type Usage, USAGE_COLUMNS } from "./cost";
import { BUSY_MS, closeStore, isBusy, openStore } from "./db";
import { rereadHeld, transcriptsRoot } from "./import";
import { transcriptFiles } from "./nightly";
import { skillSources, syncRegistry } from "./registry";
import { rollup } from "./rollup";

type Named = { skill: string; kind: string };

/** The tokens and the cost of every use in the Store. */
export interface UsageTotals {
  uses: number;
  inputTokens: number;
  outputTokens: number;
  /** The uses whose cost is known, and that cost, without their helpers. */
  priced: number;
  usd: number;
  /** The sessions with a cost from Claude Code, and its sum. */
  sessionsWithCost: number;
  sessionUsd: number;
}

function usageTotals(db: Database, prices: Prices): UsageTotals {
  const uses = db.query(`SELECT model, ${USAGE_COLUMNS} FROM skill_invocations`).all() as (Usage & { model: string | null })[];
  const costs = uses.flatMap((u) => costUsd(prices, u.model, u) ?? []);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const s = db.query("SELECT COUNT(total_cost_usd) AS n, COALESCE(SUM(total_cost_usd), 0) AS usd FROM sessions").get() as { n: number; usd: number };
  return { uses: uses.length, inputTokens: sum(uses.map((u) => u.inputTokens)), outputTokens: sum(uses.map((u) => u.outputTokens)), priced: costs.length, usd: sum(costs), sessionsWithCost: s.n, sessionUsd: s.usd };
}

export interface RepairReport {
  applied: boolean;
  /** The copy of the Store from before the repair. Only with `applied`. */
  backup?: string;
  transcripts: { reread: number; gone: number; failed: number };
  /** The sessions among those transcripts that are gone: their rows stay as they were. */
  sessionsLost: number;
  usage: { before: UsageTotals; after: UsageTotals };
  prices: PriceCheck[];
  /** Invocations with a parent link, before and after. */
  links: { before: number; after: number };
  /** Old missed triggers set aside, per skill. */
  excluded: { skill: string; misses: number }[];
  closed: (Named & { reason: string })[];
  /** Findings that this detection puts in the queue for the first time. */
  added: Named[];
  /** The queue after the repair. */
  queued: Named[];
}

export interface RepairOptions {
  pluginRoot: string;
  /** Detects the Findings and brings the queue up to date. */
  detect: (db: Database) => { closed: (Named & { reason: string })[] };
  /** Default: every transcript under the transcripts root. */
  files?: string[];
  prices: Prices;
}

function repairRows(db: Database, opts: RepairOptions): Omit<RepairReport, "applied" | "backup"> {
  const files = opts.files ?? transcriptFiles(transcriptsRoot());
  const links = () => (db.query("SELECT COUNT(*) AS n FROM skill_invocations WHERE parent_invocation_id IS NOT NULL").get() as { n: number }).n;
  const queue = () => db.query("SELECT id, skill, kind FROM proposals WHERE status = 'queued' ORDER BY kind, skill").all() as (Named & { id: number })[];
  const before = { links: links(), usage: usageTotals(db, opts.prices), queue: new Set(queue().map((q) => q.id)) };
  syncRegistry(db, skillSources(opts.pluginRoot));
  const transcripts = rereadHeld(db, files);
  const sessionsLost = (db.query("SELECT COUNT(*) AS n FROM sessions WHERE source NOT IN (SELECT source FROM transcript_ingest_state WHERE read_hash = content_hash)").get() as { n: number }).n;
  rollup(db);
  const excluded = [...excludeMisses(db, files)].map(([skill, misses]) => ({ skill, misses })).sort((a, b) => b.misses - a.misses || a.skill.localeCompare(b.skill));
  const { closed } = opts.detect(db);
  const after = queue();
  const named = ({ skill, kind }: Named): Named => ({ skill, kind });
  return { transcripts, sessionsLost, usage: { before: before.usage, after: usageTotals(db, opts.prices) }, prices: checkPrices(db, opts.prices), links: { before: before.links, after: links() }, excluded, closed, added: after.filter((q) => !before.queue.has(q.id)).map(named), queued: after.map(named) };
}

/** Another process held the Store for the whole wait. The message is for the user. */
export class StoreInUse extends Error {}

/** The whole Store as it is now. It waits for its turn like `openStore`, but migrates and changes nothing. */
function readWhole(path: string): Uint8Array {
  // Not `readonly`: SQLite cannot read a Store in WAL mode that way when no other process has it open.
  const db = new Sqlite(path, { readwrite: true, create: false });
  try {
    db.run(`PRAGMA busy_timeout = ${BUSY_MS}`);
    db.run("PRAGMA query_only = ON");
    // `serialize` says "Out of memory" when the Store is locked. So the waiting is done by a read before it, in the same transaction.
    return db.transaction(() => {
      db.query("SELECT COUNT(*) FROM sqlite_schema").get();
      return db.serialize();
    })();
  } catch (err) {
    if (isBusy(err)) throw new StoreInUse("Another session is writing to the Store, so it could not be read. Nothing was changed. Run this again in a moment.");
    throw err;
  } finally {
    db.close();
  }
}

/**
 * Repairs old rows: it reads the transcripts behind them again, for what the rows lack, sets aside the missed triggers
 * that the audit would not raise today, and closes the Findings that then no longer hold. It calls no model.
 * Without `apply` it does all of that on a copy, and the Store stays as it is. With `apply` it first saves a copy
 * in `backups/` beside the Store, and then changes everything or, on an error, nothing.
 */
export function repairStore(path: string, apply: boolean, opts: RepairOptions): RepairReport {
  if (apply) {
    const db = openStore(path);
    try {
      const backups = join(dirname(path), "backups");
      mkdirSync(backups, { recursive: true });
      const backup = join(backups, `store-before-repair-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`);
      // The write lock comes before the copy, so nothing can change the Store between the two.
      const rows = db.transaction(() => {
        writeFileSync(backup, db.serialize());
        return repairRows(db, opts);
      }).immediate();
      return { applied: true, backup, ...rows };
    } finally {
      closeStore(db);
    }
  }
  const dir = mkdtempSync(join(tmpdir(), "harness-repair-"));
  try {
    const copy = join(dir, "store.sqlite");
    writeFileSync(copy, readWhole(path));
    const db = openStore(copy);
    try {
      return { applied: false, ...repairRows(db, opts) };
    } finally {
      closeStore(db);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function formatRepair(r: RepairReport): string {
  const { reread, gone, failed } = r.transcripts;
  const names = (list: Named[]) => list.map((f) => `  ${f.kind} ${f.skill}`);
  const { before, after } = r.usage;
  const tokens = (u: UsageTotals) => (u.inputTokens + u.outputTokens).toLocaleString("en-US");
  const usd = (x: number) => `$${x.toFixed(2)}`;
  return [
    r.applied ? "The Store is repaired." : "Preview. The Store is not changed.",
    `Transcripts of old rows: ${reread} read again, ${gone} no longer there${failed ? `, ${failed} could not be read` : ""}. Sessions that stay as they were: ${r.sessionsLost}. Links between Invocations: ${r.links.before} before, ${r.links.after} after.`,
    `Tokens of ${after.uses} use(s): ${tokens(before)} before, ${tokens(after)} after.`,
    `Uses with a known cost: ${before.priced} before, ${after.priced} after (${usd(after.usd)}, without their helper agents).`,
    `Sessions with a cost from Claude Code: ${before.sessionsWithCost} before (${usd(before.sessionUsd)}), ${after.sessionsWithCost} after (${usd(after.sessionUsd)}).`,
    formatPrices(r.prices),
    `Old missed triggers set aside: ${r.excluded.reduce((n, e) => n + e.misses, 0)}${r.excluded.length ? ` (${r.excluded.map((e) => `${e.skill} ${e.misses}`).join(", ")})` : ""}.`,
    `Findings closed: ${r.closed.length}`,
    ...r.closed.map((c) => `  ${c.kind} ${c.skill}: ${c.reason}`),
    `Findings added: ${r.added.length}`,
    ...names(r.added),
    `Findings in the queue: ${r.queued.length}`,
    ...names(r.queued),
    r.applied ? `The Store from before the repair: ${r.backup}` : "To make these changes, run: bun run harness store repair --apply",
  ].join("\n");
}
