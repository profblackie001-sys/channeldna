/**
 * Nigerian pricing hint.
 *
 * Whop plans are priced in USD, but Whop checkout converts to naira for
 * Nigerian buyers (observed 2026-12-26: $7.99 -> NGN 11,356.87 at
 * 1 USD = 1,421.4 NGN). Showing only "$7.99" makes Nigerian visitors do
 * the conversion themselves — or assume they cannot pay in naira at all.
 *
 * So for Nigerian-locale visitors we show an APPROXIMATE naira equivalent
 * next to the USD price. USD stays primary (that is what the Whop plan is
 * priced in); the naira figure is rounded UP to the nearest ₦100 so it
 * never understates, and the UI must carry the disclaimer that the exact
 * amount is set by Whop at checkout. Never present this as an exact price.
 *
 * APPROX_NGN_PER_USD is a display-only estimate. Update it occasionally;
 * being a few percent off is fine because of the disclaimer, being stale
 * by 30% is not.
 */
export const APPROX_NGN_PER_USD = 1420;

export const NGN_PRICING_DISCLAIMER =
  'Naira amounts are approximate — you are charged in naira at checkout, at the exchange rate set by Whop on the billing date.';

export interface LocaleSignals {
  timeZone?: string | null;
  languages?: readonly (string | null | undefined)[] | null;
}

/**
 * Pure detection (testable): Nigerian if the timezone is Africa/Lagos or
 * any preferred language tag carries the NG region (en-NG, ha-NG, ...).
 * Language alone without a region (plain "en") does not count.
 */
export function isNigerianLocale(signals: LocaleSignals): boolean {
  if (signals.timeZone === 'Africa/Lagos') return true;
  for (const lang of signals.languages ?? []) {
    if (!lang) continue;
    const parts = lang.replace(/_/g, '-').split('-');
    // Region subtag is the 2-letter part after the language, e.g. en-NG.
    if (parts.length > 1 && parts[1].toUpperCase() === 'NG') return true;
  }
  return false;
}

/** Browser detection; false outside a browser / on any error. */
export function detectNigerianLocale(): boolean {
  try {
    if (typeof navigator === 'undefined') return false;
    const timeZone =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : undefined;
    const languages =
      navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];
    return isNigerianLocale({ timeZone, languages });
  } catch {
    return false;
  }
}

/** Approximate naira equivalent, rounded up to the nearest ₦100. */
export function approxNgnForUsd(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.ceil((usd * APPROX_NGN_PER_USD) / 100) * 100;
}

/** e.g. formatApproxNgn(7.99) -> "≈ ₦11,400" */
export function formatApproxNgn(usd: number): string {
  return `≈ ₦${approxNgnForUsd(usd).toLocaleString('en-US')}`;
}
