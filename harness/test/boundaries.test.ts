import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const CORE = join(SRC, "core");

/** The relative paths that a file imports or re-exports, type-only ones too. */
const relativeImports = (text: string) => [...text.matchAll(/(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*["'](\.[^"']*)["']/g)].map((m) => m[1]!);

test("the import scan sees every form", () => {
  const text = `import { a } from "../a";\nimport type { B } from '../b';\nimport {\n  c,\n} from "../c";\nexport * from "../d";\nimport "../e";\nawait import("../f");\nimport { g } from "node:path";`;
  expect(relativeImports(text)).toEqual(["../a", "../b", "../c", "../d", "../e", "../f"]);
});

test("core imports from no other Harness folder", () => {
  const files = readdirSync(CORE, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(0);
  const outside = files.flatMap((f) => {
    const file = join(CORE, f);
    return relativeImports(readFileSync(file, "utf8"))
      .filter((spec) => {
        const target = relative(SRC, resolve(dirname(file), spec)).split(sep);
        return target[0] !== ".." && target[0] !== "core";
      })
      .map((spec) => `core/${f.split(sep).join("/")}: ${spec}`);
  });
  expect(outside).toEqual([]);
});
