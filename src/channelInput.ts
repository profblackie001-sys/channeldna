/**
 * Client-side mirror of the server channel-input validator
 * (server/youtubeService.ts `validateChannelInput`). Keep rules in sync:
 * accepted = youtube.com/@handle, @handle, bare handle, /channel/UC…,
 * raw UC id, /c/name, /user/name, watch/shorts/youtu.be video links.
 * Everything else (other websites, search pages, random text) is rejected
 * instantly so it never burns an analysis lock or credit.
 */

export const CHANNEL_INPUT_ERROR =
  "That doesn't look like a YouTube channel link. Paste youtube.com/@handle, a channel URL, or just the @handle.";

export type ChannelInputType = 'handle' | 'channelId' | 'videoId' | 'custom';

export type ChannelInputValidation =
  | { ok: true; type: ChannelInputType; value: string; error?: undefined }
  | { ok: false; error: string; type?: undefined; value?: undefined };

const HANDLE_RE = /^[A-Za-z0-9._-]{3,30}$/;
const CUSTOM_NAME_RE = /^[A-Za-z0-9._-]{1,100}$/;
const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const WEBSITE_TLD_RE = /\.(com|net|org|io|app|dev|co|xyz|site|online)$/i;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const YOUTU_BE_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

const invalid = (): ChannelInputValidation => ({ ok: false, error: CHANNEL_INPUT_ERROR });

function isValidHandle(name: string): boolean {
  return HANDLE_RE.test(name) && /[A-Za-z0-9]/.test(name);
}

function validateUrl(clean: string): ChannelInputValidation {
  let parsed: URL;
  try {
    parsed = new URL(clean.startsWith('//') ? `https:${clean}` : clean.includes('://') ? clean : `https://${clean}`);
  } catch {
    return invalid();
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return invalid();

  const host = parsed.hostname.toLowerCase();
  let segments: string[];
  try {
    segments = parsed.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  } catch {
    return invalid();
  }
  const [first, second] = segments;

  if (YOUTU_BE_HOSTS.has(host)) {
    return segments.length === 1 && VIDEO_ID_RE.test(first)
      ? { ok: true, type: 'videoId', value: first }
      : invalid();
  }
  if (!YOUTUBE_HOSTS.has(host) || !first) return invalid();

  if (first.startsWith('@')) {
    const handle = first.slice(1);
    return isValidHandle(handle) ? { ok: true, type: 'handle', value: `@${handle}` } : invalid();
  }
  if (first === 'channel') {
    return second && CHANNEL_ID_RE.test(second)
      ? { ok: true, type: 'channelId', value: second }
      : invalid();
  }
  if (first === 'c' || first === 'user') {
    return second && CUSTOM_NAME_RE.test(second) && /[A-Za-z0-9]/.test(second)
      ? { ok: true, type: 'custom', value: second }
      : invalid();
  }
  if (first === 'watch') {
    const v = parsed.searchParams.get('v') || '';
    return VIDEO_ID_RE.test(v) ? { ok: true, type: 'videoId', value: v } : invalid();
  }
  if (first === 'shorts') {
    return second && VIDEO_ID_RE.test(second)
      ? { ok: true, type: 'videoId', value: second }
      : invalid();
  }
  // Homepage, /results search pages, /feed, /playlist, anything else.
  return invalid();
}

export function validateChannelInput(input: unknown): ChannelInputValidation {
  if (typeof input !== 'string') return invalid();
  const clean = input.trim();
  if (!clean || /\s/.test(clean)) return invalid();

  // Bare @handle, optionally with trailing path/query (@handle/videos, @handle?si=…)
  if (clean.startsWith('@')) {
    const handle = clean.slice(1).split('/')[0].split('?')[0].split('#')[0];
    return isValidHandle(handle) ? { ok: true, type: 'handle', value: `@${handle}` } : invalid();
  }

  // Raw channel ID
  if (CHANNEL_ID_RE.test(clean)) return { ok: true, type: 'channelId', value: clean };

  // Anything URL-shaped: scheme, protocol-relative, a path, or a website-like
  // dotted host (name.com). A dotted bare handle (Mr.Beast) is not a URL.
  const hostPart = clean.split(/[/?#]/)[0].toLowerCase();
  if (
    clean.includes('://') ||
    clean.startsWith('//') ||
    clean.includes('/') ||
    YOUTUBE_HOSTS.has(hostPart) ||
    YOUTU_BE_HOSTS.has(hostPart) ||
    WEBSITE_TLD_RE.test(hostPart)
  ) {
    return validateUrl(clean);
  }

  // Bare single token: a handle only if it matches the handle charset and
  // doesn't look like a website (name.com). Dotted handles (Mr.Beast) pass.
  const token = clean.split('?')[0].split('#')[0];
  if (WEBSITE_TLD_RE.test(token)) return invalid();
  return isValidHandle(token) ? { ok: true, type: 'handle', value: `@${token}` } : invalid();
}
