// Writes the plugin as a package that is ready for npm, `lucid-skills`, to dist/npm.
//
//   bun run npm:build
//
// Name aside, everything comes from the plugin's own manifest, so a Release has no second version to set. It publishes nothing. It writes nothing, and names each problem, when something that is needed is missing.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { REPO_ROOT } from "./skills";

export const PACKAGE_NAME = "lucid-skills";
export const PACKAGE_DIR = join(REPO_ROOT, "dist", "npm");
const PLUGIN = "plugins/lucid/";
const LAYERS = "skills/inventory/assets/layers.yaml";
export const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().replace(/\s+$/, "") };
};

const MANIFEST = ".claude-plugin/plugin.json";
const FIELDS = ["version", "description", "license", "author", "homepage", "repository", "keywords"] as const;

type Manifest = Record<(typeof FIELDS)[number], unknown> & { version: string; repository: string };

/** Whether a user needs a file of the plugin: its tests are only for work on Lucid. */
export const ships = (path: string) => !/\.test\.tsx?$/.test(path);

/** Code, an image in Markdown, another link in Markdown, a link definition, and an address in HTML. Code comes first, so nothing in it is a link. */
const ADDRESS = /```[\s\S]*?```|`[^`\n]*`|(!\[[^\]]*\]\()([^)\s]+)|(\]\()([^)\s]+)|(^\[[^\]\n]+\]:\s*)(\S+)|(\b(src|srcset|href)=")([^"]+)/gm;

/** A README whose relative addresses point to the files of one tag on GitHub, because npmjs.com does not hold those files. */
export function absoluteLinks(readme: string, repository: string, tag: string, root = REPO_ROOT): { text: string; missing: string[] } {
  const missing: string[] = [];
  const raw = repository.replace("https://github.com/", "https://raw.githubusercontent.com/");
  const absolute = (address: string, image: boolean) => {
    if (/^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(address)) return address;
    const [path, anchor] = address.replace(/^\.\//, "").split("#") as [string, string?];
    const file = join(root, path);
    if (!existsSync(file)) missing.push(`README.md links to ${path}, which does not exist`);
    else if (image) return `${raw}/${tag}/${path}`;
    else return `${repository}/${statSync(file).isDirectory() ? "tree" : "blob"}/${tag}/${path}${anchor ? `#${anchor}` : ""}`;
    return address;
  };
  const text = readme.replace(ADDRESS, (all, image, imageAt, link, linkAt, definition, definitionAt, html, attribute, htmlAt) => {
    if (image) return image + absolute(imageAt, true);
    if (link) return link + absolute(linkAt, false);
    if (definition) return definition + absolute(definitionAt, false);
    return html ? html + absolute(htmlAt, attribute !== "href") : all;
  });
  return { text, missing };
}

/** Every file of the package by its path, or what is missing. Only files that git tracks count, so nothing local gets in. */
export function npmPackage(root = REPO_ROOT): { files: Map<string, string | Buffer>; problems: string[] } {
  const files = new Map<string, string | Buffer>();
  const problems: string[] = [];
  const read = (path: string, to: string) => {
    if (existsSync(join(root, path))) files.set(to, readFileSync(join(root, path)));
    else problems.push(`${path} is missing`);
  };
  const listed = git(root, "ls-files", "-z", "--", PLUGIN);
  if (!listed.ok) return { files, problems: ["git cannot list the files of the plugin"] };
  const shipped = listed.out.split("\0").filter(Boolean).map((path) => path.slice(PLUGIN.length)).filter(ships);
  for (const path of shipped) read(PLUGIN + path, path);
  for (const path of [MANIFEST, LAYERS]) if (!shipped.includes(path)) problems.push(`${PLUGIN}${path} is missing`);
  const skills = new Set(shipped.filter((path) => path.startsWith("skills/")).map((path) => path.split("/")[1]!));
  if (!skills.size) problems.push(`${PLUGIN}skills holds no skill`);
  for (const skill of skills) if (!shipped.includes(`skills/${skill}/SKILL.md`)) problems.push(`${PLUGIN}skills/${skill}/SKILL.md is missing`);
  read("LICENSE", "LICENSE");
  read("README.md", "README.md");

  const manifest = JSON.parse(files.get(MANIFEST)?.toString() ?? "{}") as Manifest;
  if (files.has(MANIFEST)) problems.push(...FIELDS.filter((field) => !manifest[field]).map((field) => `${PLUGIN}${MANIFEST} has no ${field}`));
  if (problems.length) return { files, problems };

  const { version, description, license, author, homepage, repository, keywords } = manifest;
  const readme = absoluteLinks(files.get("README.md")!.toString(), repository, `v${version}`, root);
  problems.push(...readme.missing);
  files.set("README.md", readme.text);
  files.set("package.json", `${JSON.stringify({
    name: PACKAGE_NAME, version, description, keywords, homepage,
    repository: { type: "git", url: `git+${repository}.git`, directory: PLUGIN.slice(0, -1) },
    license, author,
  }, null, 2)}\n`);
  return { files, problems };
}

if (import.meta.main) {
  const { files, problems } = npmPackage();
  if (problems.length) {
    for (const one of problems) console.error(`error: ${one}`);
    console.error("Nothing is written.");
    process.exit(1);
  }
  rmSync(PACKAGE_DIR, { recursive: true, force: true });
  let size = 0;
  for (const [path, content] of files) {
    const to = join(PACKAGE_DIR, path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, content);
    size += Buffer.byteLength(content);
  }
  const { version } = JSON.parse(files.get("package.json")!.toString()) as { version: string };
  console.log(`dist/npm: ${PACKAGE_NAME} ${version}, ${files.size} files, ${Math.round(size / 1024)} KB`);
}
