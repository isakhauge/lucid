import { join } from "node:path";

/** Repo root: the folder that holds harness/. */
export const REPO_ROOT = join(import.meta.dir, "..", "..", "..");

/** Plugin root: the only folder an install receives (ADR 0006). */
export const PLUGIN_ROOT = join(REPO_ROOT, "plugins", "isakhauge-skills");

/** One folder per skill: skills/<name>/. */
export const SKILLS_DIR = join(PLUGIN_ROOT, "skills");
