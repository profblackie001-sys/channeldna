// Storyboard frame extraction + per-video style aggregation.
//
// Why: YouTube storyboard sprite sheets pack up to 25 frames into one image.
// Vision models downscale whole images, so each frame inside a sheet arrives
// tiny — pawn characters read as "countryballs", tilted relief reads as
// "flat overhead", caption height guesses swing run to run. Cropping
// individual frames at native resolution and sending them as separate,
// larger images is the fix. Upscaling a crop adds no detail; it only stops
// the provider downscaling the frame further relative to the sheet.

import * as jpeg from 'jpeg-js';

export interface StoryboardSheetMeta {
  base64: string;
  mimeType: string;
  sheetIndex: number;
  label: string;
  /** Grid geometry from the storyboard spec, when known. */
  cols?: number;
  rows?: number;
  frameWidth?: number;
  frameHeight?: number;
  /** Frames actually present in this sheet (last sheet may be partial). */
  framesInSheet?: number;
  /** 'sheet' = sprite grid to crop; 'frame' = already a single frame. */
  kind?: 'sheet' | 'frame';
}

export interface CroppedFrame {
  base64: string;
  mimeType: string;
  videoTitle: string;
  /** Position label, e.g. "frame ~10% into video". */
  positionLabel: string;
  width: number;
  height: number;
  upscaled: boolean;
}

export const MAX_VISION_IMAGES = 12;
export const MAX_VISION_VIDEOS = 5;
export const MAX_FRAMES_PER_VIDEO = 3;

/** Evenly spread indices across a list (recent + older uploads, not just top 2). */
export function selectDiverseIndices(total: number, max: number): number[] {
  if (total <= 0 || max <= 0) return [];
  if (total <= max) return Array.from({ length: total }, (_, i) => i);
  const out: number[] = [];
  for (let i = 0; i < max; i += 1) {
    const idx = Math.round((i * (total - 1)) / (max - 1));
    if (!out.includes(idx)) out.push(idx);
  }
  return out;
}

/**
 * Pick frame cells spread across a sheet (early / middle / late), avoiding
 * the very first cell (often a title/black frame) when alternatives exist.
 */
export function selectFrameCellIndices(framesInSheet: number, count: number): number[] {
  const n = Math.max(0, Math.floor(framesInSheet));
  if (n === 0 || count <= 0) return [];
  if (n <= count) return Array.from({ length: n }, (_, i) => i);
  const fractions = count === 1 ? [0.5] : count === 2 ? [0.2, 0.75] : [0.12, 0.5, 0.88];
  const out: number[] = [];
  for (const f of fractions.slice(0, count)) {
    let idx = Math.min(n - 1, Math.max(0, Math.round(f * (n - 1))));
    while (out.includes(idx) && idx < n - 1) idx += 1;
    if (!out.includes(idx)) out.push(idx);
  }
  return out.sort((a, b) => a - b);
}

export interface CellRect { x: number; y: number; width: number; height: number }

/** Cell rectangle for a frame index, clamped to the decoded sheet size. */
export function cellRect(
  sheetWidth: number,
  sheetHeight: number,
  cols: number,
  rows: number,
  frameIndex: number
): CellRect | null {
  if (sheetWidth <= 0 || sheetHeight <= 0 || cols <= 0 || rows <= 0) return null;
  const cellW = Math.floor(sheetWidth / cols);
  const cellH = Math.floor(sheetHeight / rows);
  if (cellW <= 0 || cellH <= 0) return null;
  const col = frameIndex % cols;
  const row = Math.floor(frameIndex / cols);
  if (row >= rows) return null;
  return { x: col * cellW, y: row * cellH, width: cellW, height: cellH };
}

function upscaleBilinear(
  src: Uint8Array, srcW: number, srcH: number, dstW: number, dstH: number
): Uint8Array {
  const dst = new Uint8Array(dstW * dstH * 4);
  const xRatio = srcW / dstW;
  const yRatio = srcH / dstH;
  for (let y = 0; y < dstH; y += 1) {
    const sy = Math.min(srcH - 1, (y + 0.5) * yRatio - 0.5);
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = Math.min(1, Math.max(0, sy - y0));
    for (let x = 0; x < dstW; x += 1) {
      const sx = Math.min(srcW - 1, (x + 0.5) * xRatio - 0.5);
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = Math.min(1, Math.max(0, sx - x0));
      const di = (y * dstW + x) * 4;
      for (let c = 0; c < 4; c += 1) {
        const top = src[(y0 * srcW + x0) * 4 + c] * (1 - fx) + src[(y0 * srcW + x1) * 4 + c] * fx;
        const bottom = src[(y1 * srcW + x0) * 4 + c] * (1 - fx) + src[(y1 * srcW + x1) * 4 + c] * fx;
        dst[di + c] = Math.round(top * (1 - fy) + bottom * fy);
      }
    }
  }
  return dst;
}

/**
 * Crop selected frames out of one storyboard sheet at native resolution.
 * Frames narrower than ~480px are upscaled (max 2.5x) so the vision
 * provider's own downscaling does not shrink them back to sheet-cell size.
 * Returns [] on any decode/geometry failure — caller falls back to sheets.
 */
export function cropStoryboardSheet(
  sheet: StoryboardSheetMeta,
  videoTitle: string,
  maxFrames: number = MAX_FRAMES_PER_VIDEO
): CroppedFrame[] {
  try {
    if (sheet.kind === 'frame') {
      return [{
        base64: sheet.base64,
        mimeType: sheet.mimeType || 'image/jpeg',
        videoTitle,
        positionLabel: sheet.label,
        width: sheet.frameWidth || 0,
        height: sheet.frameHeight || 0,
        upscaled: false,
      }];
    }
    const cols = sheet.cols || 5;
    const rows = sheet.rows || 5;
    const buf = Buffer.from(sheet.base64, 'base64');
    const decoded = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
    if (!decoded || decoded.width <= 0 || decoded.height <= 0) return [];
    const framesInSheet = Math.min(
      cols * rows,
      sheet.framesInSheet && sheet.framesInSheet > 0 ? sheet.framesInSheet : cols * rows
    );
    const indices = selectFrameCellIndices(framesInSheet, maxFrames);
    const out: CroppedFrame[] = [];
    for (const frameIndex of indices) {
      const rect = cellRect(decoded.width, decoded.height, cols, rows, frameIndex);
      if (!rect) continue;
      const cell = new Uint8Array(rect.width * rect.height * 4);
      for (let y = 0; y < rect.height; y += 1) {
        const srcStart = ((rect.y + y) * decoded.width + rect.x) * 4;
        cell.set(decoded.data.subarray(srcStart, srcStart + rect.width * 4), y * rect.width * 4);
      }
      const scale = rect.width >= 480 ? 1 : Math.min(3, 480 / rect.width);
      const dstW = Math.round(rect.width * scale);
      const dstH = Math.round(rect.height * scale);
      const pixels = scale > 1 ? upscaleBilinear(cell, rect.width, rect.height, dstW, dstH) : cell;
      const encoded = jpeg.encode({ data: pixels, width: dstW, height: dstH }, 88);
      const pct = framesInSheet > 1 ? Math.round((frameIndex / (framesInSheet - 1)) * 100) : 50;
      out.push({
        base64: Buffer.from(encoded.data).toString('base64'),
        mimeType: 'image/jpeg',
        videoTitle,
        positionLabel: `${sheet.label}, frame at ~${pct}% of sheet`,
        width: dstW,
        height: dstH,
        upscaled: scale > 1,
      });
    }
    return out;
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Per-video style classification aggregation (code, not model blending)
// ---------------------------------------------------------------------------

export interface PerVideoStyle {
  videoTitle?: string;
  medium?: string;
  /** Literal character description: shape, clothing, props — before any archetype name. */
  characterLiteral?: string;
  backgroundStyle?: string;
  palette?: string;
  captionSpec?: string;
  eraStyle?: string;
}

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const isUnknown = (t: string): boolean =>
  !t || /^(not observed|not observable|not visible|unknown|n\/a|none|cannot determine)/i.test(t);

const CLOTHING_OR_BODY = /\b(hat|wig|coat|jacket|shirt|dress|uniform|suit|arms?|legs?|hands?|gloves?|body|torso|head|face|hair|beard|prop|sword|shield|bag|document|stamp)\b/i;

/**
 * A character described with clothing/body/props is not a countryball.
 * Countryball = spherical ball with flag colours and eyes, nothing else.
 * Strip the archetype name when the literal description contradicts it.
 */
export function guardCountryballArchetype(text: string, literal: string): string {
  if (!/countryball/i.test(text)) return text;
  const evidence = `${literal} ${text}`;
  // Ignore negated mentions ("no body or clothing") when checking for
  // clothing/body evidence that contradicts a spherical flag ball.
  const positiveLiteral = literal.replace(/\b(no|without|not)\b[^.,;]*/gi, ' ');
  const sphericalFlagBall = /\b(spherical|sphere|ball-shaped|round ball)\b/i.test(evidence)
    && /\bflag\b/i.test(evidence)
    && !CLOTHING_OR_BODY.test(positiveLiteral);
  if (sphericalFlagBall) return text;
  return text
    .replace(/countryballs?\s*(\([^)]*\))?/gi, 'characters')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parsePercentRange(text: string): [number, number] | null {
  const range = text.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*%/);
  if (range) return [parseFloat(range[1]), parseFloat(range[2])];
  const single = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (single) {
    const v = parseFloat(single[1]);
    return [v, v];
  }
  return null;
}

function parseWordsRange(text: string): [number, number] | null {
  const range = text.match(/(\d+)\s*[-–]\s*(\d+)\s*words/i);
  if (range) return [parseInt(range[1], 10), parseInt(range[2], 10)];
  const single = text.match(/(\d+)\s*words/i);
  if (single) {
    const v = parseInt(single[1], 10);
    return [v, v];
  }
  return null;
}

export interface AggregatedStyles {
  /** Variant list with counts, e.g. "parchment relief (3/5 videos); bright satellite (2/5)". */
  styleVariants: string;
  variantCount: number;
  /** Caption height/words as measured range across videos, or null. */
  captionRange: string | null;
  /** Literal character descriptions, deduped. */
  characterLiteral: string | null;
}

export function aggregatePerVideoStyles(perVideo: PerVideoStyle[]): AggregatedStyles {
  const rows = (Array.isArray(perVideo) ? perVideo : []).filter(
    (r) => r && typeof r === 'object'
  );
  const total = rows.length;

  // Group by era/background style (first clause), keeping counts. Contradictory
  // styles stay separate variants — never blended into one description.
  const groups = new Map<string, { label: string; count: number; titles: string[] }>();
  for (const row of rows) {
    const raw = [clean(row.eraStyle), clean(row.backgroundStyle)].find((t) => !isUnknown(t)) || '';
    if (!raw) continue;
    const label = raw.split(/[.;]/)[0].trim();
    const key = label.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).slice(0, 6).join(' ');
    const group = groups.get(key) || { label, count: 0, titles: [] };
    group.count += 1;
    if (clean(row.videoTitle)) group.titles.push(clean(row.videoTitle));
    groups.set(key, group);
  }
  const variants = [...groups.values()].sort((a, b) => b.count - a.count);
  const styleVariants = variants.length
    ? variants
        .map((v) => `${v.label} (${v.count}/${total} inspected videos${v.titles.length ? `: ${v.titles.slice(0, 2).map((t) => `"${t}"`).join(', ')}` : ''})`)
        .join('; ')
    : '';

  // Caption measurement as a range across frames/videos, not one guess.
  let hMin = Infinity; let hMax = -Infinity; let wMin = Infinity; let wMax = -Infinity;
  let captionSamples = 0;
  for (const row of rows) {
    const spec = clean(row.captionSpec);
    if (isUnknown(spec)) continue;
    const h = parsePercentRange(spec);
    const w = parseWordsRange(spec);
    if (h) { hMin = Math.min(hMin, h[0]); hMax = Math.max(hMax, h[1]); captionSamples += 1; }
    if (w) { wMin = Math.min(wMin, w[0]); wMax = Math.max(wMax, w[1]); }
  }
  let captionRange: string | null = null;
  if (captionSamples > 0 && Number.isFinite(hMin)) {
    const height = hMin === hMax ? `~${hMin}%` : `${hMin}-${hMax}%`;
    const words = Number.isFinite(wMin)
      ? `, ${wMin === wMax ? wMin : `${wMin}-${wMax}`} words per chunk`
      : '';
    const spreadNote = hMax - hMin > 4
      ? ' (wide spread across frames — treat as uncertain, verify against reference frames)'
      : '';
    captionRange = `Caption height ${height} of frame height${words}, measured across ${captionSamples} inspected video(s)${spreadNote}`;
  }

  const literals = [...new Set(
    rows.map((r) => clean(r.characterLiteral)).filter((t) => !isUnknown(t))
  )];
  const characterLiteral = literals.length ? literals.join(' | ') : null;

  return { styleVariants, variantCount: variants.length, captionRange, characterLiteral };
}
