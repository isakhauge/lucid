import { GLOSSARY_PATH } from "../collection";
import { isTerm } from "../glossary";
import { defineRule, type CollectionViolation } from "../registry";
import type { Skill } from "../skill";
import { splitName, TAXONOMY_PATH, verbForBanned, type Taxonomy } from "../taxonomy";
import { skillMd, VALID, VALID_METADATA } from "./fixture";
import { fm, meta } from "./util";

/** A fixture Taxonomy: one active Domain, one retired Domain, two verbs. */
const TAXONOMY = `domains:
  - id: widget
    purpose: Parts that each do one job.
    status: active
    capabilities:
      - name: widget-check-part
        deliverable: a check report
        status: planned
  - id: gadget
    purpose: Old parts.
    status: retired
verbs:
  check: { meaning: measure a part, banned: [lint, test] }
  diagnose: { meaning: find a root cause, banned: [debug] }
`;
const GLOSSARY = "**widget**:\nThe Domain of parts.\n\n**gadget**:\nThe old Domain.\n";
const BASE = { [TAXONOMY_PATH]: TAXONOMY, [GLOSSARY_PATH]: GLOSSARY };

/** A fixture skill at skills/<name>/ in a Domain, with a description. */
function skillAt(name: string, domain = splitName(name).domain, description = "Checks a part. Use when testing a rule.") {
  const frontmatter = { ...VALID, name, description, metadata: { ...VALID_METADATA, domain } };
  return { [`skills/${name}/SKILL.md`]: skillMd(frontmatter) };
}

/** Runs a per-skill check over every skill, once the Taxonomy can be read. */
function eachSkill(check: (skill: Skill, t: Taxonomy) => string[]) {
  return (c: { skills: Skill[]; taxonomy?: Taxonomy }): CollectionViolation[] => {
    const t = c.taxonomy;
    if (!t) return [];
    return c.skills.flatMap((s) => check(s, t).map((message) => ({ skill: s.name, file: "SKILL.md", message })));
  };
}

const domainOf = (s: Skill) => (typeof meta(s)?.domain === "string" ? (meta(s)!.domain as string) : undefined);
const nameOf = (s: Skill) => (typeof fm(s)?.name === "string" ? (fm(s)!.name as string) : s.name);

export const TAX_001 = defineRule({
  id: "TAX-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "`taxonomy.yaml` validates: Domains with `id`, `purpose`, `status` and `export`; capabilities named `<domain>-<verb>-<object>` with a one-line deliverable and a status; a closed verb list with a meaning and banned synonyms; every Domain id a Glossary term.",
  rationale: "The Taxonomy is the single source of Domains and verbs; every naming rule reads it, so it must be well formed (spec section 5.3).",
  fixtures: {
    pass: [{ note: "a valid Taxonomy", files: BASE }],
    fail: [
      { note: "missing", files: { [GLOSSARY_PATH]: GLOSSARY } },
      { note: "does not parse", files: { ...BASE, [TAXONOMY_PATH]: "domains: [\n" } },
      { note: "capability verb not on the list", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "widget-paint-part") } },
      { note: "capability prefix is another Domain", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "gadget-check-part") } },
      { note: "banned synonym is also a verb", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("[debug]", "[debug, check]") } },
      { note: "retired capability without successor", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("status: planned", "status: retired") } },
      { note: "Domain id not a Glossary term", files: { ...BASE, [GLOSSARY_PATH]: "**widget**:\nThe Domain of parts.\n" } },
    ],
  },
  checkCollection(c) {
    const out = c.taxonomyErrors.map((e) => `\`${TAXONOMY_PATH}\` ${e}`);
    for (const d of c.taxonomy?.domains ?? []) if (!isTerm(c.glossary, d.id)) out.push(`Domain \`${d.id}\` is not a Glossary term`);
    return out.map((message) => ({ skill: "", file: TAXONOMY_PATH, message }));
  },
});

export const TAX_002 = defineRule({
  id: "TAX-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "`metadata.domain` names a Domain in `taxonomy.yaml` that is not retired.",
  rationale: "Every skill belongs to exactly one Domain, and the Taxonomy lists them all (spec sections 3.3 and 5.1).",
  fixtures: {
    pass: [{ note: "a known Domain", files: { ...BASE, ...skillAt("widget-check-part") } }],
    fail: [
      { note: "an unknown Domain", files: { ...BASE, ...skillAt("sprocket-check-part") } },
      { note: "a retired Domain", files: { ...BASE, ...skillAt("gadget-check-part") } },
    ],
  },
  checkCollection: eachSkill((s, t) => {
    const dom = domainOf(s);
    if (dom === undefined) return [];
    const d = t.domains.find((x) => x.id === dom);
    if (!d) return [`\`metadata.domain\` "${dom}" is not a Domain in ${TAXONOMY_PATH}`];
    return d.status === "retired" ? [`\`metadata.domain\` "${dom}" is retired`] : [];
  }),
});

export const NAME_001 = defineRule({
  id: "NAME-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A name is `<domain>-<verb>-<object>`, or the bare Domain id for a Front Door, and its prefix equals `metadata.domain`.",
  rationale: "One grammar makes a skill's Domain and action readable from its name, and keeps the flat skills/ folder sorted by Domain (spec section 5.2).",
  fixtures: {
    pass: [
      { note: "domain-verb-object", files: { ...BASE, ...skillAt("widget-check-part") } },
      { note: "object of two words", files: { ...BASE, ...skillAt("widget-check-spare-part") } },
      { note: "Front Door", files: { ...BASE, ...skillAt("widget", "widget", "Routes to the widget skills.") } },
    ],
    fail: [
      { note: "no object", files: { ...BASE, ...skillAt("widget-check") } },
      { note: "prefix is not the Domain", files: { ...BASE, ...skillAt("part-check-widget", "widget") } },
      { note: "bare id of another Domain", files: { ...BASE, ...skillAt("gadget", "widget") } },
    ],
  },
  checkCollection: eachSkill((s) => {
    const dom = domainOf(s);
    if (dom === undefined) return [];
    const name = nameOf(s);
    const { domain, verb, object } = splitName(name);
    const out: string[] = [];
    if (domain !== dom) out.push(`name "${name}" must start with its Domain \`${dom}\``);
    else if (verb !== undefined && object === undefined) out.push(`name "${name}" must be <domain>-<verb>-<object>, or the bare Domain id for a Front Door`);
    return out;
  }),
});

export const NAME_002 = defineRule({
  id: "NAME-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "The verb in a name is on the closed verb list in `taxonomy.yaml`.",
  rationale: "A closed verb list keeps names predictable and stops two verbs from meaning one action (spec section 5.5).",
  fixtures: {
    pass: [{ note: "listed verb", files: { ...BASE, ...skillAt("widget-check-part") } }],
    fail: [{ note: "unlisted verb", files: { ...BASE, ...skillAt("widget-paint-part", undefined, "Paints a part. Use when testing a rule.") } }],
  },
  checkCollection: eachSkill((s, t) => {
    const { verb, object } = splitName(nameOf(s));
    if (verb === undefined || object === undefined || t.verbs.has(verb) || verbForBanned(t, verb)) return []; // NAME-003 reports a banned synonym
    return [`verb \`${verb}\` is not on the closed verb list; pick one, or add it to ${TAXONOMY_PATH}`];
  }),
});

export const NAME_003 = defineRule({
  id: "NAME-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "The verb in a name is not a banned synonym from `taxonomy.yaml`.",
  rationale: "Each action has one verb; its synonyms are banned in names only, so prose may still use them (spec section 5.3).",
  fixtures: {
    pass: [{ note: "banned word as the object", files: { ...BASE, ...skillAt("widget-check-test") } }],
    fail: [{ note: "banned synonym as the verb", files: { ...BASE, ...skillAt("widget-lint-part", undefined, "Lints a part. Use when testing a rule.") } }],
  },
  checkCollection: eachSkill((s, t) => {
    const { verb, object } = splitName(nameOf(s));
    const listed = verb !== undefined && object !== undefined ? verbForBanned(t, verb) : undefined;
    return listed ? [`verb \`${verb}\` is a banned synonym; use \`${listed}\``] : [];
  }),
});

/** Base forms a third-person verb may come from: drafts -> draft, diagnoses -> diagnose, simplifies -> simplify. */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  const out = [w];
  if (w.endsWith("ies")) out.push(`${w.slice(0, -3)}y`);
  if (w.endsWith("es")) out.push(w.slice(0, -2));
  if (w.endsWith("s")) out.push(w.slice(0, -1));
  return out;
}

export const NAME_004 = defineRule({
  id: "NAME-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "The verb in a name equals the description's main verb, its first word.",
  rationale: "The name and the description name the same action, so a reader and the model see one deliverable (spec section 5.2).",
  fixtures: {
    pass: [
      { note: "Checks for check", files: { ...BASE, ...skillAt("widget-check-part") } },
      { note: "Diagnoses for diagnose", files: { ...BASE, ...skillAt("widget-diagnose-fault", undefined, "Diagnoses a fault. Use when testing.") } },
      { note: "Front Door has no verb", files: { ...BASE, ...skillAt("widget", "widget", "Routes to the widget skills.") } },
    ],
    fail: [{ note: "description leads with another verb", files: { ...BASE, ...skillAt("widget-check-part", undefined, "Diagnoses a part. Use when testing.") } }],
  },
  checkCollection: eachSkill((s) => {
    const { verb, object } = splitName(nameOf(s));
    const d = fm(s)?.description;
    if (verb === undefined || object === undefined || typeof d !== "string") return [];
    const first = d.trim().split(/\s+/)[0] ?? "";
    return baseForms(first).includes(verb) ? [] : [`description starts with "${first}", but the name's verb is \`${verb}\``];
  }),
});
