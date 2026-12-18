import { DEFAULT_LIMITS, notForTargets, pairs } from "../collision";
import { defineRule, type CorpusViolation } from "../registry";
import { skillMd, VALID } from "./fixture";

/** A fixture skill at skills/<name>/ with a description. */
const skillAt = (name: string, description: string) => ({ [`skills/${name}/SKILL.md`]: skillMd({ ...VALID, name, description }) });

const COMPRESS = "Compresses prose. Use when a draft is too long, or when a design doc needs fewer words.";
const SHORTEN = "Compresses notes. Use when meeting notes are too long, or when a design doc needs a summary.";

const domainIds = (c: { taxonomy?: { domains: { id: string }[] } }) => c.taxonomy?.domains.map((d) => d.id) ?? [];
const description = (skills: { name: string; frontmatter?: Record<string, unknown> | null }[], name: string) => {
  const d = skills.find((s) => s.name === name)?.frontmatter?.description;
  return typeof d === "string" ? d : "";
};

export const COLL_001 = defineRule({
  id: "COLL-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: `Two skills that share ${DEFAULT_LIMITS.minSharedTerms} or more trigger terms, or whose names are ${DEFAULT_LIMITS.maxNameEdits} edits or fewer apart, each carry a "Not for …, see <other>" clause. Different verbs in their names veto the flag, and so does a pair of a Front Door and a skill of its Skill Domain.`,
  rationale:
    "The agent picks a skill from its description alone; two descriptions that answer the same request split the triggers between them. A Not-for clause sends each request to one skill (spec sections 3.5 and 8.9).",
  fixtures: {
    pass: [
      {
        note: "shared terms, with Not-for clauses both ways",
        files: {
          ...skillAt("a-compress-prose", `${COMPRESS} Not for notes, see b-compress-notes.`),
          ...skillAt("b-compress-notes", `${SHORTEN} Not for prose, see a-compress-prose.`),
        },
      },
      {
        note: "shared terms, vetoed by different verbs",
        files: { ...skillAt("a-compress-prose", COMPRESS), ...skillAt("a-simplify-prose", "Simplifies prose. Use when a draft is too long, or when a design doc needs fewer words.") },
      },
      {
        note: "a Front Door and a skill of its Skill Domain",
        files: { ...skillAt("a-compress-prose", COMPRESS), ...skillAt("a", "Routes prose work. Use when a draft is too long, or when a design doc needs fewer words.") },
      },
      {
        note: "Internal Skills claim no trigger",
        files: {
          ...skillAt("a-compress-prose", "Compresses prose. Only loaded when Delegated by lucid:a; not for direct use."),
          ...skillAt("b-compress-notes", "Compresses notes. Only loaded when Delegated by lucid:b; not for direct use."),
        },
      },
      { note: "unrelated triggers", files: { ...skillAt("a-compress-prose", COMPRESS), ...skillAt("a-diagnose-bug", "Diagnoses a bug. Use when a test fails, or when a crash has no known cause.") } },
    ],
    fail: [
      { note: "shared trigger terms, same verb", files: { ...skillAt("a-compress-prose", COMPRESS), ...skillAt("b-compress-notes", SHORTEN) } },
      { note: "names within two edits", files: { ...skillAt("a-name-concept", "Names a concept."), ...skillAt("a-name-concepts", "Names many concepts.") } },
      {
        note: "a Not-for clause on one side only",
        files: { ...skillAt("a-compress-prose", `${COMPRESS} Not for notes, see b-compress-notes.`), ...skillAt("b-compress-notes", SHORTEN) },
      },
    ],
  },
  checkCorpus(c) {
    const out: CorpusViolation[] = [];
    for (const p of pairs(c.skills, domainIds(c)).filter((x) => x.flagged)) {
      const why = p.sharedTerms.length >= DEFAULT_LIMITS.minSharedTerms ? `shared trigger terms: ${p.sharedTerms.join(", ")}` : `names ${p.nameDistance} edit(s) apart`;
      for (const [self, other] of [[p.a, p.b], [p.b, p.a]] as const)
        if (!notForTargets(description(c.skills, self)).includes(other))
          out.push({ skill: self, file: "SKILL.md", message: `collides with ${other} (${why}); add "Not for …, see ${other}." to the description` });
    }
    return out;
  },
});

export const COLL_002 = defineRule({
  id: "COLL-002",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A \"Not for …, see <sibling>\" clause names a skill that exists and that the collision rule flags.",
  rationale: "A Not-for clause spends description budget; it belongs only where the collision rule flags a sibling (spec section 3.5).",
  fixtures: {
    pass: [
      {
        note: "a flagged sibling",
        files: {
          ...skillAt("a-compress-prose", `${COMPRESS} Not for notes, see b-compress-notes.`),
          ...skillAt("b-compress-notes", `${SHORTEN} Not for prose, see a-compress-prose.`),
        },
      },
    ],
    fail: [
      { note: "an unflagged sibling", files: { ...skillAt("a-compress-prose", `${COMPRESS} Not for bugs, see a-diagnose-bug.`), ...skillAt("a-diagnose-bug", "Diagnoses a bug.") } },
      { note: "a sibling that does not exist", files: skillAt("a-compress-prose", `${COMPRESS} Not for notes, see b-nothing-here.`) },
    ],
  },
  checkCorpus(c) {
    const flagged = new Set(pairs(c.skills, domainIds(c)).filter((p) => p.flagged).flatMap((p) => [`${p.a}|${p.b}`, `${p.b}|${p.a}`]));
    const names = new Set(c.skills.map((s) => s.name));
    const out: CorpusViolation[] = [];
    for (const s of c.skills)
      for (const t of notForTargets(description(c.skills, s.name))) {
        if (!names.has(t)) out.push({ skill: s.name, file: "SKILL.md", message: `"Not for" names ${t}, which does not exist` });
        else if (!flagged.has(`${s.name}|${t}`)) out.push({ skill: s.name, file: "SKILL.md", message: `"Not for" names ${t}, which the collision rule does not flag; drop the clause` });
      }
    return out;
  },
});
