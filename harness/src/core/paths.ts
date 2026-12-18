import { join } from "node:path";

/** Repo root: the folder that holds harness/. */
export const REPO_ROOT = join(import.meta.dir, "..", "..", "..");

/** Plugin root: the only folder an install receives (ADR 0006). */
export const PLUGIN_ROOT = join(REPO_ROOT, "plugins", "lucid");

/** One folder per skill: skills/<name>/. */
export const SKILLS_DIR = join(PLUGIN_ROOT, "skills");

/** SKILLS_DIR as a forward-slash prefix of repo-relative paths. */
export const SKILLS_PREFIX = "plugins/lucid/skills/";

/** The Glossary: the single source of meaning (GLOSSARY.md). */
export const GLOSSARY_FILE = join(REPO_ROOT, "GLOSSARY.md");

/** The Taxonomy: Domains, capabilities and the closed verb list (taxonomy.yaml). */
export const TAXONOMY_FILE = join(REPO_ROOT, "taxonomy.yaml");
export const LAYERS_FILE = join(REPO_ROOT, "layers.yaml");
