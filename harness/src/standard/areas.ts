/** Each rule area of the Skill Standard: its id prefix, its file in standard/ and its title. */
export const AREAS: Record<string, { file: string; title: string }> = {
  FM: { file: "frontmatter.md", title: "Frontmatter" },
  META: { file: "metadata.md", title: "Metadata" },
  LAY: { file: "layout.md", title: "Folder layout" },
  BODY: { file: "body.md", title: "Body" },
  SIZE: { file: "size.md", title: "Size" },
  NAME: { file: "naming.md", title: "Naming" },
  REG: { file: "layers.md", title: "Layer Registry" },
  TAX: { file: "taxonomy.md", title: "Taxonomy" },
  FD: { file: "front-doors.md", title: "Front Doors" },
  INT: { file: "internal-skills.md", title: "Internal Skills" },
  DL: { file: "layering.md", title: "Domain Layering" },
  GLOS: { file: "glossary.md", title: "Glossary" },
  LANG: { file: "language.md", title: "Language and style" },
  SHARE: { file: "shared-files.md", title: "Shared Files" },
  REQ: { file: "requires.md", title: "Cross-skill references" },
  RUN: { file: "running.md", title: "Running scripts" },
  STD: { file: "standard.md", title: "The Standard itself" },
  PRIV: { file: "privacy.md", title: "Privacy" },
  EVAL: { file: "evals.md", title: "Evals" },
  COLL: { file: "collisions.md", title: "Collisions" },
  REL: { file: "releases.md", title: "Releases" },
  PORT: { file: "portable.md", title: "Portable Export" },
};

export const STANDARD_DIR = "standard/";
export const README = `${STANDARD_DIR}README.md`;

/** The repo path of an area's file. */
export function areaPath(area: string): string {
  const a = AREAS[area];
  if (!a) throw new Error(`Rule area ${area} has no file in standard/; add it to AREAS in harness/src/standard/areas.ts`);
  return `${STANDARD_DIR}${a.file}`;
}

/** The anchor of a rule id in its area file, e.g. standard/frontmatter.md#fm-001. */
export const ruleLink = (id: string, area = id.split("-")[0]!) => `${areaPath(area)}#${id.toLowerCase()}`;
