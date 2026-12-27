import { CATALOG_FILE, CATALOG_SKILL, catalogRequires, catalogText } from "../src/lint/catalog";
import { delegatedBy, VALID_METADATA } from "../src/lint/rules/fixture";
import { skillFromFiles } from "../src/lint/skill";

/** A test Plugin whose Skill Domain `notes` has two Front Doors: its main one, `notes`, and the extra one, `memo`. No Skill Domain of the repo has two. */
export const LAYERS = `- id: ask
  layer: 7
  concern: Suggesting a Front Door.
  card: Find a command.
  status: active
- id: top
  layer: 2
  concern: The apex.
  card: Get the whole.
  status: active
- id: notes
  layer: 1
  concern: Notes that are kept.
  card: Keep a note.
  doors:
    - name: memo
      concern: Passing a note to somebody else.
      card: Send a note.
  status: active
- id: ground
  layer: 0
  concern: The foundation.
  card: Get the ground.
  status: active
`;

export const TAXONOMY = `capabilities:
  notes:
    - name: notes-draft-page
      deliverable: a page
      status: active
    - name: notes-check-page
      deliverable: a checked page
      status: active
    - name: memo-draft-letter
      deliverable: a letter
      status: active
    - name: memo-check-letter
      deliverable: a checked letter
      status: active
verbs:
  draft: { meaning: write a part, banned: [write] }
  check: { meaning: measure a part, banned: [review] }
`;

const GLOSSARY = ["ask", "top", "notes", "ground"].map((id) => `**${id}**:\nThe Skill Domain ${id}.\n`).join("\n");

interface SkillOptions {
  description?: string;
  status?: string;
  successor?: string;
  body?: string;
}

/** SKILL.md of a skill that Delegates to the given ones; a name with no hyphen is a Front Door, with a routing row for each. */
export function skillText(name: string, to: string[] = [], o: SkillOptions = {}): string {
  const door = !name.includes("-");
  const verb = name.split("-")[1] === "check" ? "Checks" : "Drafts";
  const metadata = {
    ...VALID_METADATA,
    ...(door ? { deliverable: "routing only" } : {}),
    ...(o.status ? { status: o.status } : {}),
    ...(o.successor ? { successor: o.successor } : {}),
    ...(to.length > 0 ? { requires: to.map((t) => `lucid:${t}`).join(" ") } : {}),
  };
  const description = o.description ?? `${verb} a part. ${delegatedBy(name.split("-")[0]!)}`;
  const rows = to.map((t) => `| a ${t} job | \`lucid:${t}\` |\n`).join("");
  const body = o.body ?? (door ? `| Situation | Delegate to |\n|---|---|\n${rows}` : `1. Do the job.${to.map((t) => ` Delegate to \`lucid:${t}\`.`).join("")}\n`);
  // One key per line, as the skills of the repo have it: a Release edits those lines.
  return ["---", `name: ${name}`, `description: ${description}`, ...(door ? [] : ["user-invocable: false"]), "metadata:", ...Object.entries(metadata).map(([k, v]) => `  ${k}: ${v}`), "---", body].join("\n");
}

export const NOTES = "Archivist that keeps pages. Use when a page needs keeping.";
export const MEMO = "Courier that carries letters. Use when a letter goes to somebody else.";

/** SKILL.md by skill name. */
export const SKILLS: Record<string, string> = {
  ground: skillText("ground", [], { description: "Bedrock of stones. Use when digging." }),
  memo: skillText("memo", ["memo-draft-letter", "memo-check-letter"], { description: MEMO }),
  "memo-check-letter": skillText("memo-check-letter"),
  // An Internal Skill may Delegate to one of its Skill Domain's other door.
  "memo-draft-letter": skillText("memo-draft-letter", ["notes-draft-page"]),
  notes: skillText("notes", ["notes-draft-page", "notes-check-page", "memo"], { description: NOTES }),
  "notes-check-page": skillText("notes-check-page"),
  "notes-draft-page": skillText("notes-draft-page"),
  top: skillText("top", ["memo", "notes"], { description: "Summit of mountains. Use when climbing." }),
};

/** The test Plugin as repo files, with the ask catalog of its Front Doors. A change replaces a skill, or removes it when undefined. */
export function twoDoors(changes: Record<string, string | undefined> = {}, layers = LAYERS, taxonomy = TAXONOMY): Record<string, string> {
  const skills = Object.entries({ ...SKILLS, ...changes }).filter((e): e is [string, string] => e[1] !== undefined);
  const loaded = skills.map(([name, text]) => skillFromFiles(name, { "SKILL.md": text }));
  const suggest = skillText(CATALOG_SKILL, catalogRequires(loaded).split(" ").map((r) => r.replace("lucid:", "")), { description: `Suggests skills. ${delegatedBy("ask")}`, body: `1. Read [the catalog](${CATALOG_FILE}).\n` });
  return {
    "layers.yaml": layers,
    "taxonomy.yaml": taxonomy.replace("verbs:\n", "verbs:\n  suggest: { meaning: name a Front Door }\n"),
    "GLOSSARY.md": GLOSSARY,
    ...Object.fromEntries(skills.map(([name, text]) => [`skills/${name}/SKILL.md`, text])),
    "skills/ask/SKILL.md": skillText("ask", [CATALOG_SKILL], { description: "Concierge of commands. Use when unsure where to start." }),
    [`skills/${CATALOG_SKILL}/SKILL.md`]: suggest,
    [`skills/${CATALOG_SKILL}/${CATALOG_FILE}`]: catalogText(loaded),
  };
}
