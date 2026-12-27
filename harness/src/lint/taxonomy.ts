/**
 * The Layer Registry (layers.yaml: every Skill Domain with its Layer, concern, extra Front Doors, status and export flag) and the
 * Taxonomy (taxonomy.yaml: each Skill Domain's capabilities and the closed verb list), read as one model (spec section 5.3).
 */

export const DOMAIN_STATUSES = ["planned", "active", "retired"] as const;
export const CAPABILITY_STATUSES = ["planned", "active", "retired"] as const;

export interface Capability {
  name: string;
  deliverable: string;
  status: (typeof CAPABILITY_STATUSES)[number];
  successor?: string;
  "prior-art"?: string;
}

/** An extra Front Door of a Skill Domain. It has no Layer of its own: it is on that of its Skill Domain. */
export interface Door {
  name: string;
  /** One sentence: what the user starts it for. */
  concern: string;
  card?: string;
}

export interface Domain {
  id: string;
  /** The Skill Domain's Layer: 0 is the foundation, a higher Layer is more abstract (ADR 0008). */
  layer: number;
  /** One sentence: what the Skill Domain is about. */
  concern: string;
  /** What the main Front Door gives a user, in words for them. The skill map shows it; no description repeats it. */
  card?: string;
  /** The Front Doors besides the main one, which is named with the id. */
  doors: Door[];
  status: (typeof DOMAIN_STATUSES)[number];
  /** False for a repo-bound Skill Domain, which gets no Portable Export. */
  export: boolean;
  capabilities: Capability[];
}

export interface Verb {
  meaning: string;
  /** Synonyms banned in skill names only; prose may use them. */
  banned: string[];
}

export interface Taxonomy {
  domains: Domain[];
  verbs: Map<string, Verb>;
}

export const TAXONOMY_PATH = "taxonomy.yaml";
export const LAYERS_PATH = "layers.yaml";
export const DOMAIN_ID = /^[a-z]{1,12}$/;
const WORD = /^[a-z]+$/;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/**
 * Splits a skill or capability name into its first word, verb and object; a Front Door has no verb.
 * The first word is the Skill Domain only when no extra Front Door has that name: `domainOfName` tells.
 */
export function splitName(name: string): { domain: string; verb?: string; object?: string } {
  const [domain = "", verb, ...object] = name.split("-");
  return { domain, verb, object: object.length > 0 ? object.join("-") : undefined };
}

/** The Skill Domain a skill or capability belongs to: the one with the name's first word as its id or as an extra Front Door. That word itself when the Layer Registry lists neither. */
export function domainOfName(name: string, registry: { domains: Pick<Domain, "id" | "doors">[] } | undefined): string {
  const word = splitName(name).domain;
  const domains = registry?.domains ?? [];
  return (domains.find((d) => d.id === word) ?? domains.find((d) => d.doors.some((x) => x.name === word)))?.id ?? word;
}

/** The name of every Front Door in the Layer Registry: each Skill Domain's id, then its extra doors. */
export const doorNames = (registry: { domains: Pick<Domain, "id" | "doors">[] } | undefined): string[] => (registry?.domains ?? []).flatMap((d) => [d.id, ...d.doors.map((x) => x.name)]);

/** The verb whose banned list holds this word, if any. */
export function verbForBanned(t: Taxonomy, word: string): string | undefined {
  for (const [verb, v] of t.verbs) if (v.banned.includes(word)) return verb;
  return undefined;
}

const parseYaml = (text: string): { raw?: unknown; error?: string } => {
  try {
    return { raw: Bun.YAML.parse(text) };
  } catch (err) {
    return { error: `does not parse: ${(err as Error).message}` };
  }
};

type Entry = Omit<Domain, "capabilities">;

const DOOR_KEYS = ["name", "concern", "card"];

/** The most characters of a `card`, so that a card on the skill map shows all of it. */
export const CARD_MAX = 40;

/** The `card` of a Front Door that users can start. A planned or retired Skill Domain needs none. */
function parseCard(raw: unknown, at: string, isNeeded: boolean, errors: string[]): { card?: string } {
  if (raw === undefined && !isNeeded) return {};
  if (!isStr(raw)) errors.push(`${at} needs a \`card\`: what it gives a user, in one short line`);
  else if (/\n/.test(raw) || raw.length > CARD_MAX) errors.push(`${at}: \`card\` is one line of at most ${CARD_MAX} characters`);
  return isStr(raw) ? { card: raw } : {};
}

/** The `doors` of one Skill Domain: a list of extra Front Doors, each with `name`, `concern` and `card`. */
function parseDoors(raw: unknown, at: string, isActive: boolean, errors: string[]): Door[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    errors.push(`${at}: \`doors\` must be a list of extra Front Doors`);
    return [];
  }
  return raw.flatMap((x: unknown) => {
    if (!isObj(x) || !isStr(x.name)) {
      errors.push(`${at}: every door needs a \`name\``);
      return [];
    }
    const door = `${at}: door \`${x.name}\``;
    for (const key of Object.keys(x)) if (!DOOR_KEYS.includes(key)) errors.push(`${door}: unknown key \`${key}\``);
    if (!DOMAIN_ID.test(x.name)) errors.push(`${door}: a name is one lowercase word of at most 12 letters`);
    if (!isStr(x.concern) || /\n/.test(x.concern)) errors.push(`${door} needs a one-sentence \`concern\``);
    return [{ name: x.name, concern: isStr(x.concern) ? x.concern : "", ...parseCard(x.card, door, isActive, errors) }];
  });
}

/** Parses and validates layers.yaml: a list of Skill Domains, each with `id`, `layer`, `concern`, `card`, `doors`, `status` and `export`. */
export function parseLayers(text: string): { entries?: Entry[]; errors: string[] } {
  const { raw, error } = parseYaml(text);
  if (error) return { errors: [error] };
  if (!Array.isArray(raw) || raw.length === 0) return { errors: ["must be a non-empty list of Skill Domains"] };
  const errors: string[] = [];
  const entries: Entry[] = [];
  for (const [i, d] of raw.entries()) {
    if (!isObj(d) || !isStr(d.id)) {
      errors.push(`entry #${i + 1} needs an \`id\``);
      continue;
    }
    const at = `Skill Domain \`${d.id}\``;
    for (const key of Object.keys(d)) if (!["id", "layer", "concern", "card", "doors", "status", "export"].includes(key)) errors.push(`${at}: unknown key \`${key}\``);
    if (!DOMAIN_ID.test(d.id)) errors.push(`${at}: an id is one lowercase word of at most 12 letters`);
    if (!Number.isInteger(d.layer) || (d.layer as number) < 0) errors.push(`${at}: \`layer\` must be an integer, 0 or higher`);
    if (!isStr(d.concern) || /\n/.test(d.concern)) errors.push(`${at} needs a one-sentence \`concern\``);
    if (!DOMAIN_STATUSES.includes(d.status as never)) errors.push(`${at}: \`status\` must be one of ${DOMAIN_STATUSES.join(", ")}`);
    if (d.export !== undefined && typeof d.export !== "boolean") errors.push(`${at}: \`export\` must be true or false`);
    entries.push({
      id: d.id,
      layer: Number.isInteger(d.layer) ? (d.layer as number) : 0,
      concern: isStr(d.concern) ? d.concern : "",
      ...parseCard(d.card, at, d.status === "active", errors),
      doors: parseDoors(d.doors, at, d.status === "active", errors),
      status: d.status as Domain["status"],
      export: d.export !== false,
    });
  }
  const ids = new Set(entries.map((e) => e.id));
  const seen = new Set<string>();
  for (const { name } of entries.flatMap((e) => e.doors)) {
    if (ids.has(name)) errors.push(`door \`${name}\` is the id of a Skill Domain`);
    if (seen.has(name)) errors.push(`door \`${name}\` is listed twice`);
    seen.add(name);
  }
  return { entries, errors };
}

/**
 * Parses and validates taxonomy.yaml against the Skill Domains of the Layer Registry: `capabilities` maps each
 * Skill Domain id to its capabilities, and `verbs` is the closed verb list.
 */
export function parseCapabilities(text: string, domains: Pick<Domain, "id" | "doors">[]): { capabilities?: Map<string, Capability[]>; verbs?: Map<string, Verb>; errors: string[] } {
  const { raw, error } = parseYaml(text);
  if (error) return { errors: [error] };
  if (!isObj(raw)) return { errors: ["is not a mapping"] };
  const errors: string[] = [];
  for (const key of Object.keys(raw)) if (key !== "capabilities" && key !== "verbs") errors.push(`unknown top-level key \`${key}\``);

  const verbs = new Map<string, Verb>();
  if (!isObj(raw.verbs)) errors.push("`verbs` must be a mapping of verb to { meaning, banned }");
  else {
    for (const [verb, v] of Object.entries(raw.verbs)) {
      if (!WORD.test(verb)) errors.push(`verb \`${verb}\` must be one lowercase word`);
      if (!isObj(v) || !isStr(v.meaning)) {
        errors.push(`verb \`${verb}\` needs a one-line \`meaning\``);
        continue;
      }
      for (const key of Object.keys(v)) if (key !== "meaning" && key !== "banned") errors.push(`verb \`${verb}\`: unknown key \`${key}\``);
      const banned = v.banned ?? [];
      if (!Array.isArray(banned) || !banned.every((b) => typeof b === "string" && WORD.test(b)))
        errors.push(`verb \`${verb}\`: \`banned\` must be a list of lowercase words`);
      verbs.set(verb, { meaning: v.meaning, banned: Array.isArray(banned) ? banned.filter((b): b is string => typeof b === "string") : [] });
    }
    const owner = new Map<string, string>();
    for (const [verb, v] of verbs) {
      for (const b of v.banned) {
        if (verbs.has(b)) errors.push(`verb \`${verb}\`: banned synonym \`${b}\` is itself a verb on the list`);
        const prev = owner.get(b);
        if (prev) errors.push(`banned synonym \`${b}\` is listed under both \`${prev}\` and \`${verb}\``);
        owner.set(b, verb);
      }
    }
  }

  const registry = { domains };
  const listed = new Set(doorNames(registry));
  const capabilities = new Map<string, Capability[]>();
  if (!isObj(raw.capabilities)) errors.push("`capabilities` must be a mapping of Skill Domain id to a list of capabilities");
  else {
    const names = new Set<string>();
    for (const [id, list] of Object.entries(raw.capabilities)) {
      const at = `Skill Domain \`${id}\``;
      if (!domains.some((d) => d.id === id)) errors.push(`${at} is not in ${LAYERS_PATH}`);
      if (list !== null && !Array.isArray(list)) {
        errors.push(`${at}: capabilities must be a list`);
        continue;
      }
      const out: Capability[] = [];
      for (const c of (list ?? []) as unknown[]) {
        if (!isObj(c) || !isStr(c.name)) {
          errors.push(`${at}: every capability needs a \`name\``);
          continue;
        }
        const cat = `capability \`${c.name}\``;
        for (const key of Object.keys(c))
          if (!["name", "deliverable", "status", "successor", "prior-art"].includes(key)) errors.push(`${cat}: unknown key \`${key}\``);
        const parts = splitName(c.name);
        if (!NAME.test(c.name) || parts.object === undefined) errors.push(`${cat}: a name is <door>-<verb>-<object>`);
        else {
          // A retired capability keeps its name when the door it had is removed.
          const former = c.status === "retired" && !listed.has(parts.domain);
          if (domainOfName(c.name, registry) !== id && !former) errors.push(`${cat}: the prefix must be its Skill Domain \`${id}\`, or a door that \`${id}\` lists in ${LAYERS_PATH}`);
          if (verbs.size > 0 && !verbs.has(parts.verb!)) errors.push(`${cat}: verb \`${parts.verb}\` is not on the closed verb list`);
        }
        if (names.has(c.name)) errors.push(`${cat} is listed twice`);
        names.add(c.name);
        if (!isStr(c.deliverable) || /\n/.test(c.deliverable)) errors.push(`${cat} needs a one-line \`deliverable\``);
        if (!CAPABILITY_STATUSES.includes(c.status as never)) errors.push(`${cat}: \`status\` must be one of ${CAPABILITY_STATUSES.join(", ")}`);
        if (c.status === "retired" && !isStr(c.successor)) errors.push(`${cat} is retired and needs a \`successor\` (a name, or none)`);
        if (c.status !== "retired" && c.successor !== undefined) errors.push(`${cat}: only a retired capability has a \`successor\``);
        if (c["prior-art"] !== undefined && !(isStr(c["prior-art"]) && /^https:\/\/\S+$/.test(c["prior-art"])))
          errors.push(`${cat}: \`prior-art\` must be a public https URL`);
        out.push(c as unknown as Capability);
      }
      capabilities.set(id, out);
    }
  }
  return { capabilities, verbs, errors };
}

/**
 * Reads the Layer Registry and the Taxonomy as one model. Returns the model whenever both shapes can be read,
 * so rules that depend on it still run, plus one message per problem in each file.
 */
export function parseRegistry(layersText: string | undefined, taxonomyText: string | undefined): { taxonomy?: Taxonomy; layerErrors: string[]; taxonomyErrors: string[] } {
  if (layersText === undefined) return { layerErrors: ["is missing"], taxonomyErrors: taxonomyText === undefined ? ["is missing"] : [] };
  const layers = parseLayers(layersText);
  if (taxonomyText === undefined) return { layerErrors: layers.errors, taxonomyErrors: ["is missing"] };
  const caps = parseCapabilities(taxonomyText, layers.entries ?? []);
  // A door named with a verb would read as part of a skill name.
  for (const { name } of (layers.entries ?? []).flatMap((e) => e.doors)) if (caps.verbs?.has(name)) layers.errors.push(`door \`${name}\` is a verb of ${TAXONOMY_PATH}`);
  if (!layers.entries || !caps.capabilities || !caps.verbs) return { layerErrors: layers.errors, taxonomyErrors: caps.errors };
  const domains = layers.entries.map((e) => ({ ...e, capabilities: caps.capabilities!.get(e.id) ?? [] }));
  return { taxonomy: { domains, verbs: caps.verbs }, layerErrors: layers.errors, taxonomyErrors: caps.errors };
}
