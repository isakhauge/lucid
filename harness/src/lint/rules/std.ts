import { AREAS, areaPath, README, STANDARD_DIR } from "../../standard/areas";
import { BLOCK_KINDS, findBlocks, render, standardVersion } from "../../standard/generate";
import { GLOSSARY_PATH } from "../collection";
import { defineRule, type CollectionViolation, type Fixture, type Rule } from "../registry";

let registry: Rule[] = [];

/** Hands STD-001 the registry it checks the Standard against; rules/index.ts calls it once the registry is built. */
export function useRegistry(rules: Rule[]): void {
  registry = rules;
}

const block = (kind: string, area: string | undefined, content: string) => `<!-- generated:${kind}${area ? ` ${area}` : ""} -->\n${content}<!-- /generated -->\n`;

/** A fixture built when a test reads it, after the registry exists. */
const lazy = (note: string, build: () => Record<string, string>): Fixture => ({
  note,
  get files() {
    return build();
  },
});

export const STD_001 = defineRule({
  id: "STD-001",
  severity: "error",
  profiles: ["claude-code"],
  statement:
    "Every generated block in `standard/` matches the rule registry, every rule area has its file with its `rules`, `rationale` and `examples` blocks, and `standard/README.md` holds the index and the Standard's version.",
  rationale:
    "The registry is the single source of every rule; a hand edit inside a generated block would make the Standard disagree with the Linter. Edit the registry, then run `harness standard build` (spec section 7).",
  fixtures: {
    pass: [lazy("a block in step with the registry", () => ({ [`${STANDARD_DIR}standard.md`]: block("rules", "STD", render("rules", "STD", registry)!) }))],
    fail: [
      { note: "a hand edit inside a block", files: { [`${STANDARD_DIR}standard.md`]: block("rules", "STD", "| edited by hand |\n") } },
      { note: "a block for an unknown area", files: { [`${STANDARD_DIR}x.md`]: block("rules", "ZZZ", "x\n") } },
      { note: "README without its area files", files: { [README]: `Version: 0.1.0\n\n${block("index", undefined, "x\n")}` } },
    ],
  },
  checkCollection(c) {
    const out: CollectionViolation[] = [];
    const at = (file: string, message: string) => out.push({ skill: "", file, message });
    for (const [path, text] of c.files) {
      if (!path.startsWith(STANDARD_DIR)) continue;
      for (const b of findBlocks(text)) {
        const expected = render(b.kind, b.area, registry);
        const name = `generated:${b.kind}${b.area ? ` ${b.area}` : ""}`;
        if (expected === undefined) at(path, `unknown generated block \`${name}\``);
        else if (b.content !== expected) at(path, `block \`${name}\` differs from the registry; run \`harness standard build\``);
      }
    }
    const readme = c.files.get(README);
    if (readme !== undefined) {
      if (standardVersion(readme) === undefined) at(README, "needs a `Version: x.y.z` line");
      if (!findBlocks(readme).some((b) => b.kind === "index")) at(README, "needs a `generated:index` block");
      for (const area of new Set(registry.map((r) => r.area))) {
        const path = area in AREAS ? areaPath(area) : undefined;
        const text = path && c.files.get(path);
        if (!path || text === undefined) {
          at(path ?? README, `rule area ${area} has no file; run \`harness standard build\``);
          continue;
        }
        const kinds = new Set(findBlocks(text).filter((b) => b.area === area).map((b) => b.kind));
        for (const kind of BLOCK_KINDS) if (!kinds.has(kind)) at(path, `needs a \`generated:${kind} ${area}\` block`);
      }
    }
    return out;
  },
});

const plain = (s: string) => s.toLowerCase().replace(/[*_`[\]]/g, "").replace(/\s+/g, " ").trim();
const MIN_DEFINITION = 30;

/** The first sentence of a definition, when long enough to be a copy rather than a common phrase. */
const firstSentence = (definition: string) => {
  const s = plain(definition.split(/(?<=\.)\s/)[0] ?? "");
  return s.length >= MIN_DEFINITION ? s : undefined;
};

const GLOSSARY = "**Widget**:\nA part that does exactly one job in the Collection.\n";

export const STD_002 = defineRule({
  id: "STD-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "No file in `standard/` repeats a Glossary definition; it links to the term instead.",
  rationale: "The Glossary is the single source of meaning; a copied definition drifts when the Glossary changes (spec section 7).",
  fixtures: {
    pass: [{ note: "links to the term", files: { [GLOSSARY_PATH]: GLOSSARY, [`${STANDARD_DIR}x.md`]: "A [Widget](../GLOSSARY.md) does one job.\n" } }],
    fail: [
      {
        note: "copies the definition",
        files: { [GLOSSARY_PATH]: GLOSSARY, [`${STANDARD_DIR}x.md`]: "A **Widget** is a part that does exactly one job in the Collection.\n" },
      },
    ],
  },
  checkCollection(c) {
    const definitions = c.glossary.terms.flatMap((t) => {
      const s = firstSentence(t.definition);
      return s ? [{ term: t.term, s }] : [];
    });
    const out: CollectionViolation[] = [];
    for (const [path, text] of c.files) {
      if (!path.startsWith(STANDARD_DIR)) continue;
      const body = plain(text);
      for (const d of definitions)
        if (body.includes(d.s)) out.push({ skill: "", file: path, message: `repeats the Glossary definition of **${d.term}**; link to it instead` });
    }
    return out;
  },
});
