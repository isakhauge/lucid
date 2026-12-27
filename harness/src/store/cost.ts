import type { Database } from "bun:sqlite";
import type { Prices } from "../core/config";

/** The tokens of one or more replies. `inputTokens` holds all input: new, written to the cache and read from it. */
export interface Usage {
  inputTokens: number;
  /** Written to the cache for 5 minutes. */
  cacheWrite5mTokens: number;
  /** Written to the cache for 1 hour. */
  cacheWrite1hTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

export const noUsage = (): Usage => ({ inputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0, outputTokens: 0 });

export const USAGE_KEYS = Object.keys(noUsage()) as (keyof Usage)[];

/** What the tokens cost, or undefined when the model is not known or has no price. No tokens cost nothing on any model. */
export function costUsd(prices: Prices, model: string | null | undefined, u: Usage): number | undefined {
  if (u.inputTokens + u.outputTokens === 0) return 0;
  const p = model && Object.hasOwn(prices, model) ? prices[model] : undefined;
  if (!p) return undefined;
  const fresh = u.inputTokens - u.cacheWrite5mTokens - u.cacheWrite1hTokens - u.cacheReadTokens;
  return (fresh * p.input + u.cacheWrite5mTokens * p.cacheWrite5m + u.cacheWrite1hTokens * p.cacheWrite1h + u.cacheReadTokens * p.cacheRead + u.outputTokens * p.output) / 1e6;
}

/** The columns of a table that hold a `Usage`, as its fields. */
export const USAGE_COLUMNS =
  "input_tokens AS inputTokens, COALESCE(cache_write_5m_tokens, 0) AS cacheWrite5mTokens, COALESCE(cache_write_1h_tokens, 0) AS cacheWrite1hTokens, COALESCE(cache_read_tokens, 0) AS cacheReadTokens, output_tokens AS outputTokens";

export interface PriceCheck {
  model: string;
  /** Claude Code's cost records with this model. */
  records: number;
  /** Records whose cost is within 1% of what the config's price gives. Missing, like the sums, when the config has no price. */
  agree?: number;
  claudeUsd?: number;
  configUsd?: number;
}

/**
 * Compares the prices in the config with the cost that Claude Code itself recorded for the same tokens. A record with web
 * searches is left out, because their price is in its cost and is no token price.
 */
export function checkPrices(db: Database, prices: Prices): PriceCheck[] {
  const rows = db.query(`SELECT model, cost_usd AS usd, ${USAGE_COLUMNS} FROM session_model_costs WHERE web_searches = 0 AND cost_usd > 0 ORDER BY model`).all() as (Usage & { model: string; usd: number })[];
  const out = new Map<string, PriceCheck>();
  for (const r of rows) {
    const c = out.get(r.model) ?? { model: r.model, records: 0 };
    out.set(r.model, c);
    c.records++;
    const usd = costUsd(prices, r.model, r);
    if (usd === undefined) continue;
    c.agree = (c.agree ?? 0) + (Math.abs(usd / r.usd - 1) <= 0.01 ? 1 : 0);
    c.claudeUsd = (c.claudeUsd ?? 0) + r.usd;
    c.configUsd = (c.configUsd ?? 0) + usd;
  }
  return [...out.values()];
}

/** A price is wrong when fewer of its records than this agree. A few never do: Claude Code can miss a price itself. */
const AGREE_SHARE = 0.9;

export function formatPrices(checks: PriceCheck[]): string {
  const priced = checks.filter((c) => c.agree !== undefined);
  const none = checks.filter((c) => c.agree === undefined).map((c) => c.model);
  const wrong = priced.filter((c) => c.agree! < c.records * AGREE_SHARE);
  const sum = (f: (c: PriceCheck) => number) => priced.reduce((n, c) => n + f(c), 0);
  return [
    `Prices: ${sum((c) => c.agree!)} of ${sum((c) => c.records)} cost record(s) agree with Claude Code.`,
    ...wrong.map((c) => `Correct the price of ${c.model} in harness/config.json: it gives $${c.configUsd!.toFixed(2)} where Claude Code says $${c.claudeUsd!.toFixed(2)}.`),
    ...(none.length ? [`No price in harness/config.json for ${none.join(", ")}.`] : []),
  ].join(" ");
}
