/** GLOSSARY.md, parsed from its own prose format: a `**Term**:` line opens a term, an `_Avoid_:` line lists its aliases. */

export interface GlossaryTerm {
  term: string;
  /** Aliases that are wrong everywhere in the Collection. */
  aliases: string[];
  /** 1-based line of the `**Term**:` line. */
  line: number;
  /** The definition: the lines after the term, up to its `_Avoid_:` line or a blank line. */
  definition: string;
}

export interface Glossary {
  terms: GlossaryTerm[];
}

const TERM = /^\*\*(.+?)\*\*:\s*$/;
export const AVOID = /^_Avoid_:\s*(.*)$/;

export function parseGlossary(text: string): Glossary {
  const terms: GlossaryTerm[] = [];
  let current: GlossaryTerm | undefined;
  let defining = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const term = TERM.exec(line);
    if (term) {
      current = { term: term[1]!.trim(), aliases: [], line: i + 1, definition: "" };
      defining = true;
      terms.push(current);
      return;
    }
    const avoid = AVOID.exec(line);
    if (avoid && current) {
      current.aliases.push(...avoid[1]!.split(",").map((a) => a.trim()).filter((a) => a !== ""));
    }
    if (avoid || line === "") defining = false;
    else if (defining && current && !line.startsWith("#")) current.definition = `${current.definition} ${line}`.trim();
    // A heading ends the current term, so an `_Avoid_:` line after it attaches to nothing.
    if (line.startsWith("#")) current = undefined;
  });
  return { terms };
}

/** Lowercase, with runs of spaces, hyphens and underscores read as one space. */
export const normalizePhrase = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, " ").trim();

/** True when the phrase is a Glossary term, or its plural. */
export function isTerm(glossary: Glossary, phrase: string): boolean {
  const p = normalizePhrase(phrase);
  return glossary.terms.some((t) => {
    const n = normalizePhrase(t.term);
    return p === n || p === `${n}s` || p === `${n}es`;
  });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Matches an alias as a whole phrase, any case, with any run of spaces or hyphens between words, and an optional plural.
 * An underscore joins words into one identifier (`skill_name`), which is code, not the alias.
 */
export function aliasPattern(alias: string): RegExp {
  const words = normalizePhrase(alias).split(" ").map(escape);
  return new RegExp(`(?<![\\p{L}\\p{N}_])${words.join("[\\s-]+")}(?:e?s)?(?![\\p{L}\\p{N}_])`, "giu");
}
