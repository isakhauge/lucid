import { defineRule } from "../registry";
import { files, VALID, withFm } from "./fixture";
import { violation } from "./util";

/** Text only Claude Code understands: its variables, and references into the plugin's namespace. */
const CLAUDE_ONLY: [RegExp, string][] = [
  [/\$\{CLAUDE_[A-Z_]+\}/, "a Claude Code variable"],
  [/\$ARGUMENTS\b/, "the Claude Code variable $ARGUMENTS"],
  [/lucid:[a-z0-9-]+/, "a namespaced skill reference"],
];

export const PORT_001 = defineRule({
  id: "PORT-001",
  severity: "error",
  profiles: ["portable"],
  statement: "A Portable Export holds no Claude Code variable (`${CLAUDE_SKILL_DIR}`, `$ARGUMENTS`, …), no namespaced skill reference (`lucid:<name>`), and no link out of its own folder.",
  rationale:
    "Other surfaces neither expand Claude Code variables nor resolve plugin namespaces, and they load one folder only (spec section 5.7). `harness export` rewrites all three, so a hit means the export missed one.",
  fixtures: {
    pass: [
      { note: "plain text and a local link", files: files(withFm({ "user-invocable": undefined, description: "Drafts a fixture." }), "1. Read [the guide](references/guide.md). Done when read.\n", { "references/guide.md": "# Guide\n\nSee [the skill](../SKILL.md).\n" }) },
    ],
    fail: [
      { note: "a Claude Code variable", files: files(VALID, "1. Run `bun ${CLAUDE_SKILL_DIR}/scripts/x.ts`. Done when it exits 0.\n") },
      { note: "a namespaced reference", files: files(VALID, "1. Run `/lucid:other-skill`. Done when it ends.\n") },
      { note: "a link out of the folder", files: files(VALID, "1. Read [the shared file](../../shared/x.md). Done when read.\n") },
    ],
  },
  check(skill) {
    const out: { file: string; message: string }[] = [];
    for (const [path, text] of skill.files) {
      if (!/\.(md|txt|ya?ml|json|ts|sh)$/.test(path)) continue;
      for (const [re, what] of CLAUDE_ONLY) {
        const m = re.exec(text);
        if (m) out.push(violation(`${what}: \`${m[0]}\``, path));
      }
      const depth = path.split("/").length - 1;
      for (const link of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = link[1]!;
        if (/^[a-z]+:/i.test(target) || target.startsWith("#")) continue;
        const ups = target.split("/").filter((p) => p === "..").length;
        if (ups > depth || target.startsWith("/")) out.push(violation(`link out of the skill folder: ${target}`, path));
      }
    }
    return out;
  },
});
