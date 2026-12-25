import type { Database } from "bun:sqlite";
import { Database as Sqlite } from "bun:sqlite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { excludeMisses } from "./audit";
import { closeStore, openStore } from "./db";
import { rereadHeld, transcriptsRoot } from "./import";
import { transcriptFiles } from "./nightly";
import { skillSources, syncRegistry } from "./registry";
import { rollup } from "./rollup";

type Named = { skill: string; kind: string };

export interface RepairReport {
  applied: boolean;
  /** The copy of the Store from before the repair. Only with `applied`. */
  backup?: string;
  transcripts: { reread: number; gone: number; failed: number };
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
}

function repairRows(db: Database, opts: RepairOptions): Omit<RepairReport, "applied" | "backup"> {
  const files = opts.files ?? transcriptFiles(transcriptsRoot());
  const links = () => (db.query("SELECT COUNT(*) AS n FROM skill_invocations WHERE parent_invocation_id IS NOT NULL").get() as { n: number }).n;
  const queue = () => db.query("SELECT id, skill, kind FROM proposals WHERE status = 'queued' ORDER BY kind, skill").all() as (Named & { id: number })[];
  const before = { links: links(), queue: new Set(queue().map((q) => q.id)) };
  syncRegistry(db, skillSources(opts.pluginRoot));
  const transcripts = rereadHeld(db, files);
  rollup(db);
  const excluded = [...excludeMisses(db, files)].map(([skill, misses]) => ({ skill, misses })).sort((a, b) => b.misses - a.misses || a.skill.localeCompare(b.skill));
  const { closed } = opts.detect(db);
  const after = queue();
  const named = ({ skill, kind }: Named): Named => ({ skill, kind });
  return { transcripts, links: { before: before.links, after: links() }, excluded, closed, added: after.filter((q) => !before.queue.has(q.id)).map(named), queued: after.map(named) };
}

/**
 * Repairs old rows: it reads the transcripts behind them again, for their parent links, sets aside the missed triggers
 * that the audit would not raise today, and closes the Findings that then no longer hold. It calls no model.
 * Without `apply` it does all of that on a copy, and the Store stays as it is. With `apply` it first saves a copy
 * beside the Store, and then changes everything or, on an error, nothing.
 */
export function repairStore(path: string, apply: boolean, opts: RepairOptions): RepairReport {
  if (apply) {
    const db = openStore(path);
    try {
      const backup = join(dirname(path), `store-before-repair-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`);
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
    // Not `readonly`: SQLite cannot read a Store in WAL mode that way when no other process has it open.
    const original = new Sqlite(path, { readwrite: true, create: false });
    const copy = join(dir, "store.sqlite");
    try {
      original.run("PRAGMA query_only = ON");
      writeFileSync(copy, original.serialize());
    } finally {
      original.close();
    }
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
  return [
    r.applied ? "The Store is repaired." : "Preview. The Store is not changed.",
    `Transcripts of old rows: ${reread} read again, ${gone} no longer there${failed ? `, ${failed} could not be read` : ""}. Links between Invocations: ${r.links.before} before, ${r.links.after} after.`,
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
