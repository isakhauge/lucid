import { loadConfig } from "../../core/config";
import { proseTexts, sentences, where, words, type ProseText } from "../prose";
import { defineRule, type CorpusViolation } from "../registry";
import type { Skill } from "../skill";
import { files, skillMd, VALID, VALID_METADATA, withFm } from "./fixture";
import { violation } from "./util";

/** Runs a matcher over every prose text of a skill; one violation per match. */
function scan(skill: Skill, find: (p: ProseText) => { index: number; message: string }[]) {
  return proseTexts(skill).flatMap((p) => find(p).map((m) => violation(`${where(p, m.index)}: ${m.message}`, p.file)));
}

const matches = (re: RegExp, text: string) => [...text.matchAll(re)];

// ---------------------------------------------------------------- LANG-001 emphasis

const EMPHASIS_WORDS = ["MUST", "CRITICAL", "ALWAYS", "NEVER", "IMPORTANT"];
const CAPS = new RegExp(`(?<![A-Za-z])(${EMPHASIS_WORDS.join("|")})(?![A-Za-z])`, "g");
const BOLD = /(\*\*|__)(?=\S)([^\n]*?\S)\1/g;
/** A bold span is emphasis when it opens with the word: **Never …**, **Important**:. */
const BOLD_WORD = new RegExp(`^(${EMPHASIS_WORDS.join("|")})\\b`, "i");

export const LANG_001 = defineRule({
  id: "LANG-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "No ALL-CAPS or bold MUST, CRITICAL, ALWAYS, NEVER or IMPORTANT, in the description or any markdown file. A lowercase \"never\" in a guardrail is allowed.",
  rationale:
    "Current models follow plain instructions; shouted emphasis makes them overapply a rule and crowds out the rest (spec section 6).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [
      { note: "lowercase never in a guardrail", files: files(undefined, "1. Push the branch. Never push to main; open a pull request.\n") },
      { note: "emphasis word in code", files: files(undefined, "1. Grep for `MUST` in the file.\n") },
      { note: "bold span that does not open with the word", files: files(undefined, "1. **Hex colors**: six digits, never eight.\n") },
    ],
    fail: [
      { note: "ALL-CAPS in the body", files: files(undefined, "1. You MUST run the tests.\n") },
      { note: "bold in a reference", files: files(undefined, undefined, { "references/guide.md": "**Important**: read this.\n" }) },
      { note: "ALL-CAPS in the description", files: files(withFm({ description: "Drafts a fixture. ALWAYS use when testing." })) },
    ],
  },
  check: (skill) =>
    scan(skill, (p) => [
      ...matches(CAPS, p.text).map((m) => ({ index: m.index, message: `"${m[0]}" is shouted emphasis; state the rule plainly` })),
      ...matches(BOLD, p.text)
        .filter((m) => BOLD_WORD.test(m[2]!))
        .map((m) => ({ index: m.index, message: `bold "${m[2]}" is emphasis; state the rule plainly` })),
    ]),
});

// ---------------------------------------------------------------- LANG-002 filler

/** No-op phrases: deleting them changes no instruction. */
export const FILLER = [
  "please",
  "make sure to",
  "make sure that",
  "be sure to",
  "it is important to",
  "it is important that",
  "it's important to",
  "basically",
  "simply",
  "in order to",
  "note that",
  "keep in mind that",
  "feel free to",
];
const FILLER_RE = new RegExp(`\\b(${FILLER.map((f) => f.replace(/ /g, "\\s+")).join("|")})\\b`, "gi");

export const LANG_002 = defineRule({
  id: "LANG-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: `No filler phrases: ${FILLER.map((f) => `"${f}"`).join(", ")}.`,
  rationale: "Filler spends tokens and dilutes the instruction around it; deleting it changes nothing (spec section 6).",
  relaxIn: ["migrating"],
  fixtures: {
    pass: [{ note: "dense imperative", files: files(undefined, "1. Run the tests to check the fix.\n") }],
    fail: [
      { note: "please", files: files(undefined, "1. Please run the tests.\n") },
      { note: "in order to, across a line break", files: files(undefined, "1. Run the tests in\norder to check the fix.\n") },
      { note: "make sure to, in a reference", files: files(undefined, undefined, { "references/guide.md": "Make sure to read this.\n" }) },
    ],
  },
  check: (skill) =>
    scan(skill, (p) => matches(FILLER_RE, p.text).map((m) => ({ index: m.index, message: `"${m[0].replace(/\s+/g, " ")}" is filler; delete it` }))),
});

// ---------------------------------------------------------------- LANG-003 negation

const NEGATION = /\b(never|not|don't|doesn't|cannot|can't|avoid)\b/i;
const QUALIFIER = /\b(unless|except|if|when|whenever|but|other than|apart from)\b/gi;
const STEP = /^\s*(\d+)\.\s/;
const EXCEPTION_REF = /\b(?:unless|except)\b[^.\n]*?\bsteps?\s+(\d+)/gi;

/** Step number -> steps its exceptions point at, for the numbered list items of a text. */
function exceptionGraph(text: string): Map<number, { to: Set<number>; index: number }> {
  const graph = new Map<number, { to: Set<number>; index: number }>();
  let current: number | undefined;
  let offset = 0;
  for (const line of text.split("\n")) {
    const step = STEP.exec(line);
    if (step) current = Number(step[1]);
    if (current !== undefined) {
      const node = graph.get(current) ?? { to: new Set<number>(), index: offset };
      for (const m of line.matchAll(EXCEPTION_REF)) if (Number(m[1]) !== current) node.to.add(Number(m[1]));
      graph.set(current, node);
    }
    offset += line.length + 1;
  }
  return graph;
}

/** Steps that sit on a cycle of exceptions. */
function cyclicSteps(graph: Map<number, { to: Set<number> }>): number[] {
  const reaches = (from: number, target: number, seen = new Set<number>()): boolean => {
    for (const next of graph.get(from)?.to ?? []) {
      if (next === target) return true;
      if (!seen.has(next)) {
        seen.add(next);
        if (reaches(next, target, seen)) return true;
      }
    }
    return false;
  };
  return [...graph.keys()].filter((s) => reaches(s, s));
}

export const LANG_003 = defineRule({
  id: "LANG-003",
  severity: "warning",
  profiles: ["claude-code"],
  statement:
    "A negative instruction carries at most one qualifying clause, and no two steps make exceptions for each other in a cycle. Steer by the positive target.",
  rationale:
    "A prohibition with stacked conditions, or exceptions that point at each other, is hard for a model to apply; a flagged rule goes to a reorder Eval (spec section 6).",
  fixtures: {
    pass: [
      { note: "guardrail with its positive target", files: files(undefined, "1. Never push to main; open a pull request.\n") },
      { note: "one qualifier", files: files(undefined, "1. Do not merge unless the checks pass.\n") },
      { note: "one-way exception", files: files(undefined, "1. Run the tests, except as step 2 says.\n2. Skip the tests for a docs change.\n") },
    ],
    fail: [
      {
        note: "two qualifying clauses",
        files: files(undefined, "1. Do not merge unless the checks pass, except when the change is docs only.\n"),
      },
      {
        note: "cyclic exceptions",
        files: files(undefined, "1. Run the tests, except as step 2 says.\n2. Skip the tests for docs, unless step 1 applies.\n"),
      },
    ],
  },
  check: (skill) =>
    scan(skill, (p) => {
      const out: { index: number; message: string }[] = [];
      let from = 0;
      for (const s of sentences(p.text)) {
        const qualifiers = s.match(QUALIFIER) ?? [];
        if (NEGATION.test(s) && qualifiers.length >= 2) {
          const at = p.text.indexOf(s.split(" ").slice(0, 3).join(" "), from);
          const index = at < 0 ? from : at;
          from = index;
          out.push({ index, message: `a negative with ${qualifiers.length} qualifying clauses (${qualifiers.join(", ")}); state the positive target, one condition each` });
        }
      }
      const graph = exceptionGraph(p.text);
      for (const step of cyclicSteps(graph))
        out.push({ index: graph.get(step)!.index, message: `step ${step} makes an exception that leads back to itself; order the steps instead` });
      return out;
    }),
});

// ---------------------------------------------------------------- LANG-004 prose metrics

const HEDGES = new Set(["might", "may", "could", "perhaps", "possibly", "probably", "likely", "somewhat", "generally", "usually", "typically", "seems", "seem", "appears", "arguably", "maybe"]);
const BE = new Set(["is", "are", "was", "were", "be", "been", "being"]);
const IRREGULAR = new Set(["done", "made", "given", "taken", "written", "known", "shown", "seen", "kept", "left", "found", "built", "run", "set", "put", "sent", "read", "held", "told"]);
const NOMINAL = /^[a-z]{3,}(tion|tions|ment|ments|ance|ances|ence|ences|ity|ities|ness|ization|isation)$/;
const STOP = new Set(
  "a an the and or but nor so yet for of to in on at by with from into onto over under about as than then if when while unless until because that this these those it its it's they them their there here we you your i he she is are was were be been being has have had do does did not no can could will would should may might must each every any all some one two its which who whom whose what where how why".split(" "),
);

export interface ProseMetrics {
  words: number;
  hedges: number;
  passive: number;
  nominalizations: number;
  sentenceLength: number;
  nounStacks: number;
}

/** Rates for one skill: per 100 words (hedges, nominalizations), per sentence (passive, noun stacks), and mean words per sentence. */
export function proseMetrics(skill: Skill): ProseMetrics {
  const all = sentences(proseTexts(skill).map((p) => p.text).join("\n\n"));
  let wordCount = 0, hedges = 0, passive = 0, nominal = 0, stacks = 0;
  for (const s of all) {
    const w = words(s);
    wordCount += w.length;
    hedges += w.filter((x) => HEDGES.has(x)).length;
    nominal += w.filter((x) => NOMINAL.test(x)).length;
    if (w.some((x, i) => BE.has(x) && w[i + 1] !== undefined && (/[a-z]{3,}ed$/.test(w[i + 1]!) || IRREGULAR.has(w[i + 1]!)))) passive++;
    // A noun stack: four or more content words in a row, not counting the sentence's first word (often the verb).
    let run = 0;
    if (w.slice(1).some((x) => (run = STOP.has(x) || x.endsWith("ly") ? 0 : run + 1) >= 4)) stacks++;
  }
  const n = Math.max(all.length, 1);
  const per100 = (x: number) => (wordCount === 0 ? 0 : (100 * x) / wordCount);
  return { words: wordCount, hedges: per100(hedges), passive: passive / n, nominalizations: per100(nominal), sentenceLength: wordCount / n, nounStacks: stacks / n };
}

/** The metrics LANG-004 compares, with the floor under the Plugin median so a near-zero median does not flag one stray hedge. */
const METRICS: { key: Exclude<keyof ProseMetrics, "words">; label: string; floor: number }[] = [
  { key: "hedges", label: "hedges per 100 words", floor: 0.5 },
  { key: "passive", label: "passive sentences per sentence", floor: 0.1 },
  { key: "nominalizations", label: "nominalizations per 100 words", floor: 3 },
  { key: "sentenceLength", label: "words per sentence", floor: 12 },
  { key: "nounStacks", label: "noun stacks per sentence", floor: 0.1 },
];

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

/** A plain fixture skill of the given name and body. */
const plain = (name: string, body: string) => ({
  [`skills/${name}/SKILL.md`]: skillMd({ ...VALID, name, metadata: VALID_METADATA }, body),
});
const PLAIN_BODY = "1. Read the issue.\n2. Write the test.\n3. Run the test.\n4. Fix the code.\n5. Run the test again.\n";
const HEDGED_BODY =
  "1. You might perhaps read the issue, which could possibly help.\n2. It is probably useful if the test is maybe written first.\n3. Generally the test should usually be run, as it seems likely to help.\n";

export const LANG_004 = defineRule({
  id: "LANG-004",
  severity: "warning",
  profiles: ["claude-code"],
  statement:
    "A skill's hedges, passive voice, nominalizations, sentence length and noun stacks stay within `prose.factor` times the Plugin's median, once the Plugin holds `prose.minSkills` skills.",
  rationale:
    "Prose quality is relative: the Plugin's own median is the baseline, and an outlier goes to an Eval rather than failing the build (spec section 6).",
  fixtures: {
    pass: [
      { note: "skills alike", files: { ...plain("a-skill", PLAIN_BODY), ...plain("b-skill", PLAIN_BODY), ...plain("c-skill", PLAIN_BODY) } },
      { note: "too few skills for a baseline", files: { ...plain("a-skill", PLAIN_BODY), ...plain("b-skill", HEDGED_BODY) } },
    ],
    fail: [
      {
        note: "one hedged, passive outlier",
        files: { ...plain("a-skill", PLAIN_BODY), ...plain("b-skill", PLAIN_BODY), ...plain("c-skill", PLAIN_BODY), ...plain("d-skill", HEDGED_BODY) },
      },
    ],
  },
  checkCorpus(c) {
    const { minSkills, factor } = loadConfig().prose;
    if (c.skills.length < minSkills) return [];
    const scored = c.skills.map((s) => ({ skill: s.name, m: proseMetrics(s) })).filter((x) => x.m.words > 0);
    const out: CorpusViolation[] = [];
    for (const { key, label, floor } of METRICS) {
      const base = Math.max(median(scored.map((x) => x.m[key])), floor);
      for (const { skill, m } of scored)
        if (m[key] > factor * base)
          out.push({ skill, file: "SKILL.md", message: `${m[key].toFixed(2)} ${label}, over ${factor}x the Plugin baseline of ${base.toFixed(2)}` });
    }
    return out;
  },
});

// ---------------------------------------------------------------- LANG-005 spelling

/** British stems whose -ise/-isation forms are spelled -ize/-ization in American English. */
const ISE_STEMS =
  "organ recogn real util optim normal serial initial summar priorit categor minim maxim author special standard visual custom synchron emphas final general central local memor apolog critic character token parameter sanit modular capital legal stabil rational symbol vapor".split(" ");
const ISE = new RegExp(`\\b(${ISE_STEMS.join("|")})is(e|es|ed|ing|er|ers|ation|ations)\\b`, "gi");
/** British -our stems; the American form drops the u. */
const OUR_WORDS = "colour behaviour favour honour labour flavour humour neighbour rumour armour harbour".split(" ");
const OUR = new RegExp(`\\b(${OUR_WORDS.join("|")})[a-z]*`, "gi");
/** British word -> American word. */
const WORDS: Record<string, string> = {
  centre: "center", centres: "centers", metre: "meter", metres: "meters", fibre: "fiber", theatre: "theater",
  analyse: "analyze", analysed: "analyzed", analysing: "analyzing", paralyse: "paralyze", catalyse: "catalyze",
  licence: "license", defence: "defense", offence: "offense", grey: "gray", programme: "program", programmes: "programs",
  judgement: "judgment", travelled: "traveled", travelling: "traveling", modelled: "modeled", modelling: "modeling",
  labelled: "labeled", labelling: "labeling", cancelled: "canceled", cancelling: "canceling", signalled: "signaled",
  fulfil: "fulfill", enrol: "enroll", artefact: "artifact", artefacts: "artifacts", whilst: "while", amongst: "among",
  catalogue: "catalog", catalogues: "catalogs", cheque: "check",
};
const WORD_RE = new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b`, "gi");

/** The American spelling of a British variant, if the word is one. */
export function americanFor(word: string): string | undefined {
  const w = word.toLowerCase();
  if (WORDS[w]) return WORDS[w];
  const ise = new RegExp(ISE.source, "i").exec(w);
  if (ise && ise[0] === w) return w.replace(/is(e|es|ed|ing|er|ers|ation|ations)$/, "iz$1");
  if (OUR_WORDS.some((o) => w.startsWith(o))) return w.replace("our", "or");
  return undefined;
}

export const LANG_005 = defineRule({
  id: "LANG-005",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "Prose uses American spelling.",
  rationale: "One spelling keeps terms searchable and matches the Glossary (spec section 6).",
  fixtures: {
    pass: [{ note: "American spelling", files: files(undefined, "1. Organize the colors by behavior.\n2. Analyze the catalog.\n") }],
    fail: [
      { note: "-ise and -our", files: files(undefined, "1. Organise the colours.\n") },
      { note: "listed word, in a reference", files: files(undefined, undefined, { "references/guide.md": "Put the artefact in the centre.\n" }) },
    ],
  },
  check: (skill) =>
    scan(skill, (p) =>
      [...matches(ISE, p.text), ...matches(OUR, p.text), ...matches(WORD_RE, p.text)].map((m) => {
        const word = /^[A-Za-z]+/.exec(p.text.slice(m.index))![0];
        return { index: m.index, message: `"${word}" is British spelling; write "${americanFor(word) ?? "the American form"}"` };
      }),
    ),
});

// ---------------------------------------------------------------- LANG-006 time-sensitive words

const TIME_SENSITIVE = /\b(currently|recently|nowadays|as of (?:19|20)\d\d|at the time of writing|(?:is|are) now|brand[- ]new|new(?:ly)? (?:added|released) )/gi;

export const LANG_006 = defineRule({
  id: "LANG-006",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A skill holds no time-sensitive statement, such as \"currently\", \"recently\", \"as of 2025\" or \"newly added\".",
  rationale: "A skill outlives the moment it was written; a dated statement turns false without any edit, and the agent cannot tell (Anthropic's skill authoring best practices).",
  fixtures: {
    pass: [{ note: "timeless", files: files(undefined, "1. Run the tests. Done when they pass.\n") }],
    fail: [
      { note: "currently", files: files(undefined, "1. The API currently returns XML.\n") },
      { note: "as of a year", files: files(undefined, undefined, { "references/api.md": "As of 2025 the limit is 10.\n" }) },
    ],
  },
  check: (skill) =>
    proseTexts(skill)
      .filter((p) => !p.file.startsWith("evals/"))
      .flatMap((p) => matches(TIME_SENSITIVE, p.text).map((m) => violation(`${where(p, m.index)}: "${m[0].trim()}" is time-sensitive; state what holds regardless of date`, p.file))),
});

// ---------------------------------------------------------------- LANG-007 MCP tool names

/** "MCP tool `x`": the name in code right after the words MCP tool. */
const MCP_TOOL = /MCP tools?\s+`([^`\n]+)`/g;

export const LANG_007 = defineRule({
  id: "LANG-007",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill names an MCP tool fully qualified, as `ServerName:tool_name`.",
  rationale: "Several MCP servers can offer a tool of the same name; the server name makes the reference unambiguous (Anthropic's skill authoring best practices).",
  fixtures: {
    pass: [{ note: "qualified", files: files(undefined, "1. Run the MCP tool `skills-harness:lint`. Done when it reports no errors.\n") }],
    fail: [{ note: "bare tool name", files: files(undefined, "1. Run the MCP tool `lint`. Done when it reports no errors.\n") }],
  },
  check(skill) {
    const texts: [string, string][] = [["SKILL.md", skill.body], ...[...skill.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
    return texts.flatMap(([file, text]) =>
      matches(MCP_TOOL, text)
        .filter((m) => !m[1]!.includes(":"))
        .map((m) => violation(`MCP tool \`${m[1]}\` is not qualified; write \`<server>:${m[1]}\``, file)),
    );
  },
});
