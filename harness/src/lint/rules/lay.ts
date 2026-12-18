import { defineRule } from "../registry";
import { files } from "./fixture";
import { violation } from "./util";

const TOP_DIRS = ["references", "scripts", "assets", "evals"];
const EVAL_ENTRIES = ["trigger", "quality"];

export const LAY_001 = defineRule({
  id: "LAY-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill folder holds only `SKILL.md`, `references/`, `scripts/`, `assets/` and `evals/` (with `trigger/`, `quality/` and `baseline.json`).",
  rationale: "A closed layout lets the Harness find every part of every skill, and keeps stray files out of the plugin (spec section 3.6).",
  fixtures: {
    pass: [
      {
        note: "every allowed part",
        files: files(undefined, undefined, {
          "references/guide.md": "# Guide\n",
          "scripts/run.ts": "export {};\n",
          "assets/template.txt": "x\n",
          "evals/trigger/cases.json": "[]\n",
          "evals/quality/cases.json": "[]\n",
          "evals/baseline.json": "{}\n",
        }),
      },
    ],
    fail: [
      { note: "stray top-level file", files: files(undefined, undefined, { "README.md": "# x\n" }) },
      { note: "unknown folder", files: files(undefined, undefined, { "docs/a.md": "x\n" }) },
      { note: "unknown evals entry", files: files(undefined, undefined, { "evals/notes.md": "x\n" }) },
    ],
  },
  check(skill) {
    const out = [];
    for (const path of skill.files.keys()) {
      const [top, second] = path.split("/");
      if (path === "SKILL.md") continue;
      if (!top || !TOP_DIRS.includes(top) || second === undefined) {
        out.push(violation(`\`${path}\` is outside the closed layout`, path));
        continue;
      }
      if (top === "evals" && path !== "evals/baseline.json" && !(EVAL_ENTRIES.includes(second) && path.split("/").length > 2))
        out.push(violation(`\`${path}\` is outside evals/{trigger,quality}/ and evals/baseline.json`, path));
    }
    return out;
  },
});

export const LAY_002 = defineRule({
  id: "LAY-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Scripts are Bun TypeScript: every file in `scripts/` ends in `.ts`, or `.tsx` for JSX.",
  rationale: "One script language keeps the Harness able to run and check every script (spec section 3.8).",
  fixtures: {
    pass: [
      { note: "TypeScript script", files: files(undefined, undefined, { "scripts/run.ts": "export {};\n" }) },
      { note: "TSX script", files: files(undefined, undefined, { "scripts/page.tsx": "export {};\n" }) },
    ],
    fail: [{ note: "Python script", files: files(undefined, undefined, { "scripts/run.py": "print(1)\n" }) }],
  },
  check(skill) {
    return [...skill.files.keys()]
      .filter((p) => p.startsWith("scripts/") && !/\.tsx?$/.test(p))
      .map((p) => violation(`\`${p}\` is not a Bun TypeScript file`, p));
  },
});
