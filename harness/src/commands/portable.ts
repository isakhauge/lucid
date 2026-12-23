import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "../core/paths";
import { exportDomain } from "../export/portable";
import { importSkill } from "../import/skill";
import { corpusFromSkillsDir, loadCorpus } from "../lint/corpus";
import { formatReport, lint } from "../lint/lint";
import { denylistNote, loadDenylist } from "../lint/privacy";
import { RULES } from "../lint/rules";
import type { Command } from "./command";

export const exportCommand: Command = {
  path: ["export"],
  summary: "Write the Portable Export, one skill per Domain, and lint it against the portable Profile: export [domain...] [--out <dir>] [--repo-bound: also export Domains with export: false, for a check] [--json]. Default out: dist/portable.",
  async run(args) {
    const json = args.includes("--json");
    const repoBound = args.includes("--repo-bound");
    let out = join(REPO_ROOT, "dist", "portable");
    const only: string[] = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i]!;
      if (a === "--out") {
        const d = args[++i];
        if (!d) return { ok: false, message: "--out needs a folder" };
        out = d;
      } else if (!a.startsWith("--")) only.push(a);
    }
    const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
    const unknown = only.filter((d) => !corpus.taxonomy?.domains.some((x) => x.id === d));
    if (unknown.length > 0) return { ok: false, message: `No such Domain: ${unknown.join(", ")}` };
    const version = (JSON.parse(readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8")) as { version: string }).version;
    const domains = (corpus.taxonomy?.domains ?? []).filter((d) => only.length === 0 || only.includes(d.id));
    const results = domains.map((d) => exportDomain(corpus, d, version, { repoBound }));
    const written = results.filter((r) => "files" in r);
    for (const r of written) {
      const dir = join(out, r.domain);
      rmSync(dir, { recursive: true, force: true });
      for (const [path, text] of Object.entries(r.files)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
      }
    }
    const report = written.length > 0 ? lint(corpusFromSkillsDir(out, REPO_ROOT), RULES, "portable", written.map((r) => r.domain)) : undefined;
    const lines = results.map((r) =>
      "skip" in r ? `${r.domain}: skipped, ${r.skip}` : `${r.domain}: ${r.skills.length} skill(s), ${Object.keys(r.files).length} file(s) in ${join(out, r.domain)}${r.nonPortable.length ? `; needs Bun for ${r.nonPortable.join(", ")}` : ""}`,
    );
    if (report) lines.push(formatReport(report));
    const data = { version, out, domains: results.map((r) => ("skip" in r ? r : { domain: r.domain, skills: r.skills, files: Object.keys(r.files), nonPortable: r.nonPortable })), lint: report };
    return { ok: (report?.errors ?? 0) === 0, message: json ? JSON.stringify(data) : lines.join("\n") || "no Domains", data };
  },
};

export const importCommand: Command = {
  path: ["import"],
  summary: "Bring one of your own skills into the Plugin as migrating at 0.1.0: import <folder> [--name <door-verb-object>] [--dry-run] [--json]. The name's first word is its Front Door. The privacy rules run first, and any hit refuses the import.",
  async run(args) {
    const json = args.includes("--json");
    const opt = (flag: string) => {
      const i = args.indexOf(flag);
      return i >= 0 ? args[i + 1] : undefined;
    };
    const values = new Set(["--name"].map((f) => args.indexOf(f) + 1).filter((i) => i > 0));
    const from = args.find((a, i) => !a.startsWith("--") && !values.has(i));
    if (!from) return { ok: false, message: "import needs a skill folder: import <folder> [--name <door-verb-object>]" };
    const denylist = loadDenylist();
    const note = denylistNote(denylist?.length);
    const r = importSkill({ from, skillsDir: SKILLS_DIR, name: opt("--name"), denylist, dryRun: args.includes("--dry-run") });
    if (!r.ok) {
      const lines = [`Refused: ${r.reason}.`, ...(r.privacy ?? []).map((h) => `${h.file}: ${h.rule} ${h.message}`)];
      return { ok: false, message: json ? JSON.stringify(r) : lines.join("\n"), data: r };
    }
    if (args.includes("--dry-run")) return { ok: true, message: json ? JSON.stringify(r) : `Would import ${r.files.length} file(s) as ${r.name}, migrating at 0.1.0.\n${note}`, data: r };
    const report = lint(loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX), RULES, "claude-code", [r.name]);
    const message = [
      `Imported ${r.files.length} file(s) to ${r.to}, as migrating at 0.1.0.`,
      `Lint: ${report.errors} error(s), ${report.warnings} warning(s). Body and size rules only warn while the skill is migrating.`,
      note,
      `Next: stage it with git add, then run /lucid:authoring refine ${r.name} to bring it to the Standard and set it to active.`,
    ].join("\n");
    return { ok: true, message: json ? JSON.stringify({ ...r, lint: report }) : message, data: { ...r, lint: report } };
  },
};
