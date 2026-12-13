/** The Improvement Proposal PR body: a fixed template (spec section 10.4), and its check. */

export interface ProposalBody {
  kind: string;
  query: string;
  threshold: string;
  value: number;
  evidence: Record<string, unknown>;
  changes: string[];
  gate: { lint: string; baseline: string; verdictBefore: string; verdictAfter: string; result: string };
  costUsd: number;
  key: string;
}

export const SECTIONS = ["Finding", "Evidence", "Change", "Gate", "Cost"] as const;
export const FOOTER = "Suppression key:";

export function renderBody(b: ProposalBody): string {
  const evidence = Object.entries(b.evidence).map(([k, v]) => `- ${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`);
  return [
    "## Finding",
    `- Kind: ${b.kind}`,
    `- Query: ${b.query}`,
    `- Threshold: ${b.threshold}`,
    `- Value: ${b.value}`,
    "",
    "## Evidence",
    ...(evidence.length ? evidence : ["- none"]),
    "",
    "## Change",
    ...b.changes.map((c) => `- ${c}`),
    "",
    "## Gate",
    `- Lint: ${b.gate.lint}`,
    `- Baseline: ${b.gate.baseline}`,
    `- Verdict before: ${b.gate.verdictBefore}`,
    `- Verdict after: ${b.gate.verdictAfter}`,
    `- Result: ${b.gate.result}`,
    "",
    "## Cost",
    `- $${b.costUsd.toFixed(4)}`,
    "",
    "---",
    `${FOOTER} \`${b.key}\``,
    "",
  ].join("\n");
}

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const OTHER_SKILL = /\b(?!isakhauge-skills:)[a-z0-9-]+:[a-z0-9]+(?:-[a-z0-9]+)+\b/;

/** The problems with a PR body: missing or empty sections, a missing footer, or Store data that must not leave it. */
export function bodyProblems(body: string): string[] {
  const text = body.replace(/\r\n/g, "\n");
  const out: string[] = [];
  let last = -1;
  for (const s of SECTIONS) {
    const at = text.indexOf(`\n## ${s}\n`) >= 0 ? text.indexOf(`\n## ${s}\n`) + 1 : text.startsWith(`## ${s}\n`) ? 0 : -1;
    if (at < 0) {
      out.push(`missing section "## ${s}"`);
      continue;
    }
    if (at < last) out.push(`section "## ${s}" is out of order`);
    last = at;
    const rest = text.slice(at + s.length + 4);
    const content = rest.slice(0, rest.search(/\n## |\n---\n|$/)).trim();
    if (!content) out.push(`section "## ${s}" is empty`);
  }
  for (const line of ["Kind", "Query", "Threshold", "Value"]) if (!new RegExp(`^- ${line}: \\S`, "m").test(text)) out.push(`Finding has no "${line}" line`);
  for (const line of ["Lint", "Baseline", "Verdict before", "Verdict after"]) if (!new RegExp(`^- ${line}: \\S`, "m").test(text)) out.push(`Gate has no "${line}" line`);
  if (!/^## Cost\n- \$\d+(\.\d+)?$/m.test(text)) out.push('Cost is not one "- $<amount>" line');
  if (!new RegExp(`^${FOOTER} \`[^\`]+ [^\`]+ [0-9a-f]{6,}\`$`, "m").test(text)) out.push(`footer has no "${FOOTER} \`<skill> <kind> <hash>\`" line`);
  if (UUID.test(text)) out.push("holds an id from the Store; only day-level aggregates may leave it");
  const other = OTHER_SKILL.exec(text.replace(/`[^`]*`/g, ""));
  if (other) out.push(`names another plugin's skill (${other[0]}); only isakhauge-skills aggregates may leave the Store`);
  return out;
}
