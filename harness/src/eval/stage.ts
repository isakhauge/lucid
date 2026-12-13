import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const KINDS = ["trigger", "quality"] as const;
export type Kind = (typeof KINDS)[number];

export const STAGED_DIR = "eval-staged";

export interface StagedCase {
  /** `<skill>--<kind>--<case>`: the name `claude plugin eval` reports. */
  name: string;
  skill: string;
  kind: Kind;
}

export interface Stage {
  /** A copy of the plugin, the target for `claude plugin eval`. */
  root: string;
  cases: StagedCase[];
}

export const caseName = (skill: string, kind: Kind, name: string) => `${skill}--${kind}--${name}`;

export function parseCaseName(name: string): StagedCase | undefined {
  const [skill, kind, ...rest] = name.split("--");
  if (!skill || !KINDS.includes(kind as Kind) || rest.length === 0) return undefined;
  return { name, skill, kind: kind as Kind };
}

/** Adds tags to prompt.md frontmatter, as a JSON flow list, which YAML reads. */
export function withTags(promptMd: string, add: string[]): string {
  const text = promptMd.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return `---\ntags: ${JSON.stringify(add)}\n---\n${text}`;
  const fm = (Bun.YAML.parse(m[1]!) ?? {}) as { tags?: unknown };
  const tags = [...new Set([...(Array.isArray(fm.tags) ? fm.tags.map(String) : []), ...add])];
  const lines = m[1]!.split("\n").filter((l) => !/^tags:/.test(l));
  return `---\n${[...lines, `tags: ${JSON.stringify(tags)}`].join("\n")}\n---\n${text.slice(m[0].length)}`;
}

/**
 * Copies the plugin to a temp folder and stages the skills' cases outside its skills/, because
 * `claude plugin eval` refuses an eval directory inside skills/. Each case gets the tags `skill:<name>` and its kind.
 */
export function stage(pluginRoot: string, skills: string[], kinds: readonly Kind[] = KINDS): Stage {
  const root = mkdtempSync(join(tmpdir(), "harness-eval-"));
  cpSync(pluginRoot, root, { recursive: true });
  const cases: StagedCase[] = [];
  for (const skill of skills) {
    for (const kind of kinds) {
      const dir = join(pluginRoot, "skills", skill, "evals", kind);
      if (!existsSync(dir)) continue;
      for (const c of readdirSync(dir).sort()) {
        const src = join(dir, c);
        if (!statSync(src).isDirectory()) continue;
        const name = caseName(skill, kind, c);
        const dest = join(root, STAGED_DIR, name);
        cpSync(src, dest, { recursive: true });
        const prompt = join(dest, "prompt.md");
        if (existsSync(prompt)) writeFileSync(prompt, withTags(readFileSync(prompt, "utf8"), [`skill:${skill}`, kind]));
        cases.push({ name, skill, kind });
      }
    }
  }
  return { root, cases };
}
