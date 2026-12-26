/**
 * Data-derived format facts for a channel sample.
 *
 * Single source of truth for typical duration, Shorts vs long-form
 * classification, title statistics and confidence formatting. Blueprint and
 * analysis code must derive these from the actual sample instead of using
 * hardcoded long-form template values (the bug that produced a "10:45
 * typical duration, 24% talking head" blueprint for a Shorts channel).
 */

export interface DurationLike {
  durationSeconds?: number;
  duration?: string;
}

export interface FormatProfile {
  /** Videos with a usable duration. */
  sampleSize: number;
  medianSeconds: number;
  meanSeconds: number;
  minSeconds: number;
  maxSeconds: number;
  /** Share of sample at or under 3 minutes (0-100). */
  shortSharePercent: number;
  /** Median duration <= 3 minutes. */
  isShorts: boolean;
  /** 'Shorts (vertical short-form)' | 'Long-form' | 'Mixed / unknown' */
  label: string;
  /** Median as m:ss, e.g. "1:24". */
  typicalDuration: string;
  /** e.g. "0:42-1:43" */
  durationRange: string;
}

/** Parse "1:24", "10:45", "1:02:03", "90s" style durations to seconds. */
export function parseDurationToSeconds(video: DurationLike): number {
  if (typeof video.durationSeconds === 'number' && video.durationSeconds > 0) {
    return Math.round(video.durationSeconds);
  }
  const raw = String(video.duration || '').trim();
  if (!raw) return 0;
  const clock = raw.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$/);
  if (clock) {
    const h = clock[1] ? parseInt(clock[1], 10) : 0;
    return h * 3600 + parseInt(clock[2], 10) * 60 + parseInt(clock[3], 10);
  }
  const secs = raw.match(/^(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i);
  if (secs) return Math.round(parseFloat(secs[1]));
  const mins = raw.match(/^(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?$/i);
  if (mins) return Math.round(parseFloat(mins[1]) * 60);
  return 0;
}

/** Seconds -> "m:ss" (or "h:mm:ss" past an hour). */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function deriveFormatProfile(videos: DurationLike[] = []): FormatProfile {
  const durations = videos
    .map(parseDurationToSeconds)
    .filter((s) => s > 0)
    .sort((a, b) => a - b);

  if (durations.length === 0) {
    return {
      sampleSize: 0,
      medianSeconds: 0,
      meanSeconds: 0,
      minSeconds: 0,
      maxSeconds: 0,
      shortSharePercent: 0,
      isShorts: false,
      label: 'Mixed / unknown',
      typicalDuration: 'unknown',
      durationRange: 'unknown',
    };
  }

  const mid = Math.floor(durations.length / 2);
  const median =
    durations.length % 2 === 1
      ? durations[mid]
      : Math.round((durations[mid - 1] + durations[mid]) / 2);
  const mean = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
  const shortShare = Math.round(
    (durations.filter((s) => s <= 180).length / durations.length) * 100
  );
  const isShorts = median <= 180;

  return {
    sampleSize: durations.length,
    medianSeconds: median,
    meanSeconds: mean,
    minSeconds: durations[0],
    maxSeconds: durations[durations.length - 1],
    shortSharePercent: shortShare,
    isShorts,
    label: isShorts ? 'Shorts (vertical short-form)' : 'Long-form',
    typicalDuration: formatClock(median),
    durationRange: `${formatClock(durations[0])}-${formatClock(durations[durations.length - 1])}`,
  };
}

/**
 * Stage timings scaled to the real typical duration.
 * Fractions are of the median video; labels adapt to Shorts vs long-form.
 */
export interface ScaledStage {
  name: string;
  startSec: number;
  endSec: number;
  timing: string;
}

const STAGE_FRACTIONS: Array<{ name: string; shortsName: string; from: number; to: number }> = [
  { name: 'HOOK', shortsName: 'HOOK', from: 0, to: 0.08 },
  { name: 'CONTEXT / STAKES', shortsName: 'SETUP', from: 0.08, to: 0.22 },
  { name: 'CORE CONTENT', shortsName: 'CORE EXPLANATION', from: 0.22, to: 0.62 },
  { name: 'DEMONSTRATION / PROOF', shortsName: 'ESCALATION / PROOF', from: 0.62, to: 0.85 },
  { name: 'PAYOFF', shortsName: 'PAYOFF / TWIST', from: 0.85, to: 0.96 },
  { name: 'CLOSE / CTA', shortsName: 'LOOP CLOSE', from: 0.96, to: 1 },
];

export function scaledStages(profile: FormatProfile): ScaledStage[] {
  const total = profile.medianSeconds > 0 ? profile.medianSeconds : 60;
  return STAGE_FRACTIONS.map((f) => {
    const startSec = Math.round(f.from * total);
    const endSec = Math.max(startSec + 1, Math.round(f.to * total));
    return {
      name: profile.isShorts ? f.shortsName : f.name,
      startSec,
      endSec,
      timing: `${formatClock(startSec)} - ${formatClock(endSec)}`,
    };
  });
}

/** True if a "m:ss" timestamp inside text exceeds what the sample supports. */
export function textExceedsDuration(text: string, profile: FormatProfile): boolean {
  if (!text || profile.medianSeconds <= 0) return false;
  const limit = Math.max(profile.maxSeconds, profile.medianSeconds) * 1.5;
  // Aspect ratios (9:16 vertical etc.) are not timestamps; without this,
  // "tilted relief map, vertical 9:16" gets scrubbed as a 9m16s claim.
  const withoutAspectRatios = text.replace(/\b(?:9:16|16:9|21:9|4:3|3:4|4:5|5:4|1:1)\b/g, '');
  const matches = withoutAspectRatios.match(/\b(?:(\d+):)?(\d{1,3}):(\d{2})\b/g) || [];
  return matches.some((m) => parseDurationToSeconds({ duration: m }) > limit);
}

/**
 * Normalize a confidence value to a 0-100 percent.
 * Accepts fractions (0.92 -> 92) and percents (92 -> 92).
 */
export function normalizeConfidence(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  const pct = n <= 1 ? n * 100 : n;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/** Display helper: 0.92 -> "92%", 92 -> "92%". */
export function formatConfidencePercent(value: unknown, fallback = 0): string {
  return `${normalizeConfidence(value, fallback)}%`;
}

export interface TitleStats {
  averageTitleLength: number;
  /** Titles containing an actual "?" character. Why/How statements are NOT questions. */
  questionFormatsPercent: number;
  numberFormatsPercent: number;
  capitalizationStyle: string;
}

export function computeTitleStats(titles: string[] = []): TitleStats {
  const clean = titles.map((t) => String(t || '').trim()).filter(Boolean);
  const total = Math.max(clean.length, 1);
  const avgLen = clean.length
    ? Math.round(clean.reduce((a, t) => a + t.length, 0) / clean.length)
    : 0;
  const questionCount = clean.filter((t) => t.includes('?')).length;
  const numberCount = clean.filter((t) => /\d/.test(t)).length;

  // Capitalization: share of alphabetic words that are Title Case vs sentence case.
  let titleCaseWords = 0;
  let lowerWords = 0;
  let upperWords = 0;
  for (const title of clean) {
    for (const word of title.replace(/[^A-Za-z\s'-]/g, ' ').split(/\s+/)) {
      if (word.length < 3) continue;
      if (/^[A-Z][a-z]/.test(word)) titleCaseWords += 1;
      else if (/^[a-z]/.test(word)) lowerWords += 1;
      else if (/^[A-Z]{3,}$/.test(word)) upperWords += 1;
    }
  }
  const wordTotal = Math.max(titleCaseWords + lowerWords + upperWords, 1);
  let capitalizationStyle = 'Mixed capitalization';
  if (titleCaseWords / wordTotal >= 0.55) capitalizationStyle = 'Title Case';
  else if (lowerWords / wordTotal >= 0.55) capitalizationStyle = 'Sentence case';
  if (upperWords / wordTotal >= 0.15) {
    capitalizationStyle += ' with selective ALL-CAPS emphasis words';
  }

  return {
    averageTitleLength: avgLen,
    questionFormatsPercent: Math.round((questionCount / total) * 100),
    numberFormatsPercent: Math.round((numberCount / total) * 100),
    capitalizationStyle,
  };
}

/**
 * Visual-mix percents derived ONLY from vision evidence.
 * Returns nulls when vision did not observe that layer — callers must not
 * substitute template defaults (44% screen / 24% talking head) for nulls.
 */
export interface VisualMix {
  bRollPercent: number;
  screenRecordingPercent: number;
  talkingHeadPercent: number;
  /** Human label of the dominant observed medium, if any. */
  primaryMedium?: string;
  /** True when percents came from an actual vision breakdown. */
  observed: boolean;
}

export function deriveVisualMix(editing: {
  primaryVisualMedium?: string;
  visualMediumBreakdown?: Array<{ medium: string; percentage: number; evidence?: string }>;
  inspectionMethod?: string;
  bRollPercent?: number;
  screenRecordingsPercent?: number;
  talkingHeadPercent?: number;
} | null | undefined): VisualMix {
  const breakdown = editing?.visualMediumBreakdown || [];
  const visionObserved =
    editing?.inspectionMethod === 'gemini-native-video' ||
    editing?.inspectionMethod === 'storyboard-frames-vision' ||
    editing?.inspectionMethod === 'thumbnail-frames-vision';

  if (breakdown.length > 0 && visionObserved) {
    const sumMatching = (re: RegExp) =>
      Math.min(
        100,
        breakdown
          .filter((s) => re.test(`${s.medium} ${s.evidence || ''}`))
          .reduce((a, s) => a + (s.percentage || 0), 0)
      );
    const screen = sumMatching(/screen record|software walkthrough|desktop capture|code editor|ide\b/i);
    const talking = sumMatching(/talking.?head|face.?cam|presenter on camera|host on camera|a-roll/i);
    const broll = sumMatching(/b-?roll|stock footage|clip compilation|location footage/i);
    return {
      bRollPercent: broll,
      screenRecordingPercent: screen,
      talkingHeadPercent: talking,
      primaryMedium: editing?.primaryVisualMedium,
      observed: true,
    };
  }

  if (visionObserved) {
    // Vision inspected frames but gave no breakdown: only trust explicit
    // percents if the primary medium itself names that layer.
    const medium = editing?.primaryVisualMedium || '';
    return {
      bRollPercent: /b-?roll|stock|clip/i.test(medium) ? (editing?.bRollPercent ?? 0) : 0,
      screenRecordingPercent: /screen record|software/i.test(medium)
        ? (editing?.screenRecordingsPercent ?? 0)
        : 0,
      talkingHeadPercent: /talking.?head|face.?cam|presenter/i.test(medium)
        ? (editing?.talkingHeadPercent ?? 0)
        : 0,
      primaryMedium: editing?.primaryVisualMedium,
      observed: true,
    };
  }

  // Metadata-inferred only (including a breakdown with no vision inspection
  // behind it — stale/merged/hallucinated): no visual layer was observed.
  // Claim nothing; a breakdown alone never makes percents "observed".
  return {
    bRollPercent: 0,
    screenRecordingPercent: 0,
    talkingHeadPercent: 0,
    primaryMedium: editing?.primaryVisualMedium,
    observed: false,
  };
}
