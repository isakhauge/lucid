import { homedir } from "node:os";
import { join } from "node:path";

/** The pinned embedding model: id and revision come from config, so scores stay comparable over time. */
export interface EmbeddingConfig {
  package: string;
  model: string;
  revision: string;
}

export const MODEL_CACHE = join(homedir(), ".skills-harness", "models");

/** Removes Domain ids, so two skills do not look alike only because they share a Domain. */
export function withoutDomainTerms(text: string, domainIds: string[]): string {
  return domainIds.reduce((t, id) => t.replace(new RegExp(`\\b${id}\\b`, "gi"), " "), text).replace(/\s+/g, " ").trim();
}

type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;

/**
 * Embeds texts with the pinned model, from the local cache only. With `download`, it fetches the pinned
 * revision into the cache first. Returns undefined, with a reason, when the package or the cached model is missing.
 */
export async function embed(texts: string[], cfg: EmbeddingConfig, download = false): Promise<{ vectors?: number[][]; reason?: string }> {
  let lib: { pipeline: (task: string, model: string, opts: object) => Promise<Extractor>; env: Record<string, unknown> };
  try {
    lib = (await import(cfg.package.replace(/@[^@/]+$/, ""))) as typeof lib;
  } catch {
    return { reason: `the embedding package is not installed; run \`bun add --cwd harness --no-save ${cfg.package}\`` };
  }
  lib.env.cacheDir = MODEL_CACHE;
  lib.env.allowRemoteModels = download;
  try {
    const extract = await lib.pipeline("feature-extraction", cfg.model, { revision: cfg.revision, dtype: "q8" });
    const out = await extract(texts, { pooling: "mean", normalize: true });
    return { vectors: out.tolist() };
  } catch (err) {
    return { reason: `the pinned model is not cached (${(err as Error).message.split("\n")[0]}); run \`harness collisions --similarity --download\` once` };
  }
}

/** Cosine similarity of two normalized vectors. */
export const cosine = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
