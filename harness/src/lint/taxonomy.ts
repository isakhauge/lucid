/**
 * The Layer Registry (layers.yaml: every Skill Domain with its Layer, concern, status and export flag) and the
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

export interface Domain {
  id: string;
  /** The Skill Domain's Layer: 0 is the foundation, a higher Layer is more abstract (ADR 0008). */
  layer: number;
  /** One sentence: what the Skill Domain is about. */
  concern: string;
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

/** Splits a skill or capability name into Skill Domain, verb and object; a bare Skill Domain id (a Front Door) has no verb. */
export function splitName(name: string): { domain: string; verb?: string; object?: string } {
  const [domain = "", verb, ...object] = name.split("-");
  return { domain, verb, object: object.length > 0 ? object.join("-") : undefined };
}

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

/** Parses and validates layers.yaml: a list of Skill Domains, each with `id`, `layer`, `concern`, `status` and `export`. */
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
    for (const key of Object.keys(d)) if (!["id", "layer", "concern", "status", "export"].includes(key)) errors.push(`${at}: unknown key \`${key}\``);
    if (!DOMAIN_ID.test(d.id)) errors.push(`${at}: an id is one lowercase word of at most 12 letters`);
    if (!Number.isInteger(d.layer) || (d.layer as number) < 0) errors.push(`${at}: \`layer\` must be an integer, 0 or higher`);
    if (!isStr(d.concern) || /\n/.test(d.concern)) errors.push(`${at} needs a one-sentence \`concern\``);
    if (!DOMAIN_STATUSES.includes(d.status as never)) errors.push(`${at}: \`status\` must be one of ${DOMAIN_STATUSES.join(", ")}`);
    if (d.export !== undefined && typeof d.export !== "boolean") errors.push(`${at}: \`export\` must be true or false`);
    entries.push({
      id: d.id,
      layer: Number.isInteger(d.layer) ? (d.layer as number) : 0,
      concern: isStr(d.concern) ? d.concern : "",
      status: d.status as Domain["status"],
      export: d.export !== false,
    });
  }
  return { entries, errors };
}

/**
 * Parses and validates taxonomy.yaml against the Skill Domains of the Layer Registry: `capabilities` maps each
 * Skill Domain id to its capabilities, and `verbs` is the closed verb list.
 */
export function parseCapabilities(text: string, domainIds: string[]): { capabilities?: Map<string, Capability[]>; verbs?: Map<string, Verb>; errors: string[] } {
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

  const capabilities = new Map<string, Capability[]>();
  if (!isObj(raw.capabilities)) errors.push("`capabilities` must be a mapping of Skill Domain id to a list of capabilities");
  else {
    const names = new Set<string>();
    for (const [id, list] of Object.entries(raw.capabilities)) {
      const at = `Skill Domain \`${id}\``;
      if (!domainIds.includes(id)) errors.push(`${at} is not in ${LAYERS_PATH}`);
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
        if (!NAME.test(c.name) || parts.object === undefined) errors.push(`${cat}: a name is <sd>-<verb>-<object>`);
        else {
          if (parts.domain !== id) errors.push(`${cat}: the prefix must be its Skill Domain \`${id}\``);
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
  const caps = parseCapabilities(taxonomyText, (layers.entries ?? []).map((e) => e.id));
  if (!layers.entries || !caps.capabilities || !caps.verbs) return { layerErrors: layers.errors, taxonomyErrors: caps.errors };
  const domains = layers.entries.map((e) => ({ ...e, capabilities: caps.capabilities!.get(e.id) ?? [] }));
  return { taxonomy: { domains, verbs: caps.verbs }, layerErrors: layers.errors, taxonomyErrors: caps.errors };
}
