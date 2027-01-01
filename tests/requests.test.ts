// Each request in requests.yaml has a route: a description with the words it relies on, and a link from there. No model runs.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { frontmatter, SKILLS_DIR, vendor } from "../scripts/skills";
import { names } from "./texts";

type Request = { say: string; door: string; reach?: string; because?: string };
const requests = Bun.YAML.parse(readFileSync(join(import.meta.dir, "requests.yaml"), "utf8")) as Request[];
const routed = requests.filter((one) => one.door !== "none");
const text = (door: string) => readFileSync(join(SKILLS_DIR, door, "SKILL.md"), "utf8").replaceAll("\r\n", "\n");
const target = ({ door, reach }: Request) => (reach ? `${door}-${reach}` : door);

test("each request names a skill that exists, and its Front Door links it", () => {
  expect(routed.filter((one) => !names.includes(target(one))).map((one) => one.say)).toEqual([]);
  expect(routed.filter((one) => one.reach && !text(one.door).includes(`](references/${target(one)}.md)`)).map((one) => one.say)).toEqual([]);
});

test("each description still holds the words that a request relies on", () => {
  expect(routed.filter((one) => !one.because || !String(frontmatter(text(one.door))?.description).includes(one.because)).map((one) => `${one.door}: ${one.because}`)).toEqual([]);
});

test("each Internal Skill, and each Front Door that does its job itself, has a request", () => {
  const ends = names.filter((name) => name.includes("-") || !names.some((other) => other.startsWith(`${name}-`)));
  expect(ends.filter((name) => !routed.some((one) => target(one) === name))).toEqual([]);
});

test("a name that only one agent has is found, and a plain word is not", () => {
  for (const line of ["Use WebFetch for it.", "Then ExitPlanMode.", "Run /compact.", "Use the Skill tool.", "Open it in Cursor.", "Ask Claude."]) expect(vendor(line)).toBeDefined();
  for (const line of ["Move the database cursor.", "Read the file with a tool.", "See `src/clear/init.ts`.", "Write tools for it."]) expect(vendor(line)).toBeUndefined();
});
