import { loadConfig } from "../core/config";

let cached: number | undefined;

/** Characters per token from config (`tokens.charsPerToken`); measured from saved Eval traces (spec section 8.10). */
export function charsPerToken(): number {
  return (cached ??= loadConfig().tokens.charsPerToken);
}

/** The local token estimate for a text (spec section 8.10). A CRLF checkout counts as LF, so every system agrees. */
export function estimateTokens(text: string, cpt: number = charsPerToken()): number {
  return Math.ceil(text.replaceAll("\r\n", "\n").length / cpt);
}
