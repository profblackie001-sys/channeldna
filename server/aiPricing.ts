/**
 * AI price table for cost ESTIMATES (Phase 3 measurement).
 *
 * These are estimates for margin visibility, not invoices. Update them when
 * provider pricing changes, or override at runtime without a deploy via
 * AI_PRICE_OVERRIDES_JSON, e.g.:
 *   {"mistralai/mistral-large-2512":{"inputPer1M":2,"outputPer1M":6},
 *    "gemini":{"inputPer1M":0.3,"outputPer1M":2.5}}
 * Keys are matched exactly against the model first, then as a substring
 * pattern (longest match wins), then provider name, then DEFAULT_PRICE.
 * Prices are USD per 1,000,000 tokens.
 */

export interface ModelPrice {
  inputPer1M: number;
  outputPer1M: number;
}

export const AI_PRICE_TABLE: Record<string, ModelPrice> = {
  // Free tiers genuinely cost $0 at the provider (quota-limited instead).
  'openrouter/free': { inputPer1M: 0, outputPer1M: 0 },
  ':free': { inputPer1M: 0, outputPer1M: 0 },
  // xKiro default model (Mistral Large class pricing, estimate).
  'mistralai/mistral-large': { inputPer1M: 2.0, outputPer1M: 6.0 },
  'mistral': { inputPer1M: 0.5, outputPer1M: 1.5 },
  // Gemini Flash-class estimate; 'gemini-4-hydrogen' is an internal alias,
  // so price it like a current Flash model until real billing says otherwise.
  'gemini': { inputPer1M: 0.3, outputPer1M: 2.5 },
  'gpt-4o-mini': { inputPer1M: 0.15, outputPer1M: 0.6 },
  'gpt-4o': { inputPer1M: 2.5, outputPer1M: 10.0 },
  'claude': { inputPer1M: 3.0, outputPer1M: 15.0 },
};

export const DEFAULT_PRICE: ModelPrice = { inputPer1M: 1.0, outputPer1M: 3.0 };

let cachedOverrides: Record<string, ModelPrice> | null = null;

function getOverrides(): Record<string, ModelPrice> {
  if (cachedOverrides) return cachedOverrides;
  cachedOverrides = {};
  const raw = process.env.AI_PRICE_OVERRIDES_JSON;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      for (const [key, value] of Object.entries(parsed || {})) {
        const v = value as Partial<ModelPrice>;
        if (typeof v?.inputPer1M === 'number' && typeof v?.outputPer1M === 'number') {
          cachedOverrides[key.toLowerCase()] = {
            inputPer1M: v.inputPer1M,
            outputPer1M: v.outputPer1M,
          };
        }
      }
    } catch {
      console.warn('[Measurement] AI_PRICE_OVERRIDES_JSON is not valid JSON; ignoring.');
    }
  }
  return cachedOverrides;
}

/** Test hook: forget cached env overrides. */
export function __resetPriceOverridesForTests(): void {
  cachedOverrides = null;
}

export function priceForModel(provider: string, model: string): ModelPrice {
  const table: Record<string, ModelPrice> = { ...AI_PRICE_TABLE, ...getOverrides() };
  const m = (model || '').toLowerCase();
  if (table[m]) return table[m];
  let best: { key: string; price: ModelPrice } | null = null;
  for (const [key, price] of Object.entries(table)) {
    if (key && m.includes(key) && (!best || key.length > best.key.length)) {
      best = { key, price };
    }
  }
  if (best) return best.price;
  const p = (provider || '').toLowerCase();
  if (table[p]) return table[p];
  return DEFAULT_PRICE;
}

export function estimateCostUsd(
  provider: string,
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const price = priceForModel(provider, model);
  const cost =
    (Math.max(0, inputTokens) / 1_000_000) * price.inputPer1M +
    (Math.max(0, outputTokens) / 1_000_000) * price.outputPer1M;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

/** Rough token estimate when a provider returns no usage (~4 chars/token). */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}
