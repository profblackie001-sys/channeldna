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
 */
export const ANALYSIS_SCHEMA_VERSION = 3;
export const BLUEPRINT_SCHEMA_VERSION = 3;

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
