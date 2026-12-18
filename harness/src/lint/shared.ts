/**
 * Shared Files: written once in `shared/<part>/<file>` and vendored by the Harness as a committed copy into
 * `skills/<name>/<part>/<file>`. The copy's first line is a generated-from header in the file's comment syntax.
 */

export const SHARED_DIR = "shared/";
export const SHARED_PARTS = ["references", "scripts", "assets"];

/** Comment syntax by extension; a Shared File must be able to carry the header. */
const COMMENT: Record<string, (s: string) => string> = {
  md: (s) => `<!-- ${s} -->`,
  html: (s) => `<!-- ${s} -->`,
  ts: (s) => `// ${s}`,
  js: (s) => `// ${s}`,
  mjs: (s) => `// ${s}`,
  yaml: (s) => `# ${s}`,
  yml: (s) => `# ${s}`,
  sh: (s) => `# ${s}`,
};

export const extensionOf = (path: string) => /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? "";
export const canCarryHeader = (path: string) => extensionOf(path) in COMMENT;

/** `shared/references/x.md` -> `references/x.md`, the path inside a consumer skill. */
export function partPath(sharedPath: string): string | undefined {
  if (!sharedPath.startsWith(SHARED_DIR)) return undefined;
  const rest = sharedPath.slice(SHARED_DIR.length);
  const [part, ...file] = rest.split("/");
  return part && SHARED_PARTS.includes(part) && file.length > 0 ? rest : undefined;
}

/** The generated-from header line for a copy of this Shared File. */
export function header(sharedPath: string): string {
  const comment = COMMENT[extensionOf(sharedPath)];
  if (!comment) throw new Error(`${sharedPath}: a Shared File needs a type that can carry a comment (${Object.keys(COMMENT).join(", ")})`);
  return comment(`generated-from: ${sharedPath} by \`harness vendor\`. Edit the source, then run \`harness vendor\`.`);
}

const HEADER = /^(?:<!--|\/\/|#) generated-from: (\S+) by `harness vendor`\./;

/** The Shared File a vendored copy names in its first line, if it is one. */
export function vendoredFrom(text: string): string | undefined {
  return HEADER.exec(text.split("\n", 1)[0] ?? "")?.[1];
}

/** Text with LF line ends: a Windows checkout may hold CRLF. */
export const lf = (s: string) => s.replace(/\r\n/g, "\n");

/** The exact text of a vendored copy: the header, then the source. */
export function vendoredText(sharedPath: string, source: string): string {
  return `${header(sharedPath)}\n${lf(source)}`;
}

/** True when the copy matches its source byte for byte, line endings aside. */
export const inSync = (sharedPath: string, source: string, copy: string) => lf(copy) === vendoredText(sharedPath, source);
