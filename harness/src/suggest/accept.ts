import type { Database } from "bun:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { parseTaxonomy, splitName } from "../lint/taxonomy";
import { scopeBar, type OwnSkill } from "./candidates";

/** Adds a planned capability under its Domain in taxonomy.yaml text, and a planned Domain when it is new. */
export function addCapability(text: string, name: string, deliverable: string, purpose?: string): string {
  const { domain } = splitName(name);
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const cap = [`      - name: ${name}`, `        deliverable: ${JSON.stringify(deliverable)}`, "        status: planned"];
  const start = lines.findIndex((l) => l === `  - id: ${domain}`);
  if (start < 0) {
    if (!purpose) throw new Error(`no Domain ${domain}`);
    const verbs = lines.findIndex((l) => /^verbs:/.test(l));
    const block = [`  - id: ${domain}`, `    purpose: ${JSON.stringify(purpose)}`, "    status: planned", "    capabilities:", ...cap, ""];
    lines.splice(verbs < 0 ? lines.length : verbs, 0, ...block);
    return lines.join("\n");
  }
  let end = start + 1;
  while (end < lines.length && !/^  - id: /.test(lines[end]!) && !/^\S/.test(lines[end]!)) end++;
  while (end > start && lines[end - 1]!.trim() === "") end--;
  lines.splice(end, 0, ...cap);
  return lines.join("\n");
}

/** Adds a Domain id as a Glossary term at the end of the "## Skill Domains" section. */
export function addDomainTerm(glossary: string, id: string, purpose: string): string {
  const lines = glossary.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l === "## Skill Domains");
  if (start < 0) throw new Error('GLOSSARY.md has no "## Skill Domains" section');
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  while (end > start && lines[end - 1]!.trim() === "") end--;
  lines.splice(end, 0, "", `**${id}**:`, `The Skill Domain of ${purpose.charAt(0).toLowerCase()}${purpose.slice(1).replace(/\.?$/, ".")}`);
  return lines.join("\n");
}

export interface AcceptInput {
  id: number;
  name: string;
  deliverable: string;
  purpose?: string;
  taxonomyFile: string;
  glossaryFile: string;
  own: OwnSkill[];
  denylist?: string[];
  now?: number;
}

/**
 * Accepts a candidate: the scope bar must pass, then a planned capability with the approved one-line
 * deliverable goes to taxonomy.yaml, which opens a Gap. A new Domain also gets its Glossary term.
 * Only the approved name and text leave the Store. Returns the scope-bar reasons when it refuses.
 */
export function accept(db: Database, i: AcceptInput): { ok: true } | { ok: false; reasons: string[] } {
  const row = db.query("SELECT status FROM suggestion_candidates WHERE id = ?").get(i.id) as { status: string } | null;
  if (!row) return { ok: false, reasons: [`no candidate ${i.id}`] };
  if (row.status !== "candidate" && row.status !== "deferred") return { ok: false, reasons: [`candidate ${i.id} is ${row.status}`] };
  const text = readFileSync(i.taxonomyFile, "utf8");
  const { taxonomy, errors } = parseTaxonomy(text);
  if (!taxonomy) return { ok: false, reasons: errors };
  const domainExists = taxonomy.domains.some((d) => d.id === splitName(i.name).domain);
  const reasons = scopeBar({ name: i.name, deliverable: i.deliverable, taxonomy, own: i.own, purpose: domainExists ? undefined : i.purpose, denylist: i.denylist });
  if (reasons.length) return { ok: false, reasons };
  const next = addCapability(text, i.name, i.deliverable, domainExists ? undefined : i.purpose);
  const check = parseTaxonomy(next);
  if (!check.taxonomy) return { ok: false, reasons: check.errors };
  writeFileSync(i.taxonomyFile, next);
  if (!domainExists) writeFileSync(i.glossaryFile, addDomainTerm(readFileSync(i.glossaryFile, "utf8"), splitName(i.name).domain, i.purpose!));
  const now = i.now ?? Date.now();
  db.query("UPDATE suggestion_candidates SET status = 'accepted', paraphrase = ?, reason = ?, updated_at = ? WHERE id = ?").run(i.deliverable, `accepted as ${i.name}`, now, i.id);
  return { ok: true };
}

/** Rejects a candidate. It stays in the Store with its reason, suppressed until its support doubles, and never leaves it. */
export function reject(db: Database, id: number, reason: string, now = Date.now()): boolean {
  return db.query("UPDATE suggestion_candidates SET status = 'rejected', reason = ?, rejected_support = support_sessions, updated_at = ? WHERE id = ? AND status IN ('candidate', 'deferred')").run(reason, now, id).changes > 0;
}

export function defer(db: Database, id: number, days: number, now = Date.now()): boolean {
  return db.query("UPDATE suggestion_candidates SET status = 'deferred', defer_until = ?, updated_at = ? WHERE id = ? AND status IN ('candidate', 'deferred')").run(now + days * 86_400_000, now, id).changes > 0;
}
