/** Helpers that build fixture SKILL.md files. YAML flow style accepts JSON values, so values are JSON-encoded. */

export type Frontmatter = Record<string, unknown>;

export const VALID_METADATA = {
  "task-type": "judgment",
  deliverable: "A fixture.",
  version: "0.1.0",
  status: "active",
};

/** The sentence that ends an Internal Skill's description (FM-009), for a Skill Domain. */
export const delegatedBy = (sd: string) => `Only loaded when Delegated by lucid:${sd}; not for direct use.`;

/** A valid Internal Skill frontmatter for a skill folder named fixture-skill, in the Skill Domain `fixture`. */
export const VALID: Frontmatter = {
  name: "fixture-skill",
  description: `Drafts a fixture. ${delegatedBy("fixture")}`,
  "user-invocable": false,
  metadata: VALID_METADATA,
};

/** A valid Front Door frontmatter for a Skill Domain id. */
export const frontDoor = (sd: string, description = `Routes ${sd} work. Use when testing a rule, or when writing an example.`): Frontmatter => ({
  name: sd,
  description,
  metadata: { ...VALID_METADATA, deliverable: "routing only" },
});

export const VALID_BODY = "1. Write the fixture. Done when the file exists.\n";

export function skillMd(frontmatter: Frontmatter, body: string = VALID_BODY): string {
  const lines = Object.entries(frontmatter).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

/** VALID with keys replaced; a key set to undefined is removed. */
export function withFm(changes: Frontmatter): Frontmatter {
  const out: Frontmatter = { ...VALID, ...changes };
  for (const [k, v] of Object.entries(changes)) if (v === undefined) delete out[k];
  return out;
}

/** VALID with metadata keys replaced; a key set to undefined is removed. */
export function withMeta(changes: Record<string, unknown>): Frontmatter {
  const meta: Record<string, unknown> = { ...VALID_METADATA, ...changes };
  for (const [k, v] of Object.entries(changes)) if (v === undefined) delete meta[k];
  return { ...VALID, metadata: meta };
}

/** Files for a fixture skill. */
export function files(frontmatter: Frontmatter = VALID, body?: string, extra: Record<string, string> = {}): Record<string, string> {
  return { "SKILL.md": skillMd(frontmatter, body), ...extra };
}
