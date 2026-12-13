import { locate } from "../collection";
import { defineRule, type CollectionViolation } from "../registry";
import { canCarryHeader, inSync, partPath, SHARED_PARTS, vendoredFrom, vendoredText } from "../shared";
import { skillMd, VALID } from "./fixture";

const SOURCE = "shared/references/guide.md";
const GUIDE = "# Guide\n\nRead the steps in order.\n";

/** A fixture skill at skills/<name>/ with extra files. */
const skillAt = (name: string, extra: Record<string, string> = {}) => ({
  [`skills/${name}/SKILL.md`]: skillMd({ ...VALID, name }),
  ...Object.fromEntries(Object.entries(extra).map(([p, t]) => [`skills/${name}/${p}`, t])),
});
const copy = (text = GUIDE) => ({ "references/guide.md": vendoredText(SOURCE, text) });

export const SHARE_001 = defineRule({
  id: "SHARE-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A vendored copy matches its Shared File exactly, at the same path under the skill, and its source exists.",
  rationale:
    "A Shared File is written once; a copy edited in place drifts from the source and from every other copy. Edit `shared/`, then run `harness vendor` (spec section 4).",
  fixtures: {
    pass: [{ note: "copy in sync", files: { [SOURCE]: GUIDE, ...skillAt("a-skill", copy()) } }],
    fail: [
      { note: "copy edited", files: { [SOURCE]: GUIDE, ...skillAt("a-skill", copy(`${GUIDE}One more line.\n`)) } },
      { note: "source missing", files: skillAt("a-skill", copy()) },
      { note: "copy at another path", files: { [SOURCE]: GUIDE, ...skillAt("a-skill", { "references/other.md": vendoredText(SOURCE, GUIDE) }) } },
    ],
  },
  checkCollection(c) {
    const out: CollectionViolation[] = [];
    for (const skill of c.skills) {
      for (const [file, text] of skill.files) {
        const source = vendoredFrom(text);
        if (source === undefined) continue;
        const at = { ...locate(c, `${c.skillPrefix}${skill.name}/${file}`), skill: skill.name, file };
        const src = c.shared.get(source);
        if (src === undefined) out.push({ ...at, message: `vendored from \`${source}\`, which does not exist` });
        else if (partPath(source) !== file) out.push({ ...at, message: `a copy of \`${source}\` belongs at \`${partPath(source)}\`` });
        else if (!inSync(source, src, text)) out.push({ ...at, message: `differs from \`${source}\`; edit the source, then run \`harness vendor\`` });
      }
    }
    return out;
  },
});

export const SHARE_002 = defineRule({
  id: "SHARE-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: `A Shared File sits under \`shared/${SHARED_PARTS.join("|")}/\` and is a type that can carry the generated-from header.`,
  rationale: "The path under shared/ is the path in every consumer, and the header is how the Linter finds and checks each copy (spec section 4).",
  fixtures: {
    pass: [{ note: "a reference", files: { [SOURCE]: GUIDE } }],
    fail: [
      { note: "outside the three parts", files: { "shared/guide.md": GUIDE } },
      { note: "a type with no comment syntax", files: { "shared/assets/data.json": "{}\n" } },
    ],
  },
  checkCollection(c) {
    const out: CollectionViolation[] = [];
    for (const path of c.shared.keys()) {
      if (partPath(path) === undefined) out.push({ skill: "", file: path, message: `a Shared File belongs under shared/${SHARED_PARTS.join("|")}/` });
      else if (!canCarryHeader(path)) out.push({ skill: "", file: path, message: "this file type cannot carry the generated-from header" });
    }
    return out;
  },
});

export const SHARE_003 = defineRule({
  id: "SHARE-003",
  severity: "warning",
  profiles: ["claude-code"],
  statement: "Every Shared File is vendored into at least one skill.",
  rationale: "A Shared File exists to be reused; one that no skill uses is dead weight or a missed `harness vendor` (spec section 4).",
  fixtures: {
    pass: [{ note: "used once", files: { [SOURCE]: GUIDE, ...skillAt("a-skill", copy()) } }],
    fail: [{ note: "unused", files: { [SOURCE]: GUIDE, ...skillAt("a-skill") } }],
  },
  checkCollection(c) {
    const used = new Set(c.skills.flatMap((s) => [...s.files.values()].map(vendoredFrom)));
    return [...c.shared.keys()]
      .filter((p) => partPath(p) !== undefined && !used.has(p))
      .map((p) => ({ skill: "", file: p, message: "no skill vendors this Shared File; run `harness vendor <path> <skill>`, or delete it" }));
  },
});
