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

/** Elapsed-ms thresholds at which each step becomes the current one. */
export const ANALYSIS_STEP_START_MS = [0, 4_000, 12_000, 25_000, 45_000, 70_000, 100_000];

export function progressPercentForElapsed(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 2;
  const pct = ANALYSIS_PROGRESS_CAP * (1 - Math.exp(-elapsedMs / 38_000));
  return Math.max(2, Math.min(ANALYSIS_PROGRESS_CAP, Math.round(pct)));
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
  if (elapsedMs >= 120_000) {
    return 'Still working — larger samples and vision inspection can take a few minutes. Keep this tab open.';
  }
  if (elapsedMs >= 45_000) {
    return 'Inspecting video frames and synthesizing — vision inspection can take a minute or more.';
  }
  if (elapsedMs >= 20_000) {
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
