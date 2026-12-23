import { writeFileSync } from "node:fs";
import { loadConfig } from "../core/config";
import { GLOSSARY_FILE, LAYERS_FILE, REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX, TAXONOMY_FILE } from "../core/paths";
import { loadCorpus } from "../lint/corpus";
import { denylistNote, loadDenylist } from "../lint/privacy";
import { closeStore, openStore } from "../store/db";
import { simhash } from "../store/fingerprint";
import { accept as acceptSuggestion, defer as deferSuggestion, reject as rejectSuggestion } from "../suggest/accept";
import { allCandidates, ingest, rankCandidates, rankGaps, storeCandidates, type OwnSkill } from "../suggest/candidates";
import { externalCandidates, ghReader, scanExternal } from "../suggest/external";
import type { Command } from "./command";

/** The Store, the Plugin and the own skills, for the Skill Suggestion commands. */
function suggestContext() {
  const corpus = loadCorpus(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
  const own: OwnSkill[] = corpus.skills.map((s) => ({ name: s.name, description: String(s.frontmatter?.description ?? "") }));
  const domainIds = corpus.taxonomy?.domains.map((d) => d.id) ?? [];
  return { db: openStore(), corpus, own, domainIds };
}

export const suggestCommand: Command = {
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
};

export const suggestAddCommand: Command = {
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
};

export const suggestAcceptCommand: Command = {
  path: ["suggest", "accept"],
  summary: 'Accept a candidate as a Gap: suggest accept <id> --name <sd-verb-object> --text "<deliverable>" [--concern "<new Skill Domain concern>" --layer <n>].',
  async run(args) {
    const flag = (f: string) => (args.indexOf(f) >= 0 ? args[args.indexOf(f) + 1] : undefined);
    const id = Number(args[0]);
    const name = flag("--name");
    const text = flag("--text");
    if (!Number.isInteger(id) || !name || !text) return { ok: false, message: 'suggest accept needs <id> --name <sd-verb-object> --text "<deliverable>"' };
    const denylist = loadDenylist();
    const { db, own } = suggestContext();
    try {
      const r = acceptSuggestion(db, { id, name, deliverable: text, concern: flag("--concern"), layer: flag("--layer") === undefined ? undefined : Number(flag("--layer")), layersFile: LAYERS_FILE, taxonomyFile: TAXONOMY_FILE, glossaryFile: GLOSSARY_FILE, own, denylist: denylist?.map((e) => e.term) });
      if (!r.ok) return { ok: false, message: ["The scope bar refuses it:", ...r.reasons.map((x) => `- ${x}`)].join("\n") };
      return { ok: true, message: `Added the planned capability ${name} to taxonomy.yaml: a Gap. Next: /lucid:authoring scope ${name}\n${denylist ? denylistNote(denylist.length) : "No denylist: the names were not checked against one"}` };
    } finally {
      closeStore(db);
    }
  },
};

export const suggestRejectCommand: Command = {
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
};

export const suggestDeferCommand: Command = {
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
};

export const suggestScanCommand: Command = {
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
};
