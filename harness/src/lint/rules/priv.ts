import { locate } from "../corpus";
import { GENERIC, termPattern } from "../privacy";
import { defineRule, type CorpusViolation } from "../registry";
import { STANDARD_DIR } from "../../standard/areas";
import { findBlocks } from "../../standard/generate";

const lineAt = (text: string, index: number) => text.slice(0, index).split("\n").length;

export const PRIV_001 = defineRule({
  id: "PRIV-001",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: "No file holds a term from the local denylist `~/.lucid/harness/denylist.txt`. The rule runs only where that file exists, and `harness lint` says when it does not.",
  rationale:
    "Skills often start from private work. The denylist names what must never be published, and it is never committed, so the names it guards never appear in the repo. Findings cite the denylist line, not the term (spec section 14).",
  fixtures: {
    pass: [
      { note: "no denylisted term", denylist: ["acmecorp"], files: { "docs/a.md": "A public note.\n" } },
      { note: "no denylist, as in CI", files: { "docs/a.md": "Acmecorp ships it.\n" } },
    ],
    fail: [
      { note: "a denylisted term, any case", denylist: ["# clients", "acmecorp"], files: { "docs/a.md": "Built for AcmeCorp.\n" } },
      { note: "a denylisted phrase in a skill", denylist: ["project falcon"], files: { "skills/a-skill/SKILL.md": "1. Ship Project Falcon.\n" } },
    ],
  },
  checkCorpus(c) {
    if (!c.denylist || c.denylist.length === 0) return [];
    const patterns = c.denylist.map((e) => ({ line: e.line, re: termPattern(e.term) }));
    const out: CorpusViolation[] = [];
    for (const [path, text] of c.files)
      for (const { line, re } of patterns)
        for (const m of text.matchAll(re)) out.push({ ...locate(c, path), message: `line ${lineAt(text, m.index)}: matches denylist entry on line ${line}` });
    return out;
  },
});

/** The Standard's examples blocks, blanked: they copy fixtures, which PRIV-002 checks in their source. */
function withoutExamples(text: string): string {
  const lf = text.replace(/\r\n/g, "\n");
  return findBlocks(lf)
    .filter((b) => b.kind === "examples")
    .reduce((t, b) => t.replace(b.content, b.content.replace(/[^\n]/g, " ")), lf);
}

export const PRIV_002 = defineRule({
  id: "PRIV-002",
  severity: "error",
  profiles: ["claude-code", "portable"],
  statement: `No file holds ${GENERIC.map((g) => g.name).join(" or ")}. Placeholder domains such as \`example.com\` are allowed.`,
  rationale:
    "A committed, generic pattern set catches private data without a private list, so it runs in CI on every PR, forks included (spec section 14).",
  fixtures: {
    pass: [{ note: "placeholder and no-reply addresses", files: { "docs/a.md": "Write to ada@example.com or 1+ada@users.noreply.github.com.\n" } }],
    fail: [
      // Joined at run time, so this source file never holds a match itself.
      { note: "an email address", files: { "docs/a.md": `Ask ${["ada", "lovelace.dev"].join("@")}.\n` } },
      { note: "an internal hostname", files: { "skills/a-skill/SKILL.md": `1. Open ${["build", "intranet"].join(".")} in a browser.\n` } },
    ],
  },
  checkCorpus(c) {
    const out: CorpusViolation[] = [];
    for (const [path, raw] of c.files) {
      const text = path.startsWith(STANDARD_DIR) ? withoutExamples(raw) : raw;
      for (const g of GENERIC)
        for (const m of text.matchAll(g.re))
          if (!g.allow?.test(m[0])) out.push({ ...locate(c, path), message: `line ${lineAt(text, m.index)}: ${g.name}` });
    }
    return out;
  },
});
