import { describe, expect, test } from "bun:test";
import { collectionFromFiles, loadCollection } from "../src/lint/collection";
import { lint } from "../src/lint/lint";
import { RULES } from "../src/lint/rules";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../src/core/paths";
import { exportDomain } from "../src/export/portable";
import type { Domain } from "../src/lint/taxonomy";

const md = (fm: Record<string, unknown>, body: string) =>
  `---\n${Object.entries(fm)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n")}\n---\n${body}`;

const meta = (o: Record<string, string> = {}) => ({ domain: "notes", "task-type": "judgment", deliverable: "a note", version: "0.3.0", status: "active", ...o });

const DOMAIN: Domain = { id: "notes", purpose: "Notes.", status: "active", export: true, capabilities: [] };

const source = collectionFromFiles({
  "skills/notes/SKILL.md": md(
    { name: "notes", description: "Routes note work. Use when writing a note, or when checking one.", "disable-model-invocation": true, "argument-hint": "[what]", metadata: meta({ deliverable: "routing only", requires: "isakhauge-skills:notes-draft-note isakhauge-skills:notes-check-note" }) },
    "| Situation | Skill |\n|---|---|\n| new | `/isakhauge-skills:notes-draft-note` |\n| done | `/isakhauge-skills:notes-check-note` |\n",
  ),
  "skills/notes-draft-note/SKILL.md": md(
    { name: "notes-draft-note", description: "Drafts a note.", "disable-model-invocation": true, "argument-hint": "[topic]", metadata: meta({ requires: "isakhauge-skills:notes-check-note" }) },
    [
      "Input: $ARGUMENTS.",
      "",
      "1. Read [the writing guide](references/style.md). Done when read.",
      "2. Run `bun ${CLAUDE_SKILL_DIR}/scripts/count.ts` on the draft. Done when it exits 0.",
      "3. Hand the note to `/isakhauge-skills:notes-check-note`, or to `/isakhauge-skills:language-compress-text` for a short one. Done when handed over.",
      "4. Return to `/isakhauge-skills:notes` when stuck. Done when the user knows where to go.",
      "",
    ].join("\n"),
  ),
  "skills/notes-draft-note/references/style.md": "# Style\n\nSee [the tone part](tone.md).\n",
  "skills/notes-draft-note/references/tone.md": "# Tone\n\nPlain.\n",
  "skills/notes-draft-note/scripts/count.ts": "console.log(1);\n",
  "skills/notes-draft-note/evals/trigger/a/prompt.md": "draft a note\n",
  "skills/notes-check-note/SKILL.md": md({ name: "notes-check-note", description: "Checks a note.", "disable-model-invocation": true, metadata: meta() }, "1. Check it. Done when checked.\n"),
  "skills/notes-scope-note/SKILL.md": md({ name: "notes-scope-note", description: "Scopes.", metadata: meta({ status: "scoped" }) }, "x\n"),
});

/** Lints export files as one skill folder against the portable Profile. */
function lintExport(domain: string, files: Record<string, string>) {
  const c = collectionFromFiles(Object.fromEntries(Object.entries(files).map(([p, t]) => [`skills/${domain}/${p}`, t])));
  return lint(c, RULES, "portable");
}

describe("exportDomain", () => {
  const e = exportDomain(source, DOMAIN, "1.4.0");
  if ("skip" in e) throw new Error(e.skip);

  test("folds the Domain into one skill", () => {
    expect(Object.keys(e.files).sort()).toEqual([
      "SKILL.md",
      "references/notes-check-note.md",
      "references/notes-draft-note-style.md",
      "references/notes-draft-note-tone.md",
      "references/notes-draft-note.md",
      "scripts/notes-draft-note-count.ts",
    ]);
    expect(e.skills).not.toContain("notes-scope-note");
    expect(e.nonPortable).toEqual(["notes-draft-note"]);
  });

  test("keeps the six open-standard keys, with the plugin version", () => {
    const head = e.files["SKILL.md"]!.split("---")[1]!;
    expect(head).not.toContain("disable-model-invocation");
    expect(head).not.toContain("argument-hint");
    expect(head).not.toContain("requires");
    expect(head).toContain('"version":"1.4.0"');
    expect(head).toContain('compatibility: "Needs Bun to run the TypeScript scripts of notes-draft-note."');
  });

  test("rewrites references and variables", () => {
    expect(e.files["SKILL.md"]).toContain("| new | [notes-draft-note](references/notes-draft-note.md) |");
    const draft = e.files["references/notes-draft-note.md"]!;
    expect(draft).toStartWith("# notes-draft-note\n\nDrafts a note.\n\nDeliverable: a note\nInput: [topic]\n\n");
    expect(draft).toContain("Input: the user's input.");
    expect(draft).toContain("[the writing guide](notes-draft-note-style.md)");
    expect(draft).toContain("Run `bun scripts/notes-draft-note-count.ts`");
    expect(draft).toContain("[notes-check-note](notes-check-note.md)");
    expect(draft).toContain("the `language-compress-text` skill, which this export does not include");
    expect(draft).toContain("Return to [this skill](../SKILL.md)");
    expect(e.files["references/notes-draft-note-style.md"]).toContain("[the tone part](notes-draft-note-tone.md)");
  });

  test("passes the portable Profile", () => {
    const r = lintExport("notes", e.files);
    expect(r.findings).toEqual([]);
  });

  test("PORT-001 catches what the export cannot rewrite", () => {
    const bad = { ...e.files, "SKILL.md": `${e.files["SKILL.md"]}\nUse \${CLAUDE_PROJECT_DIR}.\n` };
    expect(lintExport("notes", bad).findings.map((f) => f.ruleId)).toEqual(["PORT-001"]);
  });

  test("skips repo-bound Domains and Domains without a Front Door", () => {
    expect(exportDomain(source, { ...DOMAIN, export: false }, "1.0.0")).toEqual({ domain: "notes", skip: "export: false (repo-bound)" });
    expect(exportDomain(source, { ...DOMAIN, id: "other" }, "1.0.0")).toMatchObject({ skip: "no active Front Door named other" });
  });
});

test("the authoring Domain, exported for a check, passes the portable Profile", () => {
  const c = loadCollection(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
  const e = exportDomain(c, c.taxonomy!.domains.find((d) => d.id === "authoring")!, "0.1.0", { repoBound: true });
  if ("skip" in e) throw new Error(e.skip);
  expect(lintExport("authoring", e.files).findings.filter((f) => f.ruleId !== "PRIV-001")).toEqual([]);
});
