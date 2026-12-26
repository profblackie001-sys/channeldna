/**
 * Honest analysis progress.
 *
 * /api/channel/analyze is a single request with no server progress stream,
 * so the client cannot know the real stage. The old UI advanced one step
 * every 1.2s and sat at 100% / "Computing..." for the remaining minute.
 * Instead: asymptotic percent capped below 100 until the response returns,
 * stage labels keyed to elapsed time, and an elapsed timer with an honest
 * hint once vision inspection is likely the long pole.
 */

export const ANALYSIS_PROGRESS_CAP = 94;

/**
 * Elapsed-ms thresholds at which each step becomes the current one.
 * Calibrated to a typical 60–90s analysis: the last (synthesis) step
 * starts around 65s so the bar is in the low-90s when the result lands,
 * instead of jumping 70% -> done.
 */
export const ANALYSIS_STEP_START_MS = [0, 3_000, 8_000, 18_000, 32_000, 48_000, 65_000];

/** How long the finishing 94% -> 100% animation runs once the response returns. */
export const ANALYSIS_COMPLETION_ANIMATION_MS = 600;

export function progressPercentForElapsed(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 2;
  // Tau 21s: ~59% at 20s, ~80% at 40s, ~89% at 60s, ~92% at 75s,
  // ~93% at 90s, approaching the 94% cap — never 100% before done.
  const pct = ANALYSIS_PROGRESS_CAP * (1 - Math.exp(-elapsedMs / 21_000));
  return Math.max(2, Math.min(ANALYSIS_PROGRESS_CAP, Math.round(pct)));
}

/**
 * Percent during the finishing animation after the response has returned:
 * eases from wherever the bar was (typically low-90s) to exactly 100
 * over ANALYSIS_COMPLETION_ANIMATION_MS. Only call once data is in hand.
 */
export function completionPercent(fromPercent: number, completingElapsedMs: number): number {
  const from = Math.max(0, Math.min(100, fromPercent));
  if (!Number.isFinite(completingElapsedMs) || completingElapsedMs <= 0) return Math.round(from);
  const t = Math.min(1, completingElapsedMs / ANALYSIS_COMPLETION_ANIMATION_MS);
  const eased = 1 - Math.pow(1 - t, 3);
  return Math.round(from + (100 - from) * eased);
}

export function stepIndexForElapsed(elapsedMs: number, stepCount: number): number {
  if (stepCount <= 0) return 0;
  let idx = 0;
  for (let i = 0; i < Math.min(stepCount, ANALYSIS_STEP_START_MS.length); i += 1) {
    if (elapsedMs >= ANALYSIS_STEP_START_MS[i]) idx = i;
  }
  return Math.min(idx, stepCount - 1);
}

export function formatElapsed(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export function progressHintForElapsed(elapsedMs: number): string {
  if (elapsedMs >= 100_000) {
    return 'Still working — larger samples and vision inspection can take a few minutes. Keep this tab open.';
  }
  if (elapsedMs >= 35_000) {
    return 'Inspecting video frames and synthesizing — vision inspection can take a minute or more.';
  }
  if (elapsedMs >= 15_000) {
    return 'Analyzing titles, thumbnails and editing patterns from the sample.';
  }
  return 'Fetching channel data and collecting the video sample.';
}

/**
 * Guard for blueprint auto-generation on entering the Blueprint tab.
 * Auto-generate exactly once per analysis+schema key, only after the
 * cloud/server cache check finished and found no current blueprint.
 */
export function shouldAutoGenerateBlueprint(opts: {
  loadChecked: boolean;
  hasCurrentBlueprint: boolean;
  isGenerating: boolean;
  attemptedKey: string | null;
  autoKey: string;
  /** False for a stale pre-fix analysis: never auto-generate from it. */
  analysisCurrent?: boolean;
}): boolean {
  return (
    opts.loadChecked &&
    opts.analysisCurrent !== false &&
    !opts.hasCurrentBlueprint &&
    !opts.isGenerating &&
    opts.attemptedKey !== opts.autoKey
  );
}
