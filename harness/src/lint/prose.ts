import type { Skill } from "./skill";

/** One piece of a skill's prose: its description, its SKILL.md body or another markdown file. */
export interface ProseText {
  /** Path inside the skill. */
  file: string;
  /** "description" for the frontmatter description; otherwise undefined. */
  part?: "description";
  /** The text, with code blanked out and line breaks kept. */
  text: string;
  /** Lines before `text` starts in the file, so `line` numbers match the file. */
  lineOffset: number;
}

const FENCED = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm;
const INLINE_CODE = /`[^`\n]*`/g;
const LINK_TARGET = /\]\([^)\n]*\)/g;
const URL = /\bhttps?:\/\/\S+/g;

/** Replaces code, link targets and URLs with spaces, keeping every line break so line numbers hold. */
export function blankCode(md: string): string {
  const blank = (s: string) => s.replace(/[^\n]/g, " ");
  return md.replace(FENCED, blank).replace(INLINE_CODE, blank).replace(LINK_TARGET, (m) => `]${blank(m.slice(1))}`).replace(URL, blank);
}

/** The prose a language rule reads: the description, the body and every other `.md` file, with code blanked. */
export function proseTexts(skill: Skill): ProseText[] {
  const out: ProseText[] = [];
  const d = skill.frontmatter?.description;
  if (typeof d === "string") out.push({ file: "SKILL.md", part: "description", text: d, lineOffset: 0 });
  if (skill.skillMd !== undefined) {
    const offset = skill.skillMd.slice(0, skill.skillMd.length - skill.body.length).split("\n").length - 1;
    out.push({ file: "SKILL.md", text: blankCode(skill.body), lineOffset: offset });
  }
  for (const [path, text] of skill.files) if (path !== "SKILL.md" && path.endsWith(".md")) out.push({ file: path, text: blankCode(text), lineOffset: 0 });
  return out;
}

/** "line N" in the file, or "description" for the frontmatter description. */
export function where(p: ProseText, index: number): string {
  if (p.part === "description") return "description";
  return `line ${p.lineOffset + p.text.slice(0, index).split("\n").length}`;
}

/** Sentences: split at end punctuation, blank lines, headings and list items. Markdown markers are dropped. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?:])\s+|\n\s*\n|\n(?=\s*(?:[-*+]|\d+\.|#+)\s)/)
    .map((s) => s.replace(/^\s*(?:[-*+]|\d+\.|#+)\s+/, "").replace(/[*_|]/g, " ").replace(/\s+/g, " ").trim())
    .filter((s) => /[a-z]/i.test(s));
}

/** Lowercase words, apostrophes kept. */
export const words = (text: string): string[] => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
