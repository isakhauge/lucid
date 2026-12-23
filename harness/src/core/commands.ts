import pkg from "../../package.json" with { type: "json" };
import { formatReport, lint } from "../lint/lint";
import type { Profile } from "../lint/registry";
import { RULES } from "../lint/rules";
import { corpusFromSkillsDir, loadCorpus } from "../lint/corpus";
import { dirname, join, relative, sep } from "node:path";
import { exportDomain } from "../export/portable";
import { importSkill } from "../import/skill";
import { appendFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { type Level, changelogSection, git, planRelease } from "../release/plan";
import { applyRelease, startBranch } from "../release/apply";
import { BASELINE_FILE, checkStatic, contentHash, parseBaseline } from "../eval/baseline";
import { changedSkills } from "../eval/changed";
import { type Budget, type EvalReport, estimateEvals, formatEstimate, formatEvalReport, formatSummary, runEvals } from "../eval/run";
import { type Kind, KINDS } from "../eval/stage";
import { loadConfig, MODEL_ALIASES } from "./config";
import { pairs } from "../lint/collision";
import { cosine, embed, withoutDomainTerms } from "../lint/similarity";
import { PLUGIN_ROOT, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "./paths";
import { vendor } from "./vendor";
import { CATALOG_FILE, CATALOG_SKILL, catalogRequires, catalogText } from "../lint/catalog";
import { ruleLink } from "../standard/areas";
import { writeStandard } from "./standard";
import { closeStore, openStore, storePath } from "../store/db";
import { importFiles, purge, sessionFiles } from "../store/import";
import { installHook, transcriptFromHookInput } from "../store/hook";
import { formatNightly, nightlyDue, runNightly, startNightlyInBackground } from "../store/nightly";
import { detectAndQueue } from "../improve/local";
import { formatImprove, improve } from "../improve/loop";
import { defaultRunners } from "../improve/runners";
import { bodyProblems } from "../improve/body";
import { readFileSync } from "node:fs";
import { accept as acceptSuggestion, defer as deferSuggestion, reject as rejectSuggestion } from "../suggest/accept";
import { allCandidates, ingest, rankCandidates, rankGaps, storeCandidates, type OwnSkill } from "../suggest/candidates";
import { externalCandidates, ghReader, scanExternal } from "../suggest/external";
import { simhash } from "../store/fingerprint";
import { loadDenylist } from "../lint/privacy";
import { GLOSSARY_FILE, LAYERS_FILE, TAXONOMY_FILE } from "./paths";
import { writeFileSync } from "node:fs";
import { boundaryViolations, NAMED_QUERIES, type QueryConfig, type QueryName, runQuery, toPublic } from "../store/queries";

export interface CommandResult {
  ok: boolean;
  message: string;
  data?: unknown;
}

export interface Command {
  /** Words that select the command, e.g. ["store", "import"]. */
  path: string[];
  summary: string;
  /** MCP tool name, when the command is exposed to Authoring Skills. */
  tool?: string;
  /** Why an MCP call with these arguments is refused, if it is. The CLI does not ask. */
  refuseTool?(args: string[]): string | undefined;
  run(args: string[]): Promise<CommandResult>;
}

export const VERSION: string = pkg.version;

export const COMMANDS: Command[] = [
  {
    path: ["version"],
    summary: "Print the Harness version.",
    tool: "version",
    async run() {
      return { ok: true, message: VERSION, data: { version: VERSION } };
    },
  },
  {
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
  },
  {
    path: ["vendor"],
    summary: "Copy Shared Files into skills: vendor <shared/part/file> <skill...>; with no args, refresh every copy from its source.",
    async run(args) {
      const [path, ...skills] = args;
      try {
        const r = vendor(REPO_ROOT, SKILLS_DIR, path, skills);
        const lines = [...r.written.map((w) => `wrote ${w}`), `${r.written.length} written, ${r.unchanged.length} unchanged`];
        return { ok: true, message: lines.join("\n"), data: r };
      } catch (err) {
        return { ok: false, message: (err as Error).message };
      }
    },
  },
  {
    path: ["catalog"],
    summary: `Write the Front Door catalog that ${CATALOG_SKILL} reads, ${CATALOG_FILE}, and its \`metadata.requires\`, from each Front Door's description.`,
    async run() {
      const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
      if (!corpus.skills.some((s) => s.name === CATALOG_SKILL)) return { ok: false, message: `No skill ${CATALOG_SKILL}` };
      const dir = join(SKILLS_DIR, CATALOG_SKILL);
      mkdirSync(join(dir, "references"), { recursive: true });
      writeFileSync(join(dir, CATALOG_FILE), catalogText(corpus.skills));
      const md = join(dir, "SKILL.md");
      const requires = catalogRequires(corpus.skills);
      const text = readFileSync(md, "utf8");
      const next = /^  requires: .*$/m.test(text) ? text.replace(/^  requires: .*$/m, `  requires: ${requires}`) : text.replace(/^(  status: .*)$/m, `$1\n  requires: ${requires}`);
      writeFileSync(md, next);
      return { ok: true, message: `wrote ${CATALOG_SKILL}/${CATALOG_FILE}: ${requires.split(" ").length} Front Door(s)` };
    },
  },
  {
    path: ["eval"],
    summary:
      "Run Evals: eval [skill...] [--changed <commit>: the skills changed since that commit, then the Smoke Set] [--summary <file>: add a Markdown summary to it] [--budget local|ci|nightly|release] [--kind trigger|quality] [--case <folder name>]... [--model fable|opus|sonnet|haiku]... [--runs n] [--control: also run the quality cases with no skill, and report Uplift] [--concurrency 1-8] [--json]; eval --static checks the static Baselines and eval --estimate shows the runs and the cap, both for free. The MCP tool starts a paid run only with --paid.",
    tool: "eval",
    // An agent that gets the arguments wrong must not start a paid run by accident.
    refuseTool(args) {
      if (["--static", "--estimate", "--paid"].some((flag) => args.includes(flag))) return undefined;
      return 'this call would start a paid run. Use args ["<skill>", "--static"] or ["<skill>", "--estimate"] for a free check, or add "--paid" once the user has agreed to pay';
    },
    async run(args) {
      let budget: Budget = "local";
      let runs: number | undefined;
      let json = false;
      let staticOnly = false;
      let estimate = false;
      let control = false;
      let concurrency: number | undefined;
      let cap: number | undefined;
      let base: string | undefined;
      let summary: string | undefined;
      const kinds: Kind[] = [];
      const cases: string[] = [];
      const models: string[] = [];
      const names: string[] = [];
      for (let i = 0; i < args.length; i++) {
        const a = args[i]!;
        if (a === "--json") json = true;
        else if (a === "--static") staticOnly = true;
        else if (a === "--estimate") estimate = true;
        else if (a === "--control") control = true;
        else if (a === "--changed") {
          base = args[++i];
          if (!base) return { ok: false, message: "--changed needs a commit to compare with" };
        }
        else if (a === "--summary") {
          summary = args[++i];
          if (!summary) return { ok: false, message: "--summary needs a file" };
        }
        else if (a === "--case") {
          const c = args[++i];
          if (!c) return { ok: false, message: "--case needs a case folder name" };
          cases.push(c);
        }
        else if (a === "--model") {
          const m = args[++i];
          if (!m || !(MODEL_ALIASES as readonly string[]).includes(m)) return { ok: false, message: `--model needs one of ${MODEL_ALIASES.join(", ")}` };
          models.push(m);
        }
        else if (a === "--concurrency") {
          concurrency = Number(args[++i]);
          if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) return { ok: false, message: "--concurrency needs a whole number from 1 to 8" };
        }
        else if (a === "--cap") {
          cap = Number(args[++i]);
          if (!Number.isFinite(cap) || cap < 0) return { ok: false, message: "--cap needs a dollar amount" };
        }
        else if (a === "--budget") {
          const b = args[++i];
          if (b !== "local" && b !== "ci" && b !== "nightly" && b !== "release") return { ok: false, message: `Unknown budget: ${b}` };
          budget = b;
        } else if (a === "--paid") {
          // Only the MCP tool asks for it, see refuseTool.
        } else if (a === "--kind") {
          const k = args[++i];
          if (k !== "trigger" && k !== "quality") return { ok: false, message: `Unknown kind: ${k}` };
          kinds.push(k);
        } else if (a === "--runs") {
          runs = Number(args[++i]);
          if (!Number.isInteger(runs) || runs < 1) return { ok: false, message: "--runs needs a whole number of at least 1" };
        } else names.push(a);
      }
      const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
      const missing = names.filter((n) => !corpus.skills.some((s) => s.name === n));
      if (missing.length > 0) return { ok: false, message: `No such skill: ${missing.join(", ")}` };
      const all = corpus.skills.map((s) => s.name);
      let skills = names.length > 0 ? names : all;
      if (base !== undefined) {
        if (names.length > 0 || cases.length > 0) return { ok: false, message: "--changed chooses the skills and cases itself, so it takes no skill names and no --case" };
        try {
          const changed = changedSkills(REPO_ROOT, base, SKILLS_PREFIX);
          skills = all.filter((s) => changed.includes(s));
        } catch (err) {
          return { ok: false, message: (err as Error).message };
        }
      }

      const known = (c: string) => skills.some((s) => (kinds.length ? kinds : KINDS).some((k) => existsSync(join(PLUGIN_ROOT, "skills", s, "evals", k, c, "prompt.md"))));
      const unknown = cases.filter((c) => !known(c));
      if (unknown.length > 0) return { ok: false, message: `No such case in the chosen skills: ${unknown.join(", ")}` };
      const only = cases.length ? cases : undefined;

      if (staticOnly) {
        const report = lint(corpus, RULES);
        const results = corpus.skills
          .filter((s) => skills.includes(s.name))
          .map((s) => {
            const own = report.findings.filter((f) => f.skill === s.name);
            const counts = { errors: own.filter((f) => f.severity === "error").length, warnings: own.filter((f) => f.severity === "warning").length };
            return { skill: s.name, result: checkStatic(s, parseBaseline(s.files.get(BASELINE_FILE)), counts), ...counts };
          });
        const bad = results.filter((r) => r.result === "mismatch");
        const message = json ? JSON.stringify(results) : results.map((r) => `${r.skill}: static Baseline ${r.result}`).join("\n") || "no skills";
        return { ok: bad.length === 0, message, data: results };
      }

      const config = loadConfig();
      // --model replaces the target models for this run only.
      if (models.length > 0) config.targetModels = models;
      const chosen = base === undefined ? {} : { smoke: config.changedEvals.smokeCases, qualityShare: config.changedEvals.qualityShare, scope: all };
      const note = base === undefined ? "" : `Changed since ${base}: ${skills.join(", ") || "no skill"}.\n`;

      if (estimate) {
        const e = estimateEvals({ pluginRoot: PLUGIN_ROOT, skills, config, budget, cases: only, runs, control, kinds: kinds.length ? kinds : undefined, ...chosen });
        return { ok: true, message: json ? JSON.stringify(e) : `${note}${formatEstimate(e)}`, data: e };
      }

      const claude = process.env.HARNESS_CLAUDE ? (JSON.parse(process.env.HARNESS_CLAUDE) as string[]) : undefined;
      // The process id keeps apart two runs that start in the same millisecond.
      const outDir = join(REPO_ROOT, "dist", "evals", `${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`);
      // --cap lowers the budget's cap, for a caller with less left to spend, such as the Improvement Loop.
      if (cap !== undefined) config.budgetUsd[budget] = Math.min(config.budgetUsd[budget], cap);
      const report = runEvals({ pluginRoot: PLUGIN_ROOT, repoRoot: REPO_ROOT, skills, config, budget, cases: only, runs, control, concurrency, kinds: kinds.length ? kinds : undefined, outDir, claude, ...chosen });
      if (summary) appendFileSync(summary, formatSummary(report));
      const failed = report.invocations.filter((i) => i.status === "failed");
      return { ok: failed.length === 0, message: json ? JSON.stringify(report) : `${note}${formatEvalReport(report)}`, data: report };
    },
  },
  {
    path: ["collisions"],
    summary: "List every skill pair the collision rule flags or vetoes: collisions [--similarity [--download]] [--json].",
    async run(args) {
      const json = args.includes("--json");
      const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
      const domainIds = corpus.taxonomy?.domains.map((d) => d.id) ?? [];
      const all = pairs(corpus.skills, domainIds);
      let note = "";
      const scores = new Map<string, number>();
      if (args.includes("--similarity")) {
        const descs = corpus.skills.map((s) => withoutDomainTerms(String(s.frontmatter?.description ?? ""), domainIds));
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
  },
  {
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
  },
  {
    path: ["standard", "build"],
    summary: "Rewrite the Skill Standard's generated blocks from the rule registry; create missing area files.",
    async run() {
      const written = writeStandard(REPO_ROOT, RULES);
      return { ok: true, message: [...written.map((w) => `wrote ${w}`), `${written.length} file(s) changed`].join("\n"), data: { written } };
    },
  },
  {
    path: ["store", "import"],
    summary: "Import transcripts and Eval reports into the Store: store import [path...] [--json]. With no path it reads every transcript; --hook reads the SessionEnd hook input.",
    tool: "store_import",
    async run(args) {
      const json = args.includes("--json");
      let paths = args.filter((a) => !a.startsWith("--"));
      const hook = args.includes("--hook");
      if (hook) {
        // A judge run or a nightly pass sets this, so their own sessions do not start another pass.
        if (process.env.SKILLS_HARNESS_NO_HOOK) return { ok: true, message: "hook skipped inside a Harness run" };
        const transcript = transcriptFromHookInput(await Bun.stdin.text());
        if (!transcript) return { ok: true, message: "no transcript_path in the hook input" };
        paths = sessionFiles(transcript);
      }
      const db = openStore();
      try {
        const s = importFiles(db, paths.length ? paths : undefined);
        if (hook && nightlyDue(db)) startNightlyInBackground(join(REPO_ROOT, "harness", "src", "cli.ts"));
        const message = `${s.files} file(s): ${s.imported} imported, ${s.unchanged} unchanged, ${s.failed} failed; ${s.invocations} Invocation(s), ${s.evalRuns} Eval run(s). Store: ${storePath()}`;
        return { ok: s.failed === 0, message: json ? JSON.stringify(s) : message, data: s };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["store", "nightly"],
    summary: "Run the nightly pass now: store nightly [--no-judge] [--json]. The SessionEnd hook starts it when the last pass is over 24 hours old.",
    async run(args) {
      const db = openStore();
      try {
        const config = loadConfig();
        const report = await runNightly(db, { config, pluginRoot: PLUGIN_ROOT, judge: args.includes("--no-judge") ? null : undefined });
        const queue = detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
        const data = { ...report, findings: queue };
        const text = `${formatNightly(report)}\nImprovement Loop: ${queue.findings} Finding(s); ${queue.queued} queued, ${queue.updated} updated, ${queue.suppressed} suppressed`;
        return { ok: true, message: args.includes("--json") ? JSON.stringify(data) : text, data };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["store", "query"],
    summary: `Run a named query: store query <${NAMED_QUERIES.join("|")}> [--public] [--json]. --public applies the public boundary.`,
    async run(args) {
      const name = args.find((a) => !a.startsWith("--")) as QueryName | undefined;
      if (!name || !NAMED_QUERIES.includes(name)) return { ok: false, message: `Name a query: ${NAMED_QUERIES.join(", ")}` };
      const db = openStore();
      try {
        let rows = runQuery(db, name, loadConfig().improvement as unknown as QueryConfig);
        if (args.includes("--public")) {
          try {
            rows = toPublic(name, rows);
          } catch (e) {
            return { ok: false, message: (e as Error).message };
          }
          const bad = boundaryViolations(db, rows);
          if (bad.length > 0) return { ok: false, message: `${bad.length} value(s) would break the public boundary; nothing was printed.` };
        }
        const text = rows.length === 0 ? `${name}: none` : rows.map((r) => JSON.stringify(r)).join("\n");
        return { ok: true, message: args.includes("--json") ? JSON.stringify(rows) : text, data: rows };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["store", "install-hook"],
    summary: "Install the user-level SessionEnd hook that imports each session into the Store.",
    async run() {
      const result = installHook(join(REPO_ROOT, "harness", "src", "cli.ts"));
      return { ok: true, message: `SessionEnd hook ${result}.` };
    },
  },
  {
    path: ["store", "purge"],
    summary: "Delete Store rows from before a date: store purge --before <YYYY-MM-DD>.",
    async run(args) {
      const i = args.indexOf("--before");
      const date = i >= 0 ? new Date(`${args[i + 1]}T00:00:00Z`) : undefined;
      if (!date || Number.isNaN(date.getTime())) return { ok: false, message: "store purge needs --before <YYYY-MM-DD>" };
      const db = openStore();
      try {
        const counts = purge(db, date);
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        return { ok: true, message: `${total} row(s) deleted from before ${date.toISOString().slice(0, 10)}.`, data: counts };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["improve"],
    summary:
      "Turn queued Findings into draft Improvement Proposal PRs, under the local cap: improve [--dry-run] [--json]. improve --check-body <file> checks a PR body against the template.",
    async run(args) {
      const i = args.indexOf("--check-body");
      if (i >= 0) {
        const file = args[i + 1];
        if (!file) return { ok: false, message: "--check-body needs a file" };
        const problems = bodyProblems(readFileSync(file, "utf8"));
        return { ok: problems.length === 0, message: problems.length ? problems.map((p) => `- ${p}`).join("\n") : "The PR body follows the template.", data: problems };
      }
      const config = loadConfig();
      const db = openStore();
      try {
        detectAndQueue(db, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, config);
        const claude = process.env.HARNESS_CLAUDE ? (JSON.parse(process.env.HARNESS_CLAUDE) as string[]) : undefined;
        const report = await improve(db, {
          repoRoot: REPO_ROOT,
          capUsd: config.budgetUsd.local,
          maxOpen: config.improvement.maxOpenProposals ?? 3,
          maxOpenPerSkill: config.improvement.maxOpenProposalsPerSkill ?? 1,
          runners: defaultRunners(claude),
          dryRun: args.includes("--dry-run"),
        });
        return { ok: true, message: args.includes("--json") ? JSON.stringify(report) : formatImprove(report), data: report };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest"],
    summary: "Review Skill Suggestions and open Gaps, ranked; private and local: suggest [--json]. Act with suggest accept|reject|defer.",
    async run(args) {
      const { db, corpus, own, domainIds } = suggestContext();
      try {
        ingest(db, storeCandidates(db), own, domainIds);
        const config = loadConfig();
        const ranked = rankCandidates(db, corpus.taxonomy, config.suggestion.recencyHalfLifeDays ?? 30);
        const gaps = rankGaps(db, corpus.taxonomy);
        if (args.includes("--json")) return { ok: true, message: JSON.stringify({ candidates: ranked, gaps }), data: { candidates: ranked, gaps } };
        const lines = ["Skill Suggestions (best first):"];
        for (const c of ranked) {
          lines.push(
            `  #${c.id} [${c.sources.join("+")}] score ${c.score.toFixed(2)}, support ${c.support}: ${c.paraphrase ?? c.title}${c.url ? ` <${c.url}>` : ""}`,
            `      proposed: ${c.proposedName ?? (c.proposedDomain ? `${c.proposedDomain}-<verb>-<object>` : "no Domain fits")}; collision: ${c.collision ?? "none"}`,
          );
        }
        if (ranked.length === 0) lines.push("  none");
        const toImprove = allCandidates(db).filter((c) => c.status === "improvement");
        if (toImprove.length) lines.push(`Ideas an own skill already covers (for /lucid:authoring refine): ${toImprove.map((c) => `#${c.id} ${c.collision}`).join(", ")}`);
        lines.push("Open Gaps (by Store evidence):", ...gaps.map((g) => `  ${g.name}: ${g.deliverable} (evidence ${g.evidence})`));
        lines.push('Act: suggest accept <id> --name <sd-verb-object> --text "<one-line deliverable>" [--concern "<new Skill Domain concern>" --layer <n>] | suggest reject <id> --reason "<why>" | suggest defer <id> [--days n]');
        return { ok: true, message: lines.join("\n"), data: { candidates: ranked, gaps } };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest", "add"],
    summary: "Add an idea to the Skill Suggestion inbox: suggest add <text>.",
    tool: "suggest_add",
    async run(args) {
      const text = args.filter((a) => a !== "--json").join(" ").trim();
      if (!text) return { ok: false, message: "suggest add needs the idea as text" };
      const { db, own, domainIds } = suggestContext();
      try {
        const r = ingest(db, [{ origin: "manual", key: `manual:${simhash(text)}`, title: text.slice(0, 80), text, support: 0 }], own, domainIds);
        const message = r.toImprovement
          ? "The idea collides with an own skill: it goes to the Improvement Loop, not to a new skill."
          : r.stillRejected
            ? "The same idea was rejected before; it stays in the Store."
            : r.merged
              ? "The idea merged into an open candidate."
              : "Added to the Skill Suggestion inbox. Review it with `harness suggest`.";
        return { ok: true, message, data: r };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest", "accept"],
    summary: 'Accept a candidate as a Gap: suggest accept <id> --name <sd-verb-object> --text "<deliverable>" [--concern "<new Skill Domain concern>" --layer <n>].',
    async run(args) {
      const flag = (f: string) => (args.indexOf(f) >= 0 ? args[args.indexOf(f) + 1] : undefined);
      const id = Number(args[0]);
      const name = flag("--name");
      const text = flag("--text");
      if (!Number.isInteger(id) || !name || !text) return { ok: false, message: 'suggest accept needs <id> --name <sd-verb-object> --text "<deliverable>"' };
      const { db, own } = suggestContext();
      try {
        const r = acceptSuggestion(db, { id, name, deliverable: text, concern: flag("--concern"), layer: flag("--layer") === undefined ? undefined : Number(flag("--layer")), layersFile: LAYERS_FILE, taxonomyFile: TAXONOMY_FILE, glossaryFile: GLOSSARY_FILE, own, denylist: loadDenylist()?.map((e) => e.term) });
        if (!r.ok) return { ok: false, message: ["The scope bar refuses it:", ...r.reasons.map((x) => `- ${x}`)].join("\n") };
        return { ok: true, message: `Added the planned capability ${name} to taxonomy.yaml: a Gap. Next: /lucid:authoring scope ${name}` };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest", "reject"],
    summary: 'Reject a candidate; it never leaves the Store: suggest reject <id> --reason "<why>".',
    async run(args) {
      const id = Number(args[0]);
      const i = args.indexOf("--reason");
      const reason = i >= 0 ? args[i + 1] : undefined;
      if (!Number.isInteger(id) || !reason) return { ok: false, message: 'suggest reject needs <id> --reason "<why>"' };
      const { db } = suggestContext();
      try {
        return rejectSuggestion(db, id, reason)
          ? { ok: true, message: `Rejected #${id}. It stays suppressed until its support doubles.` }
          : { ok: false, message: `No open candidate #${id}` };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest", "defer"],
    summary: "Defer a candidate: suggest defer <id> [--days n] (default 14).",
    async run(args) {
      const id = Number(args[0]);
      const i = args.indexOf("--days");
      const days = i >= 0 ? Number(args[i + 1]) : 14;
      if (!Number.isInteger(id) || !(days > 0)) return { ok: false, message: "suggest defer needs <id> [--days n]" };
      const { db } = suggestContext();
      try {
        return deferSuggestion(db, id, days) ? { ok: true, message: `Deferred #${id} for ${days} day(s).` } : { ok: false, message: `No open candidate #${id}` };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["suggest", "scan"],
    summary: "Scan the configured external skill sets for skills no own skill or capability matches: suggest scan [--out <file>]. Without --out, it writes to the Store.",
    async run(args) {
      const i = args.indexOf("--out");
      const { db, corpus, own, domainIds } = suggestContext();
      try {
        const skills = await scanExternal(loadConfig().externalSkillSets, ghReader(), own, corpus.taxonomy);
        if (i >= 0) {
          writeFileSync(args[i + 1]!, `${JSON.stringify(skills, null, 2)}\n`);
          return { ok: true, message: `${skills.length} external skill(s) with no match written to ${args[i + 1]}` };
        }
        const r = ingest(db, externalCandidates(skills), own, domainIds);
        return { ok: true, message: `${skills.length} external skill(s) with no match: ${r.added} added, ${r.merged} merged.`, data: r };
      } finally {
        closeStore(db);
      }
    },
  },
  {
    path: ["release"],
    summary: "Open a Release PR: release [--dry-run] [--report <eval-report.json>] [--raise <skill>=<level>]... [--no-pr] [--json]. It bumps versions, writes CHANGELOG.md and re-records Baselines on a release/vX.Y.Z branch.",
    async run(args) {
      const dryRun = args.includes("--dry-run");
      const json = args.includes("--json");
      const raise: Record<string, Level> = {};
      let report: EvalReport | undefined;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === "--report") {
          const file = args[++i];
          if (!file) return { ok: false, message: "--report needs a file" };
          report = JSON.parse(readFileSync(file, "utf8")) as EvalReport;
          if (report.partial) return { ok: false, message: `${file} is a partial report: the cost cap stopped the run, so its scores cannot record a Baseline` };
          const left = KINDS.filter((k) => report!.kinds && !report!.kinds.includes(k));
          if (left.length > 0) return { ok: false, message: `${file} has no ${left.join(" or ")} cases: a Baseline is recorded from a run of every kind, so its means stay comparable` };
          const crashed = (report.invocations ?? []).filter((i) => i.status === "failed" && i.arm !== "control");
          if (crashed.length > 0) return { ok: false, message: `${file} is incomplete: ${crashed.map((i) => `${i.kind} on ${i.model}`).join(", ")} failed to run, so its scores cannot record a Baseline` };
        } else if (args[i] === "--raise") {
          const [skill, level] = (args[++i] ?? "").split("=");
          if (!skill || !["patch", "minor", "major"].includes(level ?? "")) return { ok: false, message: "--raise needs <skill>=patch|minor|major" };
          raise[skill] = level as Level;
        } else if (!["--dry-run", "--json", "--no-pr"].includes(args[i]!)) return { ok: false, message: `Unknown argument: ${args[i]}` };
      }
      const pluginDir = relative(REPO_ROOT, PLUGIN_ROOT).split(sep).join("/");
      const plan = planRelease({ repoRoot: REPO_ROOT, pluginDir, report, raise });
      const section = changelogSection(plan);
      const text = [`Release ${plan.pluginOld} → ${plan.pluginNext} (largest skill change: ${plan.level}) since ${plan.since ?? "the start"}`, ...plan.blocked.map((b) => `BLOCKED: ${b}`), "", section].join("\n");
      if (dryRun || plan.blocked.length > 0) return { ok: plan.blocked.length === 0, message: json ? JSON.stringify({ plan, section }) : text, data: { plan, section } };

      const sh = (...a: string[]) => git(REPO_ROOT, ...a);
      if (sh("status", "--porcelain").out) return { ok: false, message: "release needs a clean working tree: commit or stash your changes first" };
      const tag = `v${plan.pluginNext}`;
      const branch = `release/${tag}`;
      const started = startBranch(REPO_ROOT, branch);
      if (!started) return { ok: false, message: `Could not create branch ${branch}` };
      const fail = (why: string) => {
        const refused = started.undo();
        return { ok: false, message: `${why}\n${refused ? `The clean-up stopped at \`${refused}\`: the checkout still holds the Release on ${branch}.` : `The checkout is as it was, and ${branch} is gone from it.`}` };
      };
      try {
        let lintReport: ReturnType<typeof lint> | undefined;
        let corpus: ReturnType<typeof loadCorpus> | undefined;
        const changed = applyRelease(plan, {
          repoRoot: REPO_ROOT,
          pluginDir,
          report,
          staticEntry(skill) {
            if (!corpus) {
              sh("add", "-A"); // the Linter reads tracked files only
              corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
              lintReport = lint(corpus, RULES);
            }
            const s = corpus.skills.find((x) => x.name === skill)!;
            const own = lintReport!.findings.filter((f) => f.skill === skill);
            return { hash: contentHash(s), errors: own.filter((f) => f.severity === "error").length, warnings: own.filter((f) => f.severity === "warning").length };
          },
        });
        sh("add", "-A");
        const after = lint(loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX), RULES);
        if (after.errors > 0) return fail(`The Release ${tag} fails lint.\n${formatReport(after)}`);
        if (!sh("commit", "-m", `release: ${tag}`).ok) return fail(`Could not commit ${tag}.`);
        const done = `Committed ${tag} on ${branch}: ${changed.length} file(s).`;
        if (args.includes("--no-pr")) return { ok: true, message: `${done}\n\n${section}`, data: { plan, changed } };
        if (!sh("push", "-u", "origin", branch).ok) return fail(`The push failed, so there is no Release PR for ${tag}.`);
        const pr = Bun.spawnSync(["gh", "pr", "create", "--base", "main", "--head", branch, "--title", `release: ${tag}`, "--body", section], { cwd: REPO_ROOT, stdout: "pipe", stderr: "pipe" });
        if (pr.exitCode !== 0)
          return fail(`gh pr create failed: ${pr.stderr.toString().trim()}\n${branch} is on origin: open its PR there, or delete it there before you run the Release again.`);
        return { ok: true, message: `${done}\nRelease PR: ${pr.stdout.toString().trim()}`, data: { plan, changed } };
      } catch (err) {
        return fail(`The Release ${tag} stopped: ${(err as Error).message}`);
      }
    },
  },
  {
    path: ["import"],
    summary: "Bring one of your own skills into the Plugin as migrating at 0.1.0: import <folder> [--name <sd-verb-object>] [--dry-run] [--json]. The name's prefix is its Skill Domain. The privacy rules run first, and any hit refuses the import.",
    async run(args) {
      const json = args.includes("--json");
      const opt = (flag: string) => {
        const i = args.indexOf(flag);
        return i >= 0 ? args[i + 1] : undefined;
      };
      const values = new Set(["--name"].map((f) => args.indexOf(f) + 1).filter((i) => i > 0));
      const from = args.find((a, i) => !a.startsWith("--") && !values.has(i));
      if (!from) return { ok: false, message: "import needs a skill folder: import <folder> [--name <sd-verb-object>]" };
      const r = importSkill({ from, skillsDir: SKILLS_DIR, name: opt("--name"), denylist: loadDenylist(), dryRun: args.includes("--dry-run") });
      if (!r.ok) {
        const lines = [`Refused: ${r.reason}.`, ...(r.privacy ?? []).map((h) => `${h.file}: ${h.rule} ${h.message}`)];
        return { ok: false, message: json ? JSON.stringify(r) : lines.join("\n"), data: r };
      }
      if (args.includes("--dry-run")) return { ok: true, message: json ? JSON.stringify(r) : `Would import ${r.files.length} file(s) as ${r.name}, migrating at 0.1.0.`, data: r };
      const report = lint(loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX), RULES, "claude-code", [r.name]);
      const message = [
        `Imported ${r.files.length} file(s) to ${r.to}, as migrating at 0.1.0.`,
        `Lint: ${report.errors} error(s), ${report.warnings} warning(s). Body and size rules only warn while the skill is migrating.`,
        `Next: stage it with git add, then run /lucid:authoring refine ${r.name} to bring it to the Standard and set it to active.`,
      ].join("\n");
      return { ok: true, message: json ? JSON.stringify({ ...r, lint: report }) : message, data: { ...r, lint: report } };
    },
  },
  {
    path: ["standard", "rule"],
    summary: "Print one rule of the Skill Standard by id: standard rule <ID>.",
    tool: "standard_rule",
    async run(args) {
      const id = args[0]?.toUpperCase();
      const rule = RULES.find((r) => r.id === id);
      if (!rule) return { ok: false, message: `No such rule: ${args[0] ?? "(none)"}` };
      const data = {
        id: rule.id,
        severity: rule.severity,
        profiles: rule.profiles,
        statement: rule.statement,
        rationale: rule.rationale,
        promotesIn: rule.promotesIn,
        relaxIn: rule.relaxIn,
        link: ruleLink(rule.id),
      };
      const text = [`${rule.id} (${rule.severity}; ${rule.profiles.join(", ")})`, rule.statement, "", rule.rationale, "", ruleLink(rule.id)].join("\n");
      return { ok: true, message: text, data };
    },
  },
];

/** Finds the command whose path is the longest prefix of argv; returns it with the remaining args. */
export function resolveCommand(argv: string[]): { command: Command; args: string[] } | undefined {
  let best: Command | undefined;
  for (const c of COMMANDS) {
    const matches = c.path.every((w, i) => argv[i] === w);
    if (matches && (!best || c.path.length > best.path.length)) best = c;
  }
  return best && { command: best, args: argv.slice(best.path.length) };
}

export function helpText(): string {
  const width = Math.max(...COMMANDS.map((c) => c.path.join(" ").length));
  const lines = COMMANDS.map((c) => `  ${c.path.join(" ").padEnd(width)}  ${c.summary}`);
  return [`harness ${VERSION}`, "", "Usage: harness <command> [args]", "", "Commands:", ...lines].join("\n");
}

/** The Store, the Plugin and the own skills, for the Skill Suggestion commands. */
function suggestContext() {
  const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
  const own: OwnSkill[] = corpus.skills.map((s) => ({ name: s.name, description: String(s.frontmatter?.description ?? "") }));
  const domainIds = corpus.taxonomy?.domains.map((d) => d.id) ?? [];
  return { db: openStore(), corpus, own, domainIds };
}
