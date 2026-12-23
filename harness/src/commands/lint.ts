import { loadConfig } from "../core/config";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { pairs } from "../lint/collision";
import { corpusFromSkillsDir, loadCorpus } from "../lint/corpus";
import { formatReport, lint } from "../lint/lint";
import type { Profile } from "../lint/registry";
import { doorNames } from "../lint/taxonomy";
import { RULES } from "../lint/rules";
import { cosine, embed, withoutDomainTerms } from "../lint/similarity";
import type { Command } from "./command";

export const lintCommand: Command = {
  path: ["lint"],
  summary: "Check skills against the Skill Standard: lint [name...] [--profile claude-code|portable] [--dir <skills dir>: lint that folder alone, against the repo's Glossary, Taxonomy and Shared Files] [--json].",
  tool: "lint",
  async run(args) {
    let profile: Profile = "claude-code";
    let dir: string | undefined;
    let json = false;
    const names: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i]!;
      if (a === "--json") json = true;
      else if (a === "--profile") {
        const p = args[++i];
        if (p !== "claude-code" && p !== "portable") return { ok: false, message: `Unknown profile: ${p}` };
        profile = p;
      } else if (a === "--dir") {
        const d = args[++i];
        if (!d) return { ok: false, message: "--dir needs a path" };
        dir = d;
      } else names.push(a);
    }
    const corpus = dir ? corpusFromSkillsDir(dir, REPO_ROOT) : loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
    const missing = names.filter((n) => !corpus.skills.some((s) => s.name === n));
    if (missing.length > 0) return { ok: false, message: `No such skill: ${missing.join(", ")}` };
    const report = lint(corpus, RULES, profile, names);
    return { ok: report.errors === 0, message: json ? JSON.stringify(report) : formatReport(report), data: report };
  },
};

export const collisionsCommand: Command = {
  path: ["collisions"],
  summary: "List every skill pair the collision rule flags or vetoes: collisions [--similarity [--download]] [--json].",
  async run(args) {
    const json = args.includes("--json");
    const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
    const doors = doorNames(corpus.taxonomy);
    const all = pairs(corpus.skills, doors);
    let note = "";
    const scores = new Map<string, number>();
    if (args.includes("--similarity")) {
      const descs = corpus.skills.map((s) => withoutDomainTerms(String(s.frontmatter?.description ?? ""), doors));
      const r = await embed(descs, loadConfig().collision.embedding, args.includes("--download"));
      if (r.vectors) {
        const idx = new Map(corpus.skills.map((s, i) => [s.name, i]));
        for (const p of all) scores.set(`${p.a}|${p.b}`, cosine(r.vectors[idx.get(p.a)!]!, r.vectors[idx.get(p.b)!]!));
      } else note = `similarity skipped: ${r.reason}`;
    }
    const rows = all.map((p) => ({ ...p, similarity: scores.get(`${p.a}|${p.b}`) }));
    const lines = rows.map(
      (p) =>
        `${p.a} / ${p.b}: ${p.flagged ? "flagged" : p.vetoed ? `vetoed (${p.vetoReason})` : "clear"}; shared terms ${p.sharedTerms.join(", ") || "none"}; names ${p.nameDistance} edits apart${p.similarity === undefined ? "" : `; similarity ${p.similarity.toFixed(2)}`}`,
    );
    if (note) lines.push(note);
    if (rows.length === 0) lines.push("fewer than two skills");
    return { ok: true, message: json ? JSON.stringify({ pairs: rows, note }) : lines.join("\n"), data: rows };
  },
};
