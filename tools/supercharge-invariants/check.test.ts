import { expect, test } from "bun:test";
import { extractInvariants, findMissing } from "./check.ts";

const old = `---
name: x
description: front matter \`ignored\`
---
# X
See [the spec](docs/spec.md) and \`lucid:thinking\`.
Read references/tests.md first.
\`\`\`
\`not-a-span\`
\`\`\`
`;

test("extracts links, paths and backticked names", () => {
  const inv = extractInvariants(old);
  expect(inv.links).toContain("docs/spec.md");
  expect(inv.names).toContain("lucid:thinking");
  expect(inv.paths).toContain("references/tests.md");
  expect(inv.names).not.toContain("ignored");
  expect(inv.names).not.toContain("not-a-span");
});

test("nothing missing when the new body keeps everything", () => {
  expect(findMissing(old, old + "\nmore\n")).toEqual([]);
});

test("reports a deleted link", () => {
  const now = old.replace("[the spec](docs/spec.md)", "the spec");
  const missing = findMissing(old, now);
  expect(missing).toContain("link: docs/spec.md");
});

test("reports a deleted backticked name and path", () => {
  const now = old.replace("`lucid:thinking`", "it").replace("references/tests.md", "it");
  expect(findMissing(old, now)).toEqual([
    "name: lucid:thinking",
    "path: references/tests.md",
  ]);
});

test("reports a path dropped from a fenced code block", () => {
  const old = "Run it:\n\n```bash\nbun scripts/build.ts\n```\n";
  const neu = "Run it:\n\n```bash\nbun run build\n```\n";
  expect(findMissing(old, neu)).toEqual(["path: scripts/build.ts"]);
});

test("strips frontmatter with CRLF line endings", () => {
  const text = "---\r\nname: `fm-name`\r\n---\r\nBody with `body-name`.\r\n";
  expect(extractInvariants(text).names).toEqual(["body-name"]);
});
