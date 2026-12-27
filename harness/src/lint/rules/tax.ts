import { GLOSSARY_PATH } from "../corpus";
import { isTerm } from "../glossary";
import { defineRule, type CorpusViolation } from "../registry";
import type { Skill } from "../skill";
import { domainOfName, LAYERS_PATH, splitName, TAXONOMY_PATH, verbForBanned, type Taxonomy } from "../taxonomy";
import { skillMd, VALID, VALID_METADATA } from "./fixture";
import { fm, isFrontDoor } from "./util";

/** A fixture Layer Registry: one active Skill Domain, one retired one. */
const LAYERS = `- id: widget
  layer: 0
  concern: Parts that each do one job.
  card: Get a part that works.
  status: active
- id: gadget
  layer: 1
  concern: Old parts.
  status: retired
`;
/** The fixture Layer Registry with an extra Front Door of `widget`. */
const withDoor = (name: string) => LAYERS.replace("job.\n", `job.\n  doors:\n    - name: ${name}\n      concern: Tools for parts.\n      card: Get a tool.\n`);
/** A fixture Taxonomy: one planned capability, two verbs. */
const TAXONOMY = `capabilities:
  widget:
    - name: widget-check-part
      deliverable: a check report
      status: planned
verbs:
  check: { meaning: measure a part, banned: [lint, test] }
  diagnose: { meaning: find a root cause, banned: [debug] }
`;
const GLOSSARY = "**widget**:\nThe Skill Domain of parts.\n\n**gadget**:\nThe old Skill Domain.\n";
const BASE = { [LAYERS_PATH]: LAYERS, [TAXONOMY_PATH]: TAXONOMY, [GLOSSARY_PATH]: GLOSSARY };

/** A fixture skill at skills/<name>/, with a description. */
function skillAt(name: string, description = "Checks a part. Use when testing a rule.") {
  const frontmatter = { ...VALID, name, description, metadata: VALID_METADATA };
  return { [`skills/${name}/SKILL.md`]: skillMd(frontmatter) };
}

/** Runs a per-skill check over every skill, once the Taxonomy can be read. */
function eachSkill(check: (skill: Skill, t: Taxonomy) => string[]) {
  return (c: { skills: Skill[]; taxonomy?: Taxonomy }): CorpusViolation[] => {
    const t = c.taxonomy;
    if (!t) return [];
    return c.skills.flatMap((s) => check(s, t).map((message) => ({ skill: s.name, file: "SKILL.md", message })));
  };
}

const nameOf = (s: Skill) => (typeof fm(s)?.name === "string" ? (fm(s)!.name as string) : s.name);

export const REG_001 = defineRule({
  id: "REG-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "`layers.yaml` validates: a list of Skill Domains, each with an `id` (one lowercase word of at most 12 letters), a `layer` (an integer, 0 or higher), a one-sentence `concern`, a `card`, a `status`, an optional `export` and an optional `doors`; every id is a Glossary term. `doors` lists the extra Front Doors, each with a `name`, a one-sentence `concern` and a `card`. A `card` is one line of at most 40 characters that tells a user what the Front Door gives them; an active Skill Domain and its doors need one. A door's name is one lowercase word of at most 12 letters, and it is no id, no other door and no verb of `taxonomy.yaml`.",
  rationale:
    "The Layer Registry is the single source of Skill Domains and their Layers; the naming and Domain Layering rules read it, so it must be well formed (spec section 5.3, ADR 0008). The skill map shows the `card` of each Front Door, because a description is written for Claude.",
  fixtures: {
    pass: [
      { note: "a valid Layer Registry", files: BASE },
      { note: "an extra Front Door", files: { ...BASE, [LAYERS_PATH]: withDoor("tool") } },
      { note: "a door named with a banned synonym", files: { ...BASE, [LAYERS_PATH]: withDoor("test") } },
    ],
    fail: [
      { note: "missing", files: { [TAXONOMY_PATH]: TAXONOMY, [GLOSSARY_PATH]: GLOSSARY } },
      { note: "does not parse", files: { ...BASE, [LAYERS_PATH]: "- id: [\n" } },
      { note: "negative layer", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("layer: 0", "layer: -1") } },
      { note: "no concern", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("  concern: Parts that each do one job.\n", "") } },
      { note: "an active Skill Domain without a card", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("  card: Get a part that works.\n", "") } },
      { note: "a card that is too long for the map", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("Get a part that works.", "Get a part that works, with every detail of how it does so.") } },
      { note: "a door without a card", files: { ...BASE, [LAYERS_PATH]: withDoor("tool").replace("      card: Get a tool.\n", "") } },
      { note: "id of two words", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("id: gadget", "id: gadget-box") } },
      { note: "Skill Domain id not a Glossary term", files: { ...BASE, [GLOSSARY_PATH]: "**widget**:\nThe Skill Domain of parts.\n" } },
      { note: "a door of two words", files: { ...BASE, [LAYERS_PATH]: withDoor("tool-box") } },
      { note: "a door without a concern", files: { ...BASE, [LAYERS_PATH]: withDoor("tool").replace("      concern: Tools for parts.\n", "") } },
      { note: "a door with the id of a Skill Domain", files: { ...BASE, [LAYERS_PATH]: withDoor("gadget") } },
      { note: "a door named with a verb", files: { ...BASE, [LAYERS_PATH]: withDoor("check") } },
    ],
  },
  checkCorpus(c) {
    const out = c.layerErrors.map((e) => `\`${LAYERS_PATH}\` ${e}`);
    for (const d of c.taxonomy?.domains ?? []) if (!isTerm(c.glossary, d.id)) out.push(`Skill Domain \`${d.id}\` is not a Glossary term`);
    return out.map((message) => ({ skill: "", file: LAYERS_PATH, message }));
  },
});

export const REG_002 = defineRule({
  id: "REG-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "No two entries in `layers.yaml` share an `id`.",
  rationale: "Each Skill Domain has exactly one Layer and one concern; a second entry would give it two (spec section 5.3).",
  fixtures: {
    pass: [{ note: "unique ids", files: BASE }],
    fail: [{ note: "an id listed twice", files: { ...BASE, [LAYERS_PATH]: LAYERS.replace("id: gadget", "id: widget") } }],
  },
  checkCorpus(c) {
    const ids = (c.taxonomy?.domains ?? []).map((d) => d.id);
    const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    return twice.map((id) => ({ skill: "", file: LAYERS_PATH, message: `Skill Domain \`${id}\` is listed more than once` }));
  },
});

export const REG_003 = defineRule({
  id: "REG-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "The first word of a name is a Skill Domain in `layers.yaml`, or a door that one lists, and that Skill Domain is not retired.",
  rationale: "Every skill belongs to exactly one Skill Domain, which the first word of its name leads to, and the Layer Registry lists them all (spec section 5.1).",
  fixtures: {
    pass: [
      { note: "a known Skill Domain", files: { ...BASE, ...skillAt("widget-check-part") } },
      { note: "a listed door", files: { ...BASE, [LAYERS_PATH]: withDoor("tool"), ...skillAt("tool-check-part") } },
    ],
    fail: [
      { note: "an unknown Skill Domain", files: { ...BASE, ...skillAt("sprocket-check-part") } },
      { note: "a retired Skill Domain", files: { ...BASE, ...skillAt("gadget-check-part") } },
    ],
  },
  checkCorpus: eachSkill((s, t) => {
    if (!s.frontmatter) return []; // FM-001 reports it
    const domain = domainOfName(nameOf(s), t);
    const d = t.domains.find((x) => x.id === domain);
    if (!d) return [`\`${domain}\` is no Skill Domain in ${LAYERS_PATH}, and no door that one lists`];
    return d.status === "retired" ? [`Skill Domain \`${domain}\` is retired`] : [];
  }),
});

export const TAX_001 = defineRule({
  id: "TAX-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "`taxonomy.yaml` validates: `capabilities` maps Skill Domains of `layers.yaml` to capabilities named `<door>-<verb>-<object>`, where `<door>` is that Skill Domain's id or a door it lists, each with a one-line deliverable and a status; `verbs` is a closed verb list with a meaning and banned synonyms.",
  rationale: "The Taxonomy is the single source of capabilities and verbs; every naming rule reads it, so it must be well formed (spec section 5.3).",
  fixtures: {
    pass: [
      { note: "a valid Taxonomy", files: BASE },
      { note: "a capability of an extra Front Door", files: { ...BASE, [LAYERS_PATH]: withDoor("tool"), [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "tool-check-part") } },
      { note: "a retired capability of a door that is gone", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "tool-check-part").replace("status: planned", "status: retired\n      successor: none") } },
    ],
    fail: [
      { note: "missing", files: { [LAYERS_PATH]: LAYERS, [GLOSSARY_PATH]: GLOSSARY } },
      { note: "does not parse", files: { ...BASE, [TAXONOMY_PATH]: "capabilities: [\n" } },
      { note: "capability verb not on the list", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "widget-paint-part") } },
      { note: "capability prefix is another Skill Domain", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("widget-check-part", "gadget-check-part") } },
      { note: "capabilities of a Skill Domain not in layers.yaml", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("  widget:", "  sprocket:").replace("widget-check-part", "sprocket-check-part") } },
      { note: "banned synonym is also a verb", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("[debug]", "[debug, check]") } },
      { note: "retired capability without successor", files: { ...BASE, [TAXONOMY_PATH]: TAXONOMY.replace("status: planned", "status: retired") } },
    ],
  },
  checkCorpus(c) {
    return c.taxonomyErrors.map((e) => ({ skill: "", file: TAXONOMY_PATH, message: `\`${TAXONOMY_PATH}\` ${e}` }));
  },
});

export const NAME_001 = defineRule({
  id: "NAME-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A Front Door's name is one word, its Skill Domain's id or a door it lists; every other name is `<door>-<verb>-<object>`.",
  rationale:
    "One grammar makes a skill's Front Door readable from its name alone, and the Layer Registry leads from there to its Skill Domain and Layer, which is what makes Domain Layering checkable; it also keeps the flat skills/ folder sorted by Front Door (spec section 5.2).",
  fixtures: {
    pass: [
      { note: "sd-verb-object", files: { ...BASE, ...skillAt("widget-check-part") } },
      { note: "object of two words", files: { ...BASE, ...skillAt("widget-check-spare-part") } },
      { note: "Front Door", files: { ...BASE, ...skillAt("widget", "Routes to the widget skills.") } },
    ],
    fail: [{ note: "no object", files: { ...BASE, ...skillAt("widget-check") } }],
  },
  checkCorpus: eachSkill((s) => {
    const name = nameOf(s);
    const { verb, object } = splitName(name);
    return verb !== undefined && object === undefined ? [`name "${name}" must be <door>-<verb>-<object>, or one word for a Front Door`] : [];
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
    fail: [{ note: "unlisted verb", files: { ...BASE, ...skillAt("widget-paint-part", "Paints a part. Use when testing a rule.") } }],
  },
  checkCorpus: eachSkill((s, t) => {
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
    fail: [{ note: "banned synonym as the verb", files: { ...BASE, ...skillAt("widget-lint-part", "Lints a part. Use when testing a rule.") } }],
  },
  checkCorpus: eachSkill((s, t) => {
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
  statement: "The verb in a name equals the description's main verb, its first word, after a leading `Deprecated: …` sentence.",
  rationale: "The name and the description name the same action, so a reader and the model see one deliverable (spec section 5.2).",
  fixtures: {
    pass: [
      { note: "Checks for check", files: { ...BASE, ...skillAt("widget-check-part") } },
      { note: "Diagnoses for diagnose", files: { ...BASE, ...skillAt("widget-diagnose-fault", "Diagnoses a fault. Use when testing.") } },
      { note: "Front Door has no verb", files: { ...BASE, ...skillAt("widget", "Routes to the widget skills.") } },
      { note: "a deprecated skill's redirect comes first", files: { ...BASE, ...skillAt("widget-check-part", "Deprecated: use lucid:widget-test-part. Checks a part. Use when testing.") } },
    ],
    fail: [{ note: "description leads with another verb", files: { ...BASE, ...skillAt("widget-check-part", "Diagnoses a part. Use when testing.") } }],
  },
  checkCorpus: eachSkill((s) => {
    const { verb, object } = splitName(nameOf(s));
    const d = fm(s)?.description;
    if (verb === undefined || object === undefined || typeof d !== "string") return [];
    const first = d.trim().replace(/^Deprecated:[^.]*\.\s*/, "").split(/\s+/)[0] ?? "";
    return baseForms(first).includes(verb) ? [] : [`description starts with "${first}", but the name's verb is \`${verb}\``];
  }),
});

/** FM-011 lives with the naming rules, because it reads the closed verb list. */
export const FM_011 = defineRule({
  id: "FM-011",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "A Front Door's description does not open with a `taxonomy.yaml` verb.",
  rationale: "A Front Door that opens with a verb has no hook (ADR 0016).",
  fixtures: {
    pass: [
      { note: "opens with a hook", files: { ...BASE, ...skillAt("widget", "Workshop of checked parts. Use when testing a rule.") } },
      { note: "Internal Skills are exempt", files: { ...BASE, ...skillAt("widget-check-part") } },
    ],
    fail: [{ note: "opens with a listed verb", files: { ...BASE, ...skillAt("widget", "Checks parts. Use when testing a rule.") } }],
  },
  checkCorpus: eachSkill((s, t) => {
    const d = fm(s)?.description;
    if (!isFrontDoor(s) || typeof d !== "string") return [];
    const first = d.trim().split(/\s+/)[0] ?? "";
    const verb = baseForms(first).find((w) => t.verbs.has(w));
    return verb ? [`description opens with the verb \`${verb}\`; open with the Skill Domain's Identity Hook`] : [];
  }),
});
