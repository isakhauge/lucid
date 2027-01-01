import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, SKILLS_DIR } from "../scripts/skills";

/** A CRLF checkout, as on Windows, counts as LF. A link to a skill reads as its name in backticks, so that a test needs no paths. */
const read = (path: string) =>
  readFileSync(path, "utf8").replaceAll("\r\n", "\n").replace(/\[([a-z]+(?:-[a-z]+)*)\]\((?:[^)\s]*\/)?(?:\1|\1\/SKILL)\.md\)/g, "`$1`");

/** Every skill by name: the Front Doors, and the Internal Skills in their references. */
export const names = readdirSync(SKILLS_DIR).flatMap((door) => [door, ...(existsSync(join(SKILLS_DIR, door, "references")) ? readdirSync(join(SKILLS_DIR, door, "references")) : [])
  .filter((file) => file.startsWith(`${door}-`) && file.endsWith(".md")).map((file) => file.slice(0, -3))]).sort();

/** The text of a skill, or of a file in the folder that holds it. */
export const skill = (name: string, file?: string) => {
  const door = name.split("-")[0]!;
  return read(join(SKILLS_DIR, door, file ?? (name === door ? "SKILL.md" : `references/${name}.md`)));
};
/** A reference, from its source in shared/ when it has one. */
export const shared = (name: string) => {
  const source = join(REPO_ROOT, "shared", "references", name);
  return read(existsSync(source) ? source : join(SKILLS_DIR, readdirSync(SKILLS_DIR).find((door) => existsSync(join(SKILLS_DIR, door, "references", name)))!, "references", name));
};
