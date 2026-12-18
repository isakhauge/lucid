import { GLOSSARY_PATH, locate } from "../corpus";
import { AVOID, aliasPattern, isTerm, normalizePhrase } from "../glossary";
import { defineRule, type CorpusViolation } from "../registry";
import type { Skill } from "../skill";
import { skillMd, withFm } from "./fixture";

/** A fixture Glossary: one term with one alias. Fixtures never spell a real alias, so this file passes GLOS-001 itself. */
const GLOSSARY = "# Glossary\n\n**Widget**:\nA part that does one job.\n_Avoid_: gizmo, thing-a-ma-bob\n";

/** A fixture skill at skills/<name>/SKILL.md with the given body. */
const skillAt = (name: string, body: string) => ({ [`skills/${name}/SKILL.md`]: skillMd(withFm({ name }), body) });

const lineAt = (text: string, index: number) => text.slice(0, index).split("\n").length;

/** A license file, such as a font's OFL.txt: third-party text that must stay verbatim, so GLOS-001 skips it. */
const LICENSE_FILE = /(^|\/)(LICENSE|LICENCE|OFL|COPYING)[^/]*$/i;

export const GLOS_001 = defineRule({
  id: "GLOS-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "No file in the repo, other than a third-party license file, uses an `_Avoid_` alias from GLOSSARY.md.",
  rationale:
    "An `_Avoid_` alias is wrong everywhere: one name for one meaning keeps skills, docs and the Harness in step. The Linter reads GLOSSARY.md directly, so the Glossary stays the single source (spec section 6).",
  fixtures: {
    pass: [
      { note: "uses the term", files: { [GLOSSARY_PATH]: GLOSSARY, "docs/a.md": "Each widget does one job.\n" } },
      { note: "the Glossary's own `_Avoid_:` line", files: { [GLOSSARY_PATH]: GLOSSARY } },
      { note: "alias inside a longer word", files: { [GLOSSARY_PATH]: GLOSSARY, "docs/a.md": "A gizmology course.\n" } },
      { note: "alias in a third-party license file", files: { [GLOSSARY_PATH]: GLOSSARY, "assets/fonts/OFL.txt": "Each gizmo does one job.\n" } },
      { note: "alias inside a snake_case identifier", files: { [GLOSSARY_PATH]: GLOSSARY, "docs/a.md": "Table `thing_a_ma_bob_rows`.\n" } },
    ],
    fail: [
      { note: "alias in a doc", files: { [GLOSSARY_PATH]: GLOSSARY, "docs/a.md": "Each gizmo does one job.\n" } },
      { note: "alias in a skill, other case and plural", files: { [GLOSSARY_PATH]: GLOSSARY, ...skillAt("fixture-skill", "1. Count the Gizmos.\n") } },
      { note: "alias with spaces for hyphens", files: { [GLOSSARY_PATH]: GLOSSARY, "src/a.ts": "// a thing a ma bob\n" } },
      { note: "alias in the Glossary outside an `_Avoid_:` line", files: { [GLOSSARY_PATH]: `${GLOSSARY}\nA gizmo is a widget.\n` } },
    ],
  },
  checkCorpus(c) {
    const aliases = c.glossary.terms.flatMap((t) => t.aliases.map((alias) => ({ term: t.term, alias, re: aliasPattern(alias) })));
    const out: CorpusViolation[] = [];
    for (const [path, raw] of c.files) {
      if (LICENSE_FILE.test(path)) continue;
      // In the Glossary, the `_Avoid_:` lines are where aliases are declared; blank them, keeping line numbers.
      const text = path === GLOSSARY_PATH ? raw.split("\n").map((l) => (AVOID.test(l.trim()) ? "" : l)).join("\n") : raw;
      for (const { term, alias, re } of aliases) {
        for (const m of text.matchAll(re)) {
          out.push({ ...locate(c, path), message: `line ${lineAt(text, m.index)}: "${m[0]}" is an \`_Avoid_\` alias (${alias}); write **${term}**` });
        }
      }
    }
    return out;
  },
});

const FENCED = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm;
const INLINE_CODE = /`[^`\n]*`/g;
/** `_x_` or `*x*`, not bold, not inside a word. */
const ITALIC = /(?<![\p{L}\p{N}_*\\])(?:_([^_\n]+?)_|\*([^*\s\n][^*\n]*?)\*)(?![\p{L}\p{N}_*])/gu;

/** The Leading Words a skill marks: italic phrases in SKILL.md's body and its other markdown files, code left out. */
export function leadingWords(skill: Skill): Map<string, string> {
  const found = new Map<string, string>(); // normalized phrase -> first file
  const texts: [string, string][] = [["SKILL.md", skill.body]];
  for (const [path, text] of skill.files) if (path !== "SKILL.md" && path.endsWith(".md")) texts.push([path, text]);
  for (const [path, text] of texts) {
    const prose = text.replace(FENCED, "").replace(INLINE_CODE, "");
    for (const m of prose.matchAll(ITALIC)) {
      const phrase = normalizePhrase(m[1] ?? m[2] ?? "");
      if (phrase !== "" && !found.has(phrase)) found.set(phrase, path);
    }
  }
  return found;
}

export const GLOS_002 = defineRule({
  id: "GLOS-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A Leading Word (an italic phrase in a skill's markdown) that two or more skills use is a Glossary term.",
  rationale:
    "A Leading Word anchors a behavior in few tokens. Once two skills lean on it, its meaning is shared and must have one definition (spec section 6).",
  fixtures: {
    pass: [
      {
        note: "a shared Leading Word that is a Glossary term",
        files: { [GLOSSARY_PATH]: GLOSSARY, ...skillAt("a-skill", "1. Fit one _widget_.\n"), ...skillAt("b-skill", "1. Fit two *widgets*.\n") },
      },
      {
        note: "a Leading Word in one skill only",
        files: { [GLOSSARY_PATH]: GLOSSARY, ...skillAt("a-skill", "1. Map the _fog of war_.\n"), ...skillAt("b-skill", "1. Keep it **tight**.\n") },
      },
      {
        note: "italics in code do not count",
        files: { [GLOSSARY_PATH]: GLOSSARY, ...skillAt("a-skill", "1. Run `a_b_c`.\n"), ...skillAt("b-skill", "```\nx = _b_\n```\n1. Run it.\n") },
      },
    ],
    fail: [
      {
        note: "a Leading Word two skills share, not in the Glossary",
        files: { [GLOSSARY_PATH]: GLOSSARY, ...skillAt("a-skill", "1. Map the _fog of war_.\n"), ...skillAt("b-skill", "1. Clear the *fog-of-war*.\n") },
      },
      {
        note: "shared through a reference file",
        files: {
          [GLOSSARY_PATH]: GLOSSARY,
          ...skillAt("a-skill", "1. Keep it _tight_.\n"),
          ...skillAt("b-skill", "1. Read [the guide](references/guide.md).\n"),
          "skills/b-skill/references/guide.md": "Keep the loop _tight_.\n",
        },
      },
    ],
  },
  checkCorpus(c) {
    const users = new Map<string, { skill: string; file: string }[]>();
    for (const skill of c.skills) {
      for (const [phrase, file] of leadingWords(skill)) users.set(phrase, [...(users.get(phrase) ?? []), { skill: skill.name, file }]);
    }
    const out: CorpusViolation[] = [];
    for (const [phrase, uses] of users) {
      if (uses.length < 2 || isTerm(c.glossary, phrase)) continue;
      const names = uses.map((u) => u.skill).join(", ");
      for (const u of uses) out.push({ ...u, message: `Leading Word "${phrase}" is used by ${uses.length} skills (${names}) and is not a Glossary term` });
    }
    return out;
  },
});
