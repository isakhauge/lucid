import type { Fixture, Rule } from "../lint/registry";
import { AREAS, areaPath, README } from "./areas";

export const BLOCK_KINDS = ["rules", "rationale", "examples"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number] | "index";

/** `<!-- generated:<kind> <AREA> -->` ... `<!-- /generated -->`; the index block has no area. */
const BLOCK = /^<!-- generated:([a-z]+)(?: ([A-Z]+))? -->\n([\s\S]*?)^<!-- \/generated -->$/gm;

export interface Block {
  kind: string;
  area?: string;
  /** The text between the markers. */
  content: string;
  /** Offset of the opening marker. */
  index: number;
}

const lf = (s: string) => s.replace(/\r\n/g, "\n");

export function findBlocks(text: string): Block[] {
  return [...lf(text).matchAll(BLOCK)].map((m) => ({ kind: m[1]!, area: m[2], content: m[3]!, index: m.index }));
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const byArea = (rules: Rule[], area: string) => rules.filter((r) => r.area === area);

function rulesTable(rules: Rule[]): string {
  const rows = rules.map((r) => `| [${r.id}](#${r.id.toLowerCase()}) | ${r.severity} | ${r.profiles.join(", ")} | ${cell(r.statement)} |`);
  return ["| Id | Severity | Profiles | Statement |", "|---|---|---|---|", ...rows].join("\n");
}

function rationale(rules: Rule[]): string {
  return rules
    .map((r) => {
      const notes = [
        r.promotesIn ? `Ships as a warning; becomes an error in ${r.promotesIn}.` : "",
        r.relaxIn?.length ? `A warning, not an error, for a skill with status ${r.relaxIn.map((s) => `\`${s}\``).join(" or ")}.` : "",
      ].filter(Boolean);
      return [`### ${r.id}`, "", r.statement, "", r.rationale, ...(notes.length ? ["", notes.join(" ")] : [])].join("\n");
    })
    .join("\n\n");
}

const MAX_LINES = 12;
const MAX_WIDTH = 100;

/** The file a fixture is about: its last file (extras follow SKILL.md), trimmed for reading. */
function exampleFile(f: Fixture): { path: string; text: string } | undefined {
  const entries = Object.entries(f.files);
  const [path, raw] = entries[entries.length - 1] ?? [];
  if (path === undefined || raw === undefined) return undefined;
  const lines = lf(raw).replace(/\n$/, "").split("\n");
  // A marker line inside an example gets a leading space, so it never opens or closes a real block.
  const shown = lines.slice(0, MAX_LINES).map((l) => (l.length > MAX_WIDTH ? `${l.slice(0, MAX_WIDTH)}…` : l).replace(/^<!--/, " <!--"));
  if (lines.length > MAX_LINES) shown.push(`… ${lines.length - MAX_LINES} more lines`);
  return { path, text: shown.join("\n") };
}

/** A code fence longer than any backtick run in the text. */
function fence(text: string): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((s) => s.length));
  return "`".repeat(longest + 1);
}

function examples(rules: Rule[]): string {
  return rules
    .map((r) => {
      const notes = [...r.fixtures.pass.map((f) => `- Passes: ${f.note}.`), ...r.fixtures.fail.map((f) => `- Fails: ${f.note}.`)];
      const failing = r.fixtures.fail[0] && exampleFile(r.fixtures.fail[0]);
      const shown = failing ? ["", `Failing example, \`${failing.path}\`:`, "", `${fence(failing.text)}text`, failing.text, fence(failing.text)] : [];
      return [`### ${r.id} examples`, "", ...notes, ...shown].join("\n");
    })
    .join("\n\n");
}

function index(rules: Rule[]): string {
  const rows = Object.entries(AREAS)
    .filter(([area]) => byArea(rules, area).length > 0)
    .map(([area, a]) => `| [${a.title}](${a.file}) | \`${area}\` | ${byArea(rules, area).map((r) => r.id).join(", ")} |`);
  return ["| Area | Prefix | Rules |", "|---|---|---|", ...rows].join("\n");
}

/** The text a generated block must hold, markers excluded, ending with a newline. */
export function render(kind: string, area: string | undefined, rules: Rule[]): string | undefined {
  if (kind === "index") return `${index(rules)}\n`;
  if (area === undefined || !(area in AREAS)) return undefined;
  const inArea = byArea(rules, area);
  if (kind === "rules") return `${rulesTable(inArea)}\n`;
  if (kind === "rationale") return `${rationale(inArea)}\n`;
  if (kind === "examples") return `${examples(inArea)}\n`;
  return undefined;
}

/** Rewrites every known block in a file's text; other text stays as it is. */
export function rebuild(text: string, rules: Rule[]): string {
  return lf(text).replace(BLOCK, (whole, kind: string, area: string | undefined) => {
    const content = render(kind, area, rules);
    return content === undefined ? whole : `<!-- generated:${kind}${area ? ` ${area}` : ""} -->\n${content}<!-- /generated -->`;
  });
}

/** A new area file: a hand-written Intent, then the three generated sections. */
export function skeleton(area: string, rules: Rule[]): string {
  const { title } = AREAS[area]!;
  const block = (kind: string) => `<!-- generated:${kind} ${area} -->\n${render(kind, area, rules)}<!-- /generated -->`;
  return [
    `# ${title}`,
    "",
    "## Intent",
    "",
    "One paragraph on what this area protects.",
    "",
    "## Rules",
    "",
    block("rules"),
    "",
    "## Rationale",
    "",
    block("rationale"),
    "",
    "## Examples",
    "",
    block("examples"),
    "",
  ].join("\n");
}

/** The Standard's own SemVer, from the `Version: x.y.z` line of standard/README.md. */
export function standardVersion(readme: string | undefined): string | undefined {
  return readme === undefined ? undefined : /^Version: (\d+\.\d+\.\d+)\s*$/m.exec(lf(readme))?.[1];
}

/** Every file of the Standard as `harness standard build` writes it: existing files rebuilt, missing area files created. */
export function buildStandard(existing: Map<string, string>, rules: Rule[]): Map<string, string> {
  const out = new Map<string, string>();
  const areas = [...new Set(rules.map((r) => r.area))];
  for (const area of areas) {
    const path = areaPath(area);
    const text = existing.get(path);
    out.set(path, text === undefined ? skeleton(area, rules) : rebuild(text, rules));
  }
  const readme = existing.get(README);
  if (readme !== undefined) out.set(README, rebuild(readme, rules));
  return out;
}
