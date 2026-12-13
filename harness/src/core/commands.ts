import pkg from "../../package.json" with { type: "json" };
import { formatReport, lint } from "../lint/lint";
import type { Profile } from "../lint/registry";
import { RULES } from "../lint/rules";
import { collectionFromSkillsDir, loadCollection } from "../lint/collection";
import { REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX } from "./paths";
import { vendor } from "./vendor";
import { ruleLink } from "../standard/areas";
import { writeStandard } from "./standard";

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
  run(args: string[]): Promise<CommandResult>;
}

export const VERSION: string = pkg.version;

const ISSUES = "https://github.com/isakhauge/skills/issues";

/** A command that exists in the interface but is not built yet. */
function planned(path: string[], summary: string, issue: number, tool?: string): Command {
  return {
    path,
    summary,
    tool,
    async run() {
      return { ok: false, message: `\`harness ${path.join(" ")}\` is not built yet: ${ISSUES}/${issue}` };
    },
  };
}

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
      const collection = dir ? collectionFromSkillsDir(dir, REPO_ROOT) : loadCollection(REPO_ROOT, SKILLS_DIR, SKILLS_PREFIX);
      const missing = names.filter((n) => !collection.skills.some((s) => s.name === n));
      if (missing.length > 0) return { ok: false, message: `No such skill: ${missing.join(", ")}` };
      const report = lint(collection, RULES, profile, names);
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
  planned(["eval"], "Run Evals through the Eval Runner.", 36, "eval"),
  planned(["export"], "Write the Portable Export to dist/portable/<domain>/.", 46),
  {
    path: ["standard", "build"],
    summary: "Rewrite the Skill Standard's generated blocks from the rule registry; create missing area files.",
    async run() {
      const written = writeStandard(REPO_ROOT, RULES);
      return { ok: true, message: [...written.map((w) => `wrote ${w}`), `${written.length} file(s) changed`].join("\n"), data: { written } };
    },
  },
  planned(["store", "import"], "Import transcripts and CI artifacts into the Store.", 40, "store_import"),
  planned(["store", "install-hook"], "Install the user-level SessionEnd hook.", 40),
  planned(["store", "purge"], "Delete Store rows before a date (--before <date>).", 40),
  planned(["improve"], "Turn queued Findings into Improvement Proposals.", 43),
  planned(["suggest"], "Review Skill Suggestions and Gaps.", 44),
  planned(["suggest", "add"], "Add an idea to the Skill Suggestion inbox.", 44, "suggest_add"),
  planned(["release"], "Open a Release PR.", 45),
  planned(["import"], "Bring one of your own skills into the Collection.", 47),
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
