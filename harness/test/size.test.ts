import { describe, expect, test } from "bun:test";
import { loadConfig } from "../src/core/config";
import { BODY_WARN_TOKENS, FRONT_DOOR_MAX_TOKENS, SIZE_003, hasToc, REFERENCE_TOC_LINES } from "../src/lint/rules/size";
import { charsPerToken, estimateTokens } from "../src/lint/tokens";

describe("token estimate", () => {
  test("uses tokens.charsPerToken from config, rounding up", () => {
    const cpt = loadConfig().tokens.charsPerToken;
    expect(estimateTokens("x".repeat(cpt * 10))).toBe(10);
    expect(estimateTokens("x".repeat(cpt * 10 + 1))).toBe(11);
    expect(estimateTokens("abcdefgh", 2)).toBe(4);
  });

  test("counts a CRLF checkout as LF, so that Windows gives the same size", () => {
    expect(estimateTokens("ab\r\ncd\r\n", 1)).toBe(6);
  });
});

describe("the size limits", () => {
  // Chosen with the measured estimate (spec section 4). A new estimate moves them in characters, so choose again.
  test("in characters, at the measured estimate", () => {
    expect(BODY_WARN_TOKENS * charsPerToken()).toBe(6250);
    expect(FRONT_DOOR_MAX_TOKENS * charsPerToken()).toBe(3000);
  });
});

describe("SIZE-003 fixtures", () => {
  const lines = (text: string) => text.replace(/\n$/, "").split("\n").length;
  const guide = (f: { files: Record<string, string> }) => f.files["references/guide.md"]!;

  test("sit on both sides of the line limit", () => {
    const [atLimit, withHeading, withAnchors] = SIZE_003.fixtures.pass;
    expect(lines(guide(atLimit!))).toBe(REFERENCE_TOC_LINES);
    expect(lines(guide(withHeading!))).toBe(REFERENCE_TOC_LINES + 1);
    expect(lines(guide(withAnchors!))).toBe(REFERENCE_TOC_LINES + 1);
    expect(lines(guide(SIZE_003.fixtures.fail[0]!))).toBe(REFERENCE_TOC_LINES + 1);
  });

  test("hasToc", () => {
    expect(hasToc("# Guide\n\n## Table of contents\n")).toBe(true);
    expect(hasToc("See [a](#a).\n")).toBe(false);
  });
});
