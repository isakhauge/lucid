// Uplift measurement for wayfinder ticket #101: with-skill arm vs no-skill arm, quality cases only.
// Usage: bun uplift.ts <repoRoot> <outDir> <model> <capPerArmUsd> [estimate]
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [repo, outDir, model, capArg, mode, pluginArg] = process.argv.slice(2);
const { runEvals, estimateEvals } = await import(`${repo}/harness/src/eval/run.ts`);
const { loadConfig } = await import(`${repo}/harness/src/core/config.ts`);

// Plain-language request that replaces `/isakhauge-skills:<skill>` in the no-skill arm.
const LEADS: Record<string, string> = {
  "inquiry-grill-plan": "Grill me on this plan, one round of questions at a time:",
  "inquiry-research-question": "Research this question:",
  "language-compress-prose": "Compress this text:",
  "language-simplify-prose": "Simplify this text:",
  "planning-slice-plan": "Slice this plan into tickets:",
  "planning-weigh-options": "Weigh these options:",
  "thinking-critique-idea": "Critique this idea:",
  "thinking-decompose-problem": "Decompose this problem:",
  "thinking-explain-concept": "Explain this concept:",
  "thinking-premortem-plan": "Run a premortem on this plan:",
};
const skills = Object.keys(LEADS);
const pluginRoot = pluginArg ?? join(repo, "plugins", "isakhauge-skills");

// The no-skill copy: same plugin (its skills are invisible to the model), prompts without the slash command.
const bare = mkdtempSync(join(tmpdir(), "uplift-bare-"));
cpSync(pluginRoot, bare, { recursive: true });
for (const s of skills) {
  const dir = join(bare, "skills", s, "evals", "quality");
  if (!existsSync(dir)) continue;
  for (const c of readdirSync(dir)) {
    const p = join(dir, c, "prompt.md");
    if (!existsSync(p)) continue;
    const t = readFileSync(p, "utf8").replace(/\r\n/g, "\n");
    const re = new RegExp(`/isakhauge-skills:${s}\\s*`);
    if (!re.test(t)) throw new Error(`no slash command in ${p}`);
    writeFileSync(p, t.replace(re, `${LEADS[s]} `));
  }
}

const base = loadConfig();
const config = { ...base, targetModels: [model], budgetUsd: { ...base.budgetUsd, local: Number(capArg) } };
const common = { skills, config, budget: "local" as const, kinds: ["quality"] as const, runs: 3, repoRoot: repo };

if (mode === "estimate") {
  const e = estimateEvals({ ...common, pluginRoot });
  console.log(`per arm: ${e.agentRuns} agent runs on ${model}; both arms: ${e.agentRuns * 2}`);
  process.exit(0);
}
const withArm = runEvals({ ...common, pluginRoot, outDir: join(outDir, `with-${model}`) });
const without = runEvals({ ...common, pluginRoot: bare, outDir: join(outDir, `without-${model}`) });
const rows = skills.map((s) => {
  const w = withArm.skills.find((x: any) => x.skill === s);
  const o = without.skills.find((x: any) => x.skill === s);
  const cases = (w?.cases ?? []).map((c: any) => {
    const oc = o?.cases.find((x: any) => x.name === c.name);
    return { case: c.name.split("--")[2], with: c.score, without: oc?.score, withPass: c.passed, withoutPass: oc?.passed };
  });
  return { skill: s, with: w?.mean, without: o?.mean, delta: (w?.mean ?? 0) - (o?.mean ?? 0), cases };
});
const summary = { model, spentUsd: withArm.spentUsd + without.spentUsd, partial: withArm.partial || without.partial, rows };
writeFileSync(join(outDir, `uplift-${model}.json`), JSON.stringify(summary, null, 2));
for (const r of rows) console.log(`${r.skill}: with ${r.with?.toFixed(2)} without ${r.without?.toFixed(2)} delta ${r.delta.toFixed(2)}`);
console.log(`spent $${summary.spentUsd.toFixed(2)}${summary.partial ? " (partial)" : ""}`);
