import { REPO_ROOT } from "../core/paths";
import { RULES } from "../lint/rules";
import { ruleLink } from "../standard/areas";
import { writeStandard } from "../standard/write";
import type { Command } from "./command";

export const standardBuildCommand: Command = {
  path: ["standard", "build"],
  summary: "Rewrite the Skill Standard's generated blocks from the rule registry; create missing area files.",
  async run() {
    const written = writeStandard(REPO_ROOT, RULES);
    return { ok: true, message: [...written.map((w) => `wrote ${w}`), `${written.length} file(s) changed`].join("\n"), data: { written } };
  },
};

export const standardRuleCommand: Command = {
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
};
