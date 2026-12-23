import { afterAll, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { suite } from "../../plugins/lucid/skills/inventory-map-skills/scripts/suite";
import { PLUGIN_ROOT, REPO_ROOT } from "../src/core/paths";
import { absoluteLinks, npmPackage } from "../src/release/npm";
import { git } from "../src/release/plan";

const tmp: string[] = [];
afterAll(() => tmp.forEach((d) => rmSync(d, { recursive: true, force: true })));
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "lucid-npm-"));
  tmp.push(dir);
  return dir;
};

const { files, problems } = npmPackage();
const manifest = JSON.parse(readFileSync(join(PLUGIN_ROOT, ".claude-plugin", "plugin.json"), "utf8"));
const tracked = git(PLUGIN_ROOT, "ls-files").out.split("\n");

test("package.json takes its facts from the plugin's manifest, and has no dependencies or scripts", () => {
  expect(problems).toEqual([]);
  const { version, description, license, author, homepage, keywords } = manifest;
  expect(JSON.parse(files.get("package.json")!.toString())).toEqual({
    name: "lucid-skills", version, description, license, author, homepage, keywords,
    repository: { type: "git", url: "git+https://github.com/isakhauge/lucid.git", directory: "plugins/lucid" },
  });
});

test("the package holds the whole plugin except its Evals and tests, with the license and the README", () => {
  const left = tracked.filter((path) => !files.has(path));
  expect(left.filter((path) => !/(^|\/)evals\/|\.test\.tsx?$/.test(path))).toEqual([]);
  expect([...files.keys()].filter((path) => /(^|\/)evals\/|\.test\./.test(path))).toEqual([]);
  expect([...files.keys()].filter((path) => !tracked.includes(path)).sort()).toEqual(["LICENSE", "README.md", "package.json"]);
});

test("no script in the package imports a file that is left out", () => {
  const absent = [...files].filter(([path]) => /\.tsx?$/.test(path)).flatMap(([path, content]) =>
    [...content.toString().matchAll(/^(?:import|export) .*from ['"](\.[^'"]+)['"]/gm)]
      .map((match) => join(dirname(path), match[1]!).replaceAll("\\", "/"))
      .filter((to) => !["", ".ts", ".tsx"].some((end) => files.has(to + end))));
  expect(absent).toEqual([]);
});

test("the skill map of the package is the skill map of the plugin", () => {
  const dir = folder();
  for (const [path, content] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  expect(suite(dir)).toEqual(suite(PLUGIN_ROOT));
});

test("the packaged README has no relative address left", () => {
  const readme = files.get("README.md")!.toString().replace(/```[\s\S]*?```/g, "");
  const addresses = [...readme.matchAll(/\]\(([^)\s]+)|\b(?:src|srcset|href)="([^"]+)/g)].map((match) => match[1] ?? match[2]!);
  expect(addresses.length).toBeGreaterThan(40);
  expect(addresses.filter((address) => !/^(https:\/\/|#)/.test(address))).toEqual([]);
});

test("links go to the tag on GitHub, images to its raw files, and code stays as it is", () => {
  const convert = (text: string) => absoluteLinks(text, "https://github.com/a/b", "v1.2.3");
  const page = "https://github.com/a/b", raw = "https://raw.githubusercontent.com/a/b/v1.2.3";
  expect(convert("[a](docs/spec.md#x) [b](docs/adr/) [c](#here) [d](https://e.f) [![g](README.md)](LICENSE) `[h](i)`").text).toBe(
    `[a](${page}/blob/v1.2.3/docs/spec.md#x) [b](${page}/tree/v1.2.3/docs/adr/) [c](#here) [d](https://e.f) [![g](${raw}/README.md)](${page}/blob/v1.2.3/LICENSE) \`[h](i)\``);
  expect(convert('<source srcset="README.md"><img src="./README.md"><a href="LICENSE">').text).toBe(
    `<source srcset="${raw}/README.md"><img src="${raw}/README.md"><a href="${page}/blob/v1.2.3/LICENSE">`);
  expect(convert("[a](gone.md)").missing).toEqual(["README.md links to gone.md, which does not exist"]);
});

test("each missing thing is named", () => {
  const root = folder();
  mkdirSync(join(root, "plugins"));
  cpSync(join(REPO_ROOT, "README.md"), join(root, "README.md"));
  for (const path of [".claude-plugin/plugin.json", "skills/ask/notes.md"]) {
    mkdirSync(dirname(join(root, "plugins/lucid", path)), { recursive: true });
    writeFileSync(join(root, "plugins/lucid", path), JSON.stringify({ ...manifest, version: undefined }));
  }
  expect(git(root, "init", "-q").ok && git(root, "add", "-A").ok).toBe(true);
  expect(npmPackage(root).problems).toEqual([
    "plugins/lucid/hooks/hooks.json is missing", "plugins/lucid/layers.yaml is missing", "plugins/lucid/skills/ask/SKILL.md is missing",
    "LICENSE is missing", "plugins/lucid/.claude-plugin/plugin.json has no version",
  ]);
});
