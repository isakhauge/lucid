import { triggerTerms } from "../lint/collision";
import type { Taxonomy } from "../lint/taxonomy";
import { simhash } from "../store/fingerprint";
import { ownCollision, type Incoming, type OwnSkill } from "./candidates";

/** What the scan keeps of a public skill: its name, its URL, and words and a Fingerprint of its description. */
export interface ExternalSkill {
  name: string;
  url: string;
  terms: string[];
  fingerprint: string;
}

/** Reads a file of a GitHub repo, or lists its tree; tests pass a fake. */
export type GitHubReader = {
  tree(repo: string): Promise<string[]>;
  file(repo: string, path: string): Promise<string>;
};

export function ghReader(): GitHubReader {
  const gh = async (args: string[]) => {
    const p = Bun.spawn(["gh", ...args], { stdout: "pipe", stderr: "pipe" });
    const out = await new Response(p.stdout).text();
    if ((await p.exited) !== 0) throw new Error(`gh ${args.join(" ")} failed`);
    return out;
  };
  return {
    async tree(repo) {
      const j = JSON.parse(await gh(["api", `repos/${repo}/git/trees/HEAD?recursive=1`])) as { tree: { path: string; type: string }[] };
      return j.tree.filter((t) => t.type === "blob").map((t) => t.path);
    },
    async file(repo, path) {
      const j = JSON.parse(await gh(["api", `repos/${repo}/contents/${path}`])) as { content: string };
      return Buffer.from(j.content, "base64").toString("utf8");
    },
  };
}

/** The `owner/name` of a configured collection, given as `owner/name` or a GitHub URL. */
export const repoOf = (s: string) => s.replace(/^https:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/$/, "");

/**
 * Reads each SKILL.md's frontmatter only, and keeps a skill when no own skill or Taxonomy capability
 * matches it by the collision check. The description itself is dropped.
 */
export async function scanExternal(repos: string[], reader: GitHubReader, own: OwnSkill[], taxonomy: Taxonomy | undefined): Promise<ExternalSkill[]> {
  const domainIds = taxonomy?.domains.map((d) => d.id) ?? [];
  const known: OwnSkill[] = [...own, ...(taxonomy?.domains.flatMap((d) => d.capabilities.map((c) => ({ name: c.name, description: `Use when ${c.deliverable}` }))) ?? [])];
  const out: ExternalSkill[] = [];
  for (const entry of repos) {
    const repo = repoOf(entry);
    for (const path of (await reader.tree(repo)).filter((p) => p.endsWith("/SKILL.md"))) {
      const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(await reader.file(repo, path));
      if (!m) continue;
      type Fm = { name?: unknown; description?: unknown } | null;
      let fm: Fm;
      try {
        fm = Bun.YAML.parse(m[1]!) as Fm;
      } catch {
        continue;
      }
      const name = typeof fm?.name === "string" ? fm.name : path.split("/").at(-2)!;
      const description = typeof fm?.description === "string" ? fm.description : "";
      if (!description) continue;
      const terms = triggerTerms(description, domainIds);
      if (ownCollision(terms, known, domainIds)) continue;
      out.push({ name, url: `https://github.com/${repo}/blob/HEAD/${path}`, terms: [...terms], fingerprint: simhash(description) });
    }
  }
  return out;
}

/** External skills as candidates: the terms stand in for the text, so no description is stored. */
export const externalCandidates = (skills: ExternalSkill[]): Incoming[] =>
  skills.map((s) => ({ origin: "external", key: `external:${s.url}`, title: s.name, text: s.terms.join(" "), support: 1, url: s.url }));
