import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** The local denylist: never committed, so the names it guards never appear in the repo. */
export function denylistPath(): string {
  return process.env.SKILLS_HARNESS_DENYLIST || join(homedir(), ".skills-harness", "denylist.txt");
}

export interface DenyEntry {
  /** 1-based line in the denylist; findings cite it instead of the term. */
  line: number;
  term: string;
}

/** One term per line; blank lines and `#` comments are skipped. */
export function parseDenylist(text: string): DenyEntry[] {
  return text.split(/\r?\n/).flatMap((raw, i) => {
    const term = raw.trim();
    return term === "" || term.startsWith("#") ? [] : [{ line: i + 1, term }];
  });
}

/** The local denylist, or undefined when there is none (as in CI). */
export function loadDenylist(path = denylistPath()): DenyEntry[] | undefined {
  return existsSync(path) ? parseDenylist(readFileSync(path, "utf8")) : undefined;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A term as a whole word or phrase, any case. */
export const termPattern = (term: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, "giu");

/** Committed generic patterns: they run everywhere, CI included. */
export const GENERIC: { name: string; re: RegExp; allow?: RegExp }[] = [
  {
    name: "an email address",
    re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
    // Placeholder domains and GitHub's no-reply addresses are public by design.
    allow: /@(?:(?:[a-z0-9-]+\.)*example\.(?:com|org|net)|users\.noreply\.github\.com|anthropic\.com)$/i,
  },
  { name: "an internal hostname", re: /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:internal|corp|lan|intranet|localdomain)\b/gi },
];
