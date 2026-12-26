/**
 * Schema versions for cached analyses and blueprints.
 *
 * Bump when analysis/blueprint generation changes in a way that makes
 * previously cached output wrong (e.g. the hardcoded 10:45 / talking-head
 * template fix). Caches must ignore entries without the current version
 * instead of serving pre-fix output as if it were fresh.
 *
 * v2: data-driven blueprint accuracy (real duration/format/visual mix).
 * v3: visual-recipe accuracy guards (thumbnail vs in-video, era variants,
 *     static-claim strip, unverified-research downgrade, coverage discount)
 *     + format-aware vision prompt. Pre-v3 blueprints/analyses carry the
 *     wrong observations those guards exist to kill (countryball character,
 *     single-era style, static map, 'verified' GEOlayers stack, 96%
 *     coverage), so they must be stale: stored v2 blueprints are ignored
 *     and regenerated, and fresh Analyze bypasses v2 shared/server caches.
 * v4: vision frame quality (cropped storyboard frames, per-video style
 *     classification). The vision fix shipped while the schema stayed v3,
 *     so the 24h shared cache / server cache / restored history kept
 *     serving pre-vision-fix v3 analyses and blueprints came out identical.
 *     Pre-v4 analyses/blueprints are stale everywhere: shared + server
 *     caches ignore them, restored history/cloud copies are flagged for
 *     re-analysis (never restamped as current), and blueprint generation
 *     refuses a stale analysis instead of auto-generating from it.
 */
export const ANALYSIS_SCHEMA_VERSION = 4;
export const BLUEPRINT_SCHEMA_VERSION = 4;

export function isCurrentAnalysis(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { schemaVersion?: unknown }).schemaVersion === ANALYSIS_SCHEMA_VERSION
  );
}

export function isCurrentBlueprint(value: unknown): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as { schemaVersion?: unknown }).schemaVersion === BLUEPRINT_SCHEMA_VERSION
  );
}

/** True when an analysis exists but predates the current schema. */
export function isStaleAnalysis(value: unknown): boolean {
  return !!value && typeof value === 'object' && !isCurrentAnalysis(value);
}

interface AnalysisIdentity {
  channel?: { id?: string; handle?: string; url?: string };
}

/**
 * Does a cached analysis belong to the channel the user just asked to
 * analyze? Used to force a fresh run when Analyze is clicked on a channel
 * that already has a cached result — that click means "re-analyze", not
 * "show me the cache again".
 */
export function analysisMatchesChannelInput(
  analysis: unknown,
  input: { ok: boolean; type?: string; value?: string }
): boolean {
  if (!input.ok || !input.value || !analysis || typeof analysis !== 'object') return false;
  const channel = (analysis as AnalysisIdentity).channel;
  if (!channel) return false;
  const value = input.value.toLowerCase();
  if (input.type === 'channelId') {
    return (channel.id || '').toLowerCase() === value;
  }
  if (input.type === 'handle' || input.type === 'custom') {
    const wanted = value.replace(/^@/, '');
    const handle = (channel.handle || '').toLowerCase().replace(/^@/, '');
    if (handle && handle === wanted) return true;
    // Custom /c/name and /user/name inputs may not equal the @handle;
    // fall back to the stored channel URL containing the name segment.
    const url = (channel.url || '').toLowerCase();
    return url.includes(`/@${wanted}`) || url.includes(`/c/${wanted}`) || url.includes(`/user/${wanted}`);
  }
  return false;
}

export function hasCachedAnalysisForInput(
  analyses: readonly unknown[],
  input: { ok: boolean; type?: string; value?: string }
): boolean {
  return analyses.some((item) => analysisMatchesChannelInput(item, input));
}
