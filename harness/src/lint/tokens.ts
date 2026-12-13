import { loadConfig } from "../core/config";

let cached: number | undefined;

/** Characters per token from config (`tokens.charsPerToken`); the nightly pass recalibrates it against count_tokens. */
export function charsPerToken(): number {
  return (cached ??= loadConfig().tokens.charsPerToken);
}

/** The calibrated local token estimate for a text (spec section 8.10). */
export function estimateTokens(text: string, cpt: number = charsPerToken()): number {
  return Math.ceil(text.length / cpt);
}
