import type { Database } from "bun:sqlite";
import { triggerTerms } from "../lint/collision";
import { domainOfName, doorNames, splitName, type Taxonomy } from "../lint/taxonomy";
import { hamming, simhash } from "../store/fingerprint";
import { median } from "../store/rollup";

export type Origin = "store" | "external" | "manual";

/** A candidate on its way in. `text` is kept only for a manual idea: the user's own words. */
export interface Incoming {
  origin: Origin;
  key: string;
  title: string;
  /** Text to take trigger terms and the Fingerprint from; stored only when origin is manual. */
  text: string;
  support: number;
  url?: string;
}

export interface Candidate {
  id: number;
  key: string;
  origin: Origin;
  sources: Origin[];
  title: string;
  paraphrase: string | null;
  url: string | null;
  fingerprint: string;
  terms: string[];
  support: number;
  status: "candidate" | "deferred" | "accepted" | "rejected" | "improvement";
  collision: string | null;
  createdAt: number;
  lastSeenAt: number;
  deferUntil: number | null;
  rejectedSupport: number | null;
}

/** Own skills, by name and description, for the collision check. */
export type OwnSkill = { name: string; description: string };

const MERGE_BITS = 3;
const MIN_SHARED = 2;

function rowToCandidate(r: Record<string, unknown>): Candidate {
  return {
    id: r.id as number, key: r.key as string, origin: r.origin as Origin, sources: JSON.parse((r.sources as string) || "[]") as Origin[],
    title: (r.title as string) ?? "", paraphrase: (r.paraphrase as string) ?? null, url: (r.url as string) ?? null, fingerprint: (r.fingerprint as string) ?? "",
    terms: ((r.terms as string) || "").split(" ").filter(Boolean), support: r.support_sessions as number, status: r.status as Candidate["status"],
    collision: (r.collision as string) ?? null, createdAt: r.created_at as number, lastSeenAt: (r.last_seen_at as number) ?? (r.created_at as number),
    deferUntil: (r.defer_until as number) ?? null, rejectedSupport: (r.rejected_support as number) ?? null,
  };
}

export function allCandidates(db: Database): Candidate[] {
  return (db.query("SELECT * FROM suggestion_candidates").all() as Record<string, unknown>[]).map(rowToCandidate);
}

/** The own skill a text collides with: 2 or more shared trigger terms. */
export function ownCollision(terms: Set<string>, own: OwnSkill[], doors: string[]): string | undefined {
  for (const s of own) {
    const shared = [...triggerTerms(s.description, doors)].filter((t) => terms.has(t));
    if (shared.length >= MIN_SHARED) return s.name;
  }
  return undefined;
}

export interface IngestResult {
  added: number;
  merged: number;
  toImprovement: number;
  stillRejected: number;
  reopened: number;
}

/**
 * Writes candidates to `suggestion_candidates`, with dedupe: a candidate merges into an open one when
 * their Fingerprints are within 3 bits, or when they share 2 or more trigger terms (workflows merge
 * by Fingerprint only). One that collides with an own skill goes to the Improvement Loop. A rejected
 * key stays rejected until its support doubles.
 */
export function ingest(db: Database, items: Incoming[], own: OwnSkill[], doors: string[], now = Date.now()): IngestResult {
  const r: IngestResult = { added: 0, merged: 0, toImprovement: 0, stillRejected: 0, reopened: 0 };
  // The write lock comes before the first read: SQLite refuses a write at once when another process wrote since that read.
  db.transaction(() => {
    for (const item of items) {
      const fingerprint = simhash(item.text || item.title);
      const terms = item.origin === "store" ? new Set<string>() : triggerTerms(item.text, doors);
      const same = db.query("SELECT * FROM suggestion_candidates WHERE key = ?").get(item.key) as Record<string, unknown> | null;
      if (same) {
        const c = rowToCandidate(same);
        if (c.status === "rejected") {
          if (item.support >= 2 * (c.rejectedSupport ?? 0) && item.support > 0) {
            db.query("UPDATE suggestion_candidates SET status = 'candidate', support_sessions = ?, last_seen_at = ?, updated_at = ? WHERE id = ?").run(item.support, now, now, c.id);
            r.reopened++;
          } else {
            db.query("UPDATE suggestion_candidates SET support_sessions = ?, last_seen_at = ?, updated_at = ? WHERE id = ?").run(item.support, now, now, c.id);
            r.stillRejected++;
          }
          continue;
        }
        db.query("UPDATE suggestion_candidates SET support_sessions = MAX(support_sessions, ?), last_seen_at = ?, updated_at = ? WHERE id = ?").run(item.support, now, now, c.id);
        r.merged++;
        continue;
      }
      const collision = item.origin === "store" ? undefined : ownCollision(terms, own, doors);
      if (!collision) {
        const open = allCandidates(db).filter((c) => c.status === "candidate" || c.status === "deferred");
        const twin = open.find(
          (c) => (c.fingerprint && hamming(c.fingerprint, fingerprint) <= MERGE_BITS) || (item.origin !== "store" && c.terms.filter((t) => terms.has(t)).length >= MIN_SHARED),
        );
        if (twin) {
          const sources = [...new Set([...twin.sources, item.origin])];
          const support = twin.sources.includes(item.origin) ? Math.max(twin.support, item.support) : twin.support + item.support;
          db.query("UPDATE suggestion_candidates SET sources = ?, support_sessions = ?, last_seen_at = ?, updated_at = ?, url = COALESCE(url, ?) WHERE id = ?").run(
            JSON.stringify(sources), support, now, now, item.url ?? null, twin.id,
          );
          r.merged++;
          continue;
        }
      }
      db.query(
        `INSERT INTO suggestion_candidates (origin, key, sources, title, paraphrase, url, fingerprint, terms, support_sessions, status, collision, created_at, last_seen_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        item.origin, item.key, JSON.stringify([item.origin]), item.title, item.origin === "manual" ? item.text : null, item.url ?? null, fingerprint, [...terms].join(" "),
        item.support, collision ? "improvement" : "candidate", collision ?? null, now, now, now,
      );
      if (collision) r.toImprovement++;
      else r.added++;
    }
  }).immediate();
  return r;
}

/** Candidates from the Store's uncovered workflows: the mining already applied the support thresholds. */
export function storeCandidates(db: Database): Incoming[] {
  const rows = db.query("SELECT pattern, support_sessions FROM uncovered_patterns").all() as { pattern: string; support_sessions: number }[];
  return rows.map((p) => ({ origin: "store" as const, key: `workflow:${p.pattern}`, title: `workflow ${p.pattern}`, text: p.pattern.replace(/,/g, " "), support: p.support_sessions }));
}

const DAY = 86_400_000;

/** Score = support x recency decay (half-life in days) x a boost per distinct source. Manual ideas take the median support. */
export function score(c: Candidate, medianSupport: number, halfLifeDays: number, now = Date.now()): number {
  const support = c.origin === "manual" && c.sources.length === 1 ? medianSupport : Math.max(c.support, c.origin === "manual" ? medianSupport : 0);
  const decay = 0.5 ** ((now - c.lastSeenAt) / DAY / halfLifeDays);
  return support * decay * (1 + 0.5 * (c.sources.length - 1));
}

export interface Ranked extends Candidate {
  score: number;
  proposedDomain?: string;
  proposedName?: string;
}

/** The open candidates, best first, each with a proposed Domain and name from the Taxonomy. */
export function rankCandidates(db: Database, taxonomy: Taxonomy | undefined, halfLifeDays: number, now = Date.now()): Ranked[] {
  const all = allCandidates(db);
  const open = all.filter((c) => c.status === "candidate" || (c.status === "deferred" && (c.deferUntil ?? 0) <= now));
  const med = Math.max(1, median(all.filter((c) => c.origin !== "manual").map((c) => c.support)));
  return open
    .map((c) => ({ ...c, score: score(c, med, halfLifeDays, now), ...propose(c, taxonomy) }))
    .sort((a, b) => b.score - a.score);
}

/** The Domain whose capability names and deliverables share the most words with the candidate, and a name when its text starts with a listed verb. */
export function propose(c: Pick<Candidate, "terms" | "paraphrase" | "title">, taxonomy: Taxonomy | undefined): { proposedDomain?: string; proposedName?: string } {
  if (!taxonomy) return {};
  const words = new Set([...c.terms, ...((c.paraphrase ?? c.title).toLowerCase().match(/[a-z]+/g) ?? [])]);
  let best: { id: string; hits: number } | undefined;
  for (const d of taxonomy.domains) {
    const vocab = new Set(d.capabilities.flatMap((x) => `${x.name.replace(/-/g, " ")} ${x.deliverable} ${d.concern}`.toLowerCase().match(/[a-z]{4,}/g) ?? []));
    const hits = [...words].filter((w) => vocab.has(w)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { id: d.id, hits };
  }
  if (!best) return {};
  const [first, ...rest] = ((c.paraphrase ?? "").toLowerCase().match(/[a-z]+/g) ?? []) as string[];
  const verb = first && [...taxonomy.verbs.keys()].find((v) => first === v || first === `${v}s` || first === `${v}es`);
  const object = rest.find((w) => w.length > 2 && !["the", "and", "for", "with", "from", "into", "that", "this", "its"].includes(w))?.replace(/s$/, "");
  return { proposedDomain: best.id, ...(verb && object ? { proposedName: `${best.id}-${verb}-${object}` } : {}) };
}

/** Open Gaps (planned capabilities), ranked by the support of the candidates that share 2 or more words with them; a manual idea counts as 1. */
export function rankGaps(db: Database, taxonomy: Taxonomy | undefined): { name: string; deliverable: string; evidence: number }[] {
  if (!taxonomy) return [];
  const open = allCandidates(db).filter((c) => c.status === "candidate" || c.status === "deferred");
  return taxonomy.domains
    .flatMap((d) => d.capabilities.filter((x) => x.status === "planned"))
    .map((x) => {
      const vocab = new Set(`${x.name.replace(/-/g, " ")} ${x.deliverable}`.toLowerCase().match(/[a-z]{4,}/g) ?? []);
      const evidence = open.filter((c) => c.terms.filter((t) => vocab.has(t)).length >= 2).reduce((n, c) => n + Math.max(c.support, 1), 0);
      return { name: x.name, deliverable: x.deliverable, evidence };
    })
    .sort((a, b) => b.evidence - a.evidence || a.name.localeCompare(b.name));
}

export interface ScopeBarInput {
  name: string;
  deliverable: string;
  taxonomy: Taxonomy;
  own: OwnSkill[];
  /** A new Skill Domain's concern: needed when no Skill Domain fits. */
  concern?: string;
  /** Terms tied to one employer, product or private system (the local denylist). */
  denylist?: string[];
}

/** The scope bar (spec section 11.5): the reasons to reject, empty when the candidate passes. */
export function scopeBar(i: ScopeBarInput): string[] {
  const out: string[] = [];
  const { verb, object } = splitName(i.name);
  const domain = domainOfName(i.name, i.taxonomy);
  const doors = doorNames(i.taxonomy);
  if (!doors.includes(domain) && !i.concern) out.push(`1. No Skill Domain fits: \`${domain}\` is not in the Layer Registry. Pass --concern and --layer to add it as a planned Skill Domain, if it earns one.`);
  if (i.taxonomy.domains.some((d) => d.capabilities.some((c) => c.name === i.name))) out.push(`2. \`${i.name}\` is already in the Taxonomy.`);
  const hit = ownCollision(triggerTerms(i.deliverable, doors), i.own, doors);
  if (hit) out.push(`2. The own skill \`${hit}\` already covers it.`);
  const tied = (i.denylist ?? []).find((t) => `${i.name} ${i.deliverable}`.toLowerCase().includes(t.toLowerCase()));
  if (tied) out.push("3. It is tied to one employer, product or private system (a denylist term matches).");
  if (!verb || !object || !i.taxonomy.verbs.has(verb) || !/^[a-z]+(-[a-z]+)*$/.test(i.name)) out.push("4. It cannot be named `<door>-<verb>-<object>` with a verb from the closed list.");
  if (!i.deliverable.trim() || i.deliverable.includes("\n")) out.push("4. It needs one deliverable on one line.");
  return out;
}
