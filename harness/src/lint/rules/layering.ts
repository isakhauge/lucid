import { CATALOG_FILE, CATALOG_SKILL, catalogRequires, catalogText } from "../catalog";
import { defineRule, type CorpusViolation } from "../registry";
import { lf } from "../shared";
import type { Skill } from "../skill";
import { LAYERS_PATH, TAXONOMY_PATH, type Taxonomy } from "../taxonomy";
import { delegatedBy, files, frontDoor, skillMd, VALID, VALID_METADATA, withFm, type Frontmatter } from "./fixture";
import { PLUGIN, referenced } from "./req";
import { domainOf, fm, isFrontDoor, status, violation } from "./util";

/** A fixture Layer Registry: `base` at Layer 0, `mid` and `side` at Layer 1, `top` at Layer 2, and a planned `idea`. */
const LAYERS = `- id: base
  layer: 0
  concern: The foundation.
  status: active
- id: mid
  layer: 1
  concern: The middle.
  status: active
- id: side
  layer: 1
  concern: Beside the middle.
  status: active
- id: top
  layer: 2
  concern: The apex.
  status: active
- id: idea
  layer: 3
  concern: Not built yet.
  status: planned
`;

/** A fixture skill at skills/<name>/: a Front Door when the name has no hyphen, else an Internal Skill. */
function skillAt(name: string, body = "1. Do the job.\n", extra: Frontmatter = {}) {
  const sd = name.split("-")[0]!;
  const base = name.includes("-") ? { ...VALID, name, description: `Drafts a part. ${delegatedBy(sd)}` } : frontDoor(sd);
  const refs = [...body.matchAll(new RegExp(`${PLUGIN}:([a-z0-9-]+)`, "g"))].map((m) => `${PLUGIN}:${m[1]}`);
  const metadata = refs.length > 0 ? { ...VALID_METADATA, requires: [...new Set(refs)].join(" ") } : VALID_METADATA;
  return { [`skills/${name}/SKILL.md`]: skillMd({ ...base, metadata, ...extra }, body) };
}

/** Every Skill Domain's Front Door and one Internal Skill it Delegates to, so other rules stay quiet. */
const PLUGIN_FILES = {
  [LAYERS_PATH]: LAYERS,
  [TAXONOMY_PATH]: "capabilities: {}\nverbs:\n  check: { meaning: measure a part }\n",
  ...skillAt("base", `1. Delegate to \`${PLUGIN}:base-check-part\`.\n`),
  ...skillAt("base-check-part"),
  ...skillAt("mid", `1. Delegate to \`${PLUGIN}:mid-check-part\`.\n`),
  ...skillAt("mid-check-part"),
  ...skillAt("side", "1. Route.\n"),
  ...skillAt("top", "1. Route.\n"),
};

/** A Skill Domain whose id is also a program. */
const GIT_FILES = {
  [LAYERS_PATH]: `${LAYERS}- id: git\n  layer: 1\n  concern: Version control.\n  status: active\n`,
  ...skillAt("git", `1. Delegate to \`${PLUGIN}:git-check-part\`.\n`),
  ...skillAt("git-check-part", "1. Run `git diff`.\n"),
};

const layerOf = (t: Taxonomy, sd: string) => t.domains.find((d) => d.id === sd)?.layer;

/** Runs a check over every skill's `lucid:<name>` references to skills that exist. */
function eachReference(check: (from: Skill, to: Skill, t: Taxonomy) => string | undefined) {
  return (c: { skills: Skill[]; taxonomy?: Taxonomy }): CorpusViolation[] => {
    const t = c.taxonomy;
    if (!t) return [];
    const byName = new Map(c.skills.map((s) => [s.name, s]));
    const out: CorpusViolation[] = [];
    for (const from of c.skills)
      for (const [name, file] of referenced(from)) {
        const to = byName.get(name);
        const message = to && check(from, to, t);
        if (message) out.push({ skill: from.name, file, message });
      }
    return out;
  };
}

export const FD_001 = defineRule({
  id: "FD-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Every Skill Domain in `layers.yaml` that is not planned or retired has exactly one Front Door: a skill named with its id.",
  rationale:
    "Users see only Front Doors; one per Skill Domain keeps the menu short and gives each Skill Domain one public interface that its Internal Skills can change behind (spec section 5.1, ADR 0007).",
  fixtures: {
    pass: [{ note: "each active Skill Domain has its Front Door", files: PLUGIN_FILES }],
    fail: [{ note: "an active Skill Domain without one", files: Object.fromEntries(Object.entries(PLUGIN_FILES).filter(([p]) => p !== "skills/top/SKILL.md")) }],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const names = new Set(c.skills.map((s) => s.name));
    return (c.taxonomy?.domains ?? [])
      .filter((d) => d.status === "active" && !names.has(d.id))
      .map((d) => ({ skill: "", file: LAYERS_PATH, message: `Skill Domain \`${d.id}\` has no Front Door; add the skill \`${d.id}\`` }));
  },
});

export const FD_002 = defineRule({
  id: "FD-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A Front Door sets none of `disable-model-invocation: true`, `user-invocable: false` or `context: fork`.",
  rationale:
    "A user starts a Front Door, so it stays in the menu; skills of higher Layers Delegate to it, which `disable-model-invocation` would block; and it may ask the user to clarify, which a forked subagent cannot (ADR 0007).",
  fixtures: {
    pass: [{ note: "none set", files: files(frontDoor("fixture")) }],
    fail: [
      { note: "disable-model-invocation", files: files({ ...frontDoor("fixture"), "disable-model-invocation": true }) },
      { note: "user-invocable: false", files: files({ ...frontDoor("fixture"), "user-invocable": false }) },
      { note: "context: fork", files: files({ ...frontDoor("fixture"), context: "fork" }) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f || !isFrontDoor(skill)) return [];
    const out = [];
    if (f["disable-model-invocation"] === true) out.push(violation("a Front Door does not set `disable-model-invocation: true`: it blocks Delegation from higher Layers"));
    if (f["user-invocable"] === false) out.push(violation("a Front Door does not set `user-invocable: false`: users start it"));
    if (f.context === "fork") out.push(violation("a Front Door does not set `context: fork`: a forked subagent cannot ask the user to clarify"));
    return out;
  },
});

export const INT_001 = defineRule({
  id: "INT-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An Internal Skill sets `user-invocable: false` and does not set `disable-model-invocation: true`.",
  rationale:
    "Users reach an Internal Skill only through its Front Door, so it stays out of the menu; `disable-model-invocation` would block the Skill tool, and with it Delegation (ADR 0007).",
  fixtures: {
    pass: [
      { note: "user-invocable: false", files: files() },
      { note: "Front Doors are exempt", files: files(frontDoor("fixture")) },
    ],
    fail: [
      { note: "user-invocable not set", files: files(withFm({ "user-invocable": undefined })) },
      { note: "disable-model-invocation", files: files(withFm({ "disable-model-invocation": true })) },
    ],
  },
  check(skill) {
    const f = fm(skill);
    if (!f || isFrontDoor(skill)) return [];
    const out = [];
    if (f["user-invocable"] !== false) out.push(violation("an Internal Skill sets `user-invocable: false`"));
    if (f["disable-model-invocation"] === true) out.push(violation("an Internal Skill does not set `disable-model-invocation: true`: it blocks Delegation"));
    return out;
  },
});

export const INT_002 = defineRule({
  id: "INT-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "An active Internal Skill is Delegated to by at least one skill of its own Skill Domain, which names it as `lucid:<name>`.",
  rationale: "Nothing else may reach an Internal Skill (DL-001), so one that no skill of its Skill Domain names is dead and is retired (spec section 5.1).",
  fixtures: {
    pass: [{ note: "its Front Door Delegates to it", files: PLUGIN_FILES }],
    fail: [{ note: "nothing names it", files: { ...PLUGIN_FILES, ...skillAt("base-draft-part") } }],
  },
  checkCorpus(c) {
    if (c.partial) return [];
    const named = new Map<string, Set<string>>(); // target -> Skill Domains that name it
    for (const s of c.skills) for (const name of referenced(s).keys()) named.set(name, new Set([...(named.get(name) ?? []), domainOf(s)]));
    return c.skills
      .filter((s) => s.frontmatter && !isFrontDoor(s) && status(s) === "active" && !named.get(s.name)?.has(domainOf(s)))
      .map((s) => ({ skill: s.name, file: "SKILL.md", message: `no skill of \`${domainOf(s)}\` Delegates to it; name it as \`${PLUGIN}:${s.name}\` in its Front Door, or retire it` }));
  },
});

export const DL_001 = defineRule({
  id: "DL-001",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill never References or Delegates to an Internal Skill of another Skill Domain; cross-Skill-Domain work enters through that Skill Domain's Front Door.",
  rationale: "A Skill Domain's Front Door is its public interface, so its Internal Skills can be split, merged or renamed without touching other Skill Domains (ADR 0008).",
  fixtures: {
    pass: [{ note: "the other Skill Domain's Front Door", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } }],
    fail: [{ note: "another Skill Domain's Internal Skill", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid-check-part\`.\n`) } }],
  },
  checkCorpus: eachReference((from, to) =>
    domainOf(from) !== domainOf(to) && !isFrontDoor(to)
      ? `references \`${PLUGIN}:${to.name}\`, an Internal Skill of \`${domainOf(to)}\`; go through \`${PLUGIN}:${domainOf(to)}\``
      : undefined,
  ),
});

export const DL_002 = defineRule({
  id: "DL-002",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill References or Delegates to another Skill Domain only when that Skill Domain's Layer is lower than its own.",
  rationale:
    "Dependencies point downward. With no same-Layer or upward link, the Layers are a topological order of the Delegation graph: no cycle can form, and each link is checked by comparing two numbers (ADR 0008).",
  fixtures: {
    pass: [{ note: "a lower Layer", files: { ...PLUGIN_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } }],
    fail: [
      { note: "the same Layer", files: { ...PLUGIN_FILES, ...skillAt("side", `1. Delegate to \`${PLUGIN}:mid\`.\n`) } },
      { note: "a higher Layer", files: { ...PLUGIN_FILES, ...skillAt("base", `1. Delegate to \`${PLUGIN}:base-check-part\`, then \`${PLUGIN}:top\`.\n`) } },
    ],
  },
  checkCorpus: eachReference((from, to, t) => {
    const [a, b] = [domainOf(from), domainOf(to)];
    const [la, lb] = [layerOf(t, a), layerOf(t, b)];
    if (a === b || la === undefined || lb === undefined || lb < la) return undefined;
    return `references \`${PLUGIN}:${to.name}\` at Layer ${lb}, not below its own Layer ${la}; move one of the two Skill Domains to another Layer`;
  }),
});

/** Backticked spans and slash commands in a skill's prose: where a bare skill name would be a reference. */
const CODE_SPAN = /`([^`\n]+)`/g;
const SLASH = /(?<![\w:./-])\/([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w/-])/g;

/** Skill names that are also a program: `git diff` in a code span is a shell command, and `git` alone is still a bare name. */
const PROGRAMS = new Set(["git"]);

export const DL_003 = defineRule({
  id: "DL-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: "A skill names another skill of the Plugin by its Qualified Name, `lucid:<name>`, never by the bare name. A shell command such as `git diff` is not a name.",
  rationale: "A bare name such as `git` can collide with skills of other plugins or the user's own; the Qualified Name is unambiguous, and it is what the Linter checks (ADR 0008).",
  fixtures: {
    pass: [
      { note: "Qualified Names", files: PLUGIN_FILES },
      { note: "a shell command whose program shares a skill's name", files: { ...PLUGIN_FILES, ...GIT_FILES } },
    ],
    fail: [
      { note: "a bare name in code", files: { ...PLUGIN_FILES, ...skillAt("top", "1. Delegate to `mid`.\n") } },
      { note: "a bare slash command", files: { ...PLUGIN_FILES, ...skillAt("top", "1. Run /mid on it.\n") } },
      { note: "a bare name that is also a program", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Delegate to `git`.\n") } },
    ],
  },
  checkCorpus(c) {
    const names = new Set(c.skills.map((s) => s.name));
    const out: CorpusViolation[] = [];
    for (const s of c.skills) {
      const texts: [string, string][] = [["SKILL.md", s.body], ...[...s.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
      for (const [file, text] of texts) {
        const bare = new Set<string>();
        for (const m of text.matchAll(CODE_SPAN)) {
          const [first, ...args] = m[1]!.trim().split(/\s+/);
          const token = first!.replace(/^\//, "");
          if (PROGRAMS.has(first!) && args.length > 0) continue;
          if (names.has(token)) bare.add(token);
        }
        for (const m of text.replace(CODE_SPAN, "").matchAll(SLASH)) if (names.has(m[1]!)) bare.add(m[1]!);
        bare.delete(s.name);
        for (const name of bare) out.push({ skill: s.name, file, message: `names \`${name}\` bare; write \`${PLUGIN}:${name}\`` });
      }
    }
    return out;
  },
});

/** Programs that only the git Skill Domain runs: git itself, and the tools of its hosts. */
const GIT_PROGRAMS = new Set(["git", "gh", "glab"]);
const GIT_DOMAIN = "git";

/** The commands of the lines inside fenced code blocks: each part of a line that a shell would run on its own. */
function fencedCommands(text: string): string[] {
  const out: string[] = [];
  let fence: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    // A fence may sit in a list item or a quote.
    const line = raw.replace(/^[\s>]*/, "");
    const mark = /^(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence === undefined) {
      if (mark && !(mark[1]!.startsWith("`") && mark[2]!.includes("`"))) fence = mark[1];
    } else if (mark && mark[1]!.startsWith(fence) && mark[2]!.trim() === "") fence = undefined;
    else if (!line.startsWith("#")) out.push(...line.replace(/^\$\s+/, "").split(/&&|\|\|?|;|\$\(/).map((c) => c.trim()));
  }
  return out;
}

export const DL_004 = defineRule({
  id: "DL-004",
  severity: "error",
  profiles: ["claude-code"],
  statement: "Only skills of the `git` Skill Domain give a git command, or one of a git host's tool, in inline code or in a fenced code block; every other skill Delegates to `lucid:git`.",
  rationale:
    "Git work that is written down in one place follows one set of safety rules: no lost work, no forced push, no skipped hook. A copy in another Skill Domain would drift from them (ADR 0010).",
  fixtures: {
    pass: [
      { note: "a git command in the git Skill Domain", files: { ...PLUGIN_FILES, ...GIT_FILES } },
      { note: "another skill that Delegates", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", `1. Delegate to \`${PLUGIN}:git\`.\n`) } },
      { note: "a fenced code block with no git command", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n```sh\n# git is not needed\nbun test\n```\n") } },
    ],
    fail: [
      { note: "a git command in a fenced code block", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n   ```sh\n   git push --force\n   ```\n") } },
      { note: "a git command after another in a fenced line", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run this:\n\n~~~\n$ cd repo && git commit -am wip\n~~~\n") } },
      { note: "a git command in another Skill Domain", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run `git log --name-only`.\n") } },
      { note: "a command of a host's tool", files: { ...PLUGIN_FILES, ...GIT_FILES, ...skillAt("top", "1. Run `gh pr create`.\n") } },
    ],
  },
  checkCorpus(c) {
    const out: CorpusViolation[] = [];
    for (const s of c.skills) {
      if (domainOf(s) === GIT_DOMAIN) continue;
      const texts: [string, string][] = [["SKILL.md", s.body], ...[...s.files].filter(([p]) => p !== "SKILL.md" && p.endsWith(".md") && !p.startsWith("evals/"))];
      for (const [file, text] of texts)
        for (const command of [...[...text.matchAll(CODE_SPAN)].map((m) => m[1]!), ...fencedCommands(text)]) {
          const [first, ...args] = command.trim().split(/\s+/);
          if (GIT_PROGRAMS.has(first!) && args.length > 0) out.push({ skill: s.name, file, message: `gives the command \`${command}\`; Delegate to \`${PLUGIN}:${GIT_DOMAIN}\`` });
        }
    }
    return out;
  },
});

export const FD_003 = defineRule({
  id: "FD-003",
  severity: "error",
  profiles: ["claude-code"],
  statement: `\`${CATALOG_SKILL}/${CATALOG_FILE}\` lists every active Front Door but ask's own, as \`harness catalog\` writes it, and the skill's \`metadata.requires\` names each of them.`,
  rationale:
    "The skill listing drops rarely used descriptions when it runs over budget, so the ask Skill Domain reads its own generated copy; a hand edit or a stale copy would suggest Front Doors that no longer match (ADR 0008).",
  fixtures: {
    pass: [
      { note: "no catalog skill", files: PLUGIN_FILES },
      { note: "an up-to-date catalog", files: withCatalog(PLUGIN_FILES, true) },
      { note: "an up-to-date catalog in a CRLF checkout", files: withCrlfCatalog(PLUGIN_FILES) },
    ],
    fail: [{ note: "a stale catalog", files: withCatalog(PLUGIN_FILES, false) }],
  },
  checkCorpus(c) {
    const skill = c.skills.find((s) => s.name === CATALOG_SKILL);
    if (!skill) return [];
    const out: CorpusViolation[] = [];
    if (lf(skill.files.get(CATALOG_FILE) ?? "") !== catalogText(c.skills)) out.push({ skill: CATALOG_SKILL, file: CATALOG_FILE, message: "the Front Door catalog is stale or edited by hand; run `harness catalog`" });
    const has = new Set(String((fm(skill)?.metadata as Record<string, unknown> | undefined)?.requires ?? "").split(/\s+/));
    const missing = catalogRequires(c.skills).split(" ").filter((r) => r !== "" && !has.has(r));
    if (missing.length > 0) out.push({ skill: CATALOG_SKILL, file: "SKILL.md", message: `\`metadata.requires\` misses ${missing.join(", ")}; run \`harness catalog\`` });
    return out;
  },
});

/** The fixture Plugin with an ask Skill Domain whose catalog is current or stale. */
function withCatalog(base: Record<string, string>, current: boolean): Record<string, string> {
  const doors = ["base", "mid", "side", "top"];
  const corpusSkills = doors.map((d) => ({ name: d, frontmatter: { ...frontDoor(d), metadata: { ...VALID_METADATA, status: "active" } }, files: new Map(), body: "" }));
  const text = catalogText(corpusSkills as unknown as Skill[]);
  const requires = doors.map((d) => `${PLUGIN}:${d}`).join(" ");
  return {
    ...base,
    [LAYERS_PATH]: `${base[LAYERS_PATH]}- id: ask\n  layer: 9\n  concern: Suggests.\n  status: active\n`,
    ...skillAt("ask", `1. Delegate to \`${PLUGIN}:${CATALOG_SKILL}\`.\n`),
    [`skills/${CATALOG_SKILL}/SKILL.md`]: skillMd({ ...VALID, name: CATALOG_SKILL, description: `Suggests skills. ${delegatedBy("ask")}`, metadata: { ...VALID_METADATA, requires } }, "1. Read the catalog.\n"),
    [`skills/${CATALOG_SKILL}/${CATALOG_FILE}`]: current ? text : text.replace("- `lucid:top`", "- `lucid:gone`"),
  };
}

/** The current catalog as a Windows checkout holds it. */
function withCrlfCatalog(base: Record<string, string>): Record<string, string> {
  const files = withCatalog(base, true);
  const path = `skills/${CATALOG_SKILL}/${CATALOG_FILE}`;
  return { ...files, [path]: files[path]!.replace(/\n/g, "\r\n") };
}
