import type { Database } from "bun:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { domainOfName, parseRegistry, splitName } from "../lint/taxonomy";
import { scopeBar, type OwnSkill } from "./candidates";

/** Adds a planned capability under its Skill Domain in taxonomy.yaml text, opening the Skill Domain's list when it has none. */
export function addCapability(text: string, name: string, deliverable: string, domain = splitName(name).domain): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const cap = [`    - name: ${name}`, `      deliverable: ${JSON.stringify(deliverable)}`, "      status: planned"];
  const start = lines.findIndex((l) => l === `  ${domain}:`);
  if (start < 0) {
    const verbs = lines.findIndex((l) => /^verbs:/.test(l));
    let at = verbs < 0 ? lines.length : verbs;
    while (at > 0 && lines[at - 1]!.trim() === "") at--;
    lines.splice(at, 0, `  ${domain}:`, ...cap);
    return lines.join("\n");
  }
  let end = start + 1;
  while (end < lines.length && /^ {4}/.test(lines[end]!)) end++;
  lines.splice(end, 0, ...cap);
  return lines.join("\n");
}

/** Adds a planned Skill Domain to layers.yaml text. */
export function addLayerEntry(text: string, id: string, layer: number, concern: string): string {
  const base = text.replace(/\r\n/g, "\n").replace(/\n*$/, "\n");
  return `${base}- id: ${id}\n  layer: ${layer}\n  concern: ${JSON.stringify(concern)}\n  status: planned\n`;
}

/** Adds a Skill Domain id as a Glossary term at the end of the "## Skill Domains" section. */
export function addDomainTerm(glossary: string, id: string, concern: string): string {
  const lines = glossary.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => l === "## Skill Domains");
  if (start < 0) throw new Error('GLOSSARY.md has no "## Skill Domains" section');
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  while (end > start && lines[end - 1]!.trim() === "") end--;
  lines.splice(end, 0, "", `**${id}**:`, `The Skill Domain of ${concern.charAt(0).toLowerCase()}${concern.slice(1).replace(/\.?$/, ".")}`);
  return lines.join("\n");
}

export interface AcceptInput {
  id: number;
  name: string;
  deliverable: string;
  /** A new Skill Domain's concern and Layer: both needed when no Skill Domain fits. */
  concern?: string;
  layer?: number;
  layersFile: string;
  taxonomyFile: string;
  glossaryFile: string;
  own: OwnSkill[];
  denylist?: string[];
  now?: number;
}

/**
 * Accepts a candidate: the scope bar must pass, then a planned capability with the approved one-line
 * deliverable goes to taxonomy.yaml, which opens a Gap. A new Skill Domain also gets its layers.yaml entry and its Glossary term.
 * Only the approved name and text leave the Store. Returns the scope-bar reasons when it refuses.
 */
export function accept(db: Database, i: AcceptInput): { ok: true } | { ok: false; reasons: string[] } {
  const row = db.query("SELECT status FROM suggestion_candidates WHERE id = ?").get(i.id) as { status: string } | null;
  if (!row) return { ok: false, reasons: [`no candidate ${i.id}`] };
  if (row.status !== "candidate" && row.status !== "deferred") return { ok: false, reasons: [`candidate ${i.id} is ${row.status}`] };
  const text = readFileSync(i.taxonomyFile, "utf8");
  const layersText = readFileSync(i.layersFile, "utf8");
  const { taxonomy, layerErrors, taxonomyErrors } = parseRegistry(layersText, text);
  if (!taxonomy) return { ok: false, reasons: [...layerErrors, ...taxonomyErrors] };
  const domain = domainOfName(i.name, taxonomy);
  const domainExists = taxonomy.domains.some((d) => d.id === domain);
  const reasons = scopeBar({ name: i.name, deliverable: i.deliverable, taxonomy, own: i.own, concern: domainExists ? undefined : i.concern, denylist: i.denylist });
  if (!domainExists && i.concern && !(Number.isInteger(i.layer) && i.layer! >= 0)) reasons.push("1. A new Skill Domain needs --layer, an integer, 0 or higher.");
  if (reasons.length) return { ok: false, reasons };
  const nextLayers = domainExists ? layersText : addLayerEntry(layersText, domain, i.layer!, i.concern!);
  const next = addCapability(text, i.name, i.deliverable, domain);
  const check = parseRegistry(nextLayers, next);
  if (!check.taxonomy || check.layerErrors.length || check.taxonomyErrors.length) return { ok: false, reasons: [...check.layerErrors, ...check.taxonomyErrors] };
  writeFileSync(i.taxonomyFile, next);
  if (!domainExists) {
    writeFileSync(i.layersFile, nextLayers);
    writeFileSync(i.glossaryFile, addDomainTerm(readFileSync(i.glossaryFile, "utf8"), domain, i.concern!));
  }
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
