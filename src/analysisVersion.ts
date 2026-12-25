/**
 * Schema versions for cached analyses and blueprints.
 *
 * Bump when analysis/blueprint generation changes in a way that makes
 * previously cached output wrong (e.g. the hardcoded 10:45 / talking-head
 * template fix). Caches must ignore entries without the current version
 * instead of serving pre-fix output as if it were fresh.
 *
 * v2: data-driven blueprint accuracy (real duration/format/visual mix).
 */
export const ANALYSIS_SCHEMA_VERSION = 2;
export const BLUEPRINT_SCHEMA_VERSION = 2;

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
