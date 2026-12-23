import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dataFolder, harnessVar, HomeError } from "../core/home";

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

function readDenylist(path: string): DenyEntry[] | undefined {
  try {
    return parseDenylist(readFileSync(path, "utf8"));
  } catch (err) {
    if ((err as { code?: string }).code === "ENOENT") return undefined;
    throw err;
  }
}

/**
 * The local denylist, or undefined when there is none (as in CI). It is never committed, so the names it
 * guards never appear in the repo. LUCID_HARNESS_DENYLIST names another file, which must exist;
 * LUCID_HARNESS_HOME does not change where it is looked for, so setting that one cannot switch PRIV-001 off.
 */
export function loadDenylist(): DenyEntry[] | undefined {
  const named = harnessVar("DENYLIST");
  if (named) {
    const list = readDenylist(named);
    if (!list) throw new HomeError(`The denylist ${named} does not exist. LUCID_HARNESS_DENYLIST or SKILLS_HARNESS_DENYLIST names it.`);
    return list;
  }
  // The second look finds a denylist that `harness store move` moved during the first.
  const look = () => readDenylist(join(dataFolder(), "denylist.txt"));
  return look() ?? look();
}

/** Says whether PRIV-001 had a denylist to check against. */
export const denylistNote = (terms: number | null | undefined) => (typeof terms === "number" ? `Denylist: ${terms} term(s)` : "No denylist: PRIV-001 did not run");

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
