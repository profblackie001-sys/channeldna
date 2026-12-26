export interface DiscoveredChannel {
  id: string;
  url: string;
  name: string;
  handle: string;
  description: string;
  avatarUrl: string;
  subscriberCountText?: string;
  videoCountText?: string;
}

export interface DiscoveredVideo {
  id: string;
  channelId: string;
  url: string;
  title: string;
  publishedAt: string;
  duration: string;
  durationSeconds: number;
  publicViews: string;
  viewCountNum: number;
  thumbnailUrl: string;
  description?: string;
  transcriptSnippet?: string;
  chapterMarkers?: string[];
}

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export function getYouTubeApiKey(): string {
  return (
    process.env.YOUTUBE_API_KEY ||
    process.env.VITE_YOUTUBE_API_KEY ||
    process.env.GOOGLE_YOUTUBE_API_KEY ||
    ''
  ).trim();
}

export function isYouTubeApiConfigured(): boolean {
  return getYouTubeApiKey().length > 0;
}

/**
 * Strict channel-input validation. Accepted: youtube.com/@handle
 * (www/m/music subdomains), bare @handle, bare handle, /channel/UC…,
 * raw UC id, /c/name, /user/name, watch/shorts/youtu.be video links
 * (resolved to their channel), trailing paths/query (?si=…).
 * Rejected instantly: non-YouTube websites, homepage/search pages,
 * empty/plain text, malformed handles. Mirrored client-side in
 * src/channelInput.ts — keep rules in sync.
 */
export const CHANNEL_INPUT_ERROR =
  "That doesn't look like a YouTube channel link. Paste youtube.com/@handle, a channel URL, or just the @handle.";

export type ChannelInputType = 'handle' | 'channelId' | 'videoId' | 'custom';

export type ChannelInputValidation =
  | { ok: true; type: ChannelInputType; value: string; error?: undefined }
  | { ok: false; error: string; type?: undefined; value?: undefined };


export class InvalidChannelInputError extends Error {
  readonly statusCode = 400;
  readonly code = 'invalid_channel_input';
  constructor(message: string = CHANNEL_INPUT_ERROR) {
    super(message);
    this.name = 'InvalidChannelInputError';
  }
}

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

/**
 * Normalizes a validated YouTube URL, video URL, or handle into a clean
 * lookup descriptor. Throws InvalidChannelInputError for anything else,
 * so wrong links never reach the YouTube API / analysis pipeline.
 */
export function normalizeChannelInput(input: string): {
  type: 'handle' | 'channelId' | 'videoId' | 'custom' | 'raw';
  value: string;
} {
  const result = validateChannelInput(input);
  if (!result.ok) throw new InvalidChannelInputError(result.error);
  return { type: result.type, value: result.value };
}

export function formatViews(num: number): string {
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B views';
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M views';
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K views';
  }
  return num.toLocaleString() + ' views';
}

function formatSubscribers(num: number): string {
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') + 'M subscribers';
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K subscribers';
  }
  return num.toLocaleString() + ' subscribers';
}

/**
 * Parses ISO 8601 duration (e.g. PT1H04M20S, PT12M30S, PT45S) into seconds and formatted string
 */
export function parseIsoDuration(iso: string | undefined): { seconds: number; formatted: string } {
  if (!iso) return { seconds: 0, formatted: '0:00' };
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return { seconds: 0, formatted: '0:00' };

  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const formatted =
    hours > 0
      ? `${hours}:${pad(minutes)}:${pad(seconds)}`
      : `${minutes}:${pad(seconds)}`;

  return { seconds: totalSeconds, formatted };
}

/**
 * Helper to execute a GET request against YouTube Data API v3 with clean error messages
 */
async function ytApiGet<T = any>(endpoint: string, params: Record<string, string | number>): Promise<T> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    throw new Error(
      'YOUTUBE_API_KEY is not configured. Please add your YouTube Data API v3 key in Settings > Secrets as YOUTUBE_API_KEY.'
    );
  }

  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).length > 0) {
      url.searchParams.set(k, String(v));
    }
  }
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const apiErrMsg = data?.error?.message || `HTTP ${response.status}`;
    const reason = data?.error?.errors?.[0]?.reason || '';
    if (response.status === 400 && reason === 'keyInvalid') {
      throw new Error('The configured YOUTUBE_API_KEY is invalid. Please check your key in Settings > Secrets.');
    }
    if (response.status === 403 && (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded')) {
      throw new Error('YouTube Data API v3 quota exceeded for today.');
    }
    if (response.status === 403) {
      throw new Error(`YouTube Data API access denied (${reason || apiErrMsg}). Ensure YouTube Data API v3 is enabled in your Google Cloud console.`);
    }
    throw new Error(`YouTube Data API error: ${apiErrMsg}`);
  }

  return data as T;
}

/**
 * Fetches the public YouTube Atom RSS feed for a channel ID (used only as supplemental fallback if needed)
 */
export async function fetchChannelRss(channelId: string): Promise<DiscoveredVideo[]> {
  try {
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetch(feedUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    if (!res.ok) return [];

    const xml = await res.text();
    const videos: DiscoveredVideo[] = [];

    const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
    for (const entry of entryMatches) {
      const idMatch = entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/);
      const titleMatch = entry.match(/<title>(.*?)<\/title>/);
      const publishedMatch = entry.match(/<published>(.*?)<\/published>/);
      const viewsMatch = entry.match(/<media:community>[\s\S]*?<media:statistics views="(\d+)"/);

      if (idMatch && titleMatch) {
        const videoId = idMatch[1];
        const title = titleMatch[1]
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');
        const publishedAt = publishedMatch ? publishedMatch[1] : new Date().toISOString();
        const viewsCount = viewsMatch ? parseInt(viewsMatch[1], 10) : 0;

        videos.push({
          id: videoId,
          channelId,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          title,
          publishedAt: new Date(publishedAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
          duration: 'Unknown',
          durationSeconds: 0,
          publicViews: formatViews(viewsCount),
          viewCountNum: viewsCount,
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }
    }
    return videos;
  } catch (err) {
    console.warn('Could not fetch RSS feed directly:', err);
    return [];
  }
}

/**
 * Resolves a YouTube channel and collects its authentic public videos using YouTube Data API v3.
 */
export async function discoverChannelData(
  rawInput: string,
  targetVideoCount: number = 25
): Promise<{ channel: DiscoveredChannel; videos: DiscoveredVideo[] }> {
  const norm = normalizeChannelInput(rawInput);
  let channelItem: any = null;

  // 1. Resolve channel resource from YouTube Data API v3
  if (norm.type === 'channelId') {
    const chData = await ytApiGet('channels', {
      part: 'snippet,statistics,contentDetails',
      id: norm.value,
    });
    channelItem = chData.items?.[0];
  } else if (norm.type === 'videoId') {
    const vidData = await ytApiGet('videos', {
      part: 'snippet',
      id: norm.value,
    });
    const foundChannelId = vidData.items?.[0]?.snippet?.channelId;
    if (foundChannelId) {
      const chData = await ytApiGet('channels', {
        part: 'snippet,statistics,contentDetails',
        id: foundChannelId,
      });
      channelItem = chData.items?.[0];
    }
  } else if (norm.type === 'handle') {
    // Try exact handle lookup first (with @ and without @)
    const handleWithAt = norm.value.startsWith('@') ? norm.value : `@${norm.value}`;
    const chData = await ytApiGet('channels', {
      part: 'snippet,statistics,contentDetails',
      forHandle: handleWithAt,
    });
    channelItem = chData.items?.[0];

    if (!channelItem) {
      const chDataNoAt = await ytApiGet('channels', {
        part: 'snippet,statistics,contentDetails',
        forHandle: handleWithAt.slice(1),
      });
      channelItem = chDataNoAt.items?.[0];
    }
  } else if (norm.type === 'custom') {
    // Try forHandle first, then forUsername
    const chData = await ytApiGet('channels', {
      part: 'snippet,statistics,contentDetails',
      forHandle: `@${norm.value.replace(/^@/, '')}`,
    });
    channelItem = chData.items?.[0];

    if (!channelItem) {
      const userData = await ytApiGet('channels', {
        part: 'snippet,statistics,contentDetails',
        forUsername: norm.value,
      });
      channelItem = userData.items?.[0];
    }
  }

  // Fallback to YouTube Data API search if direct handle/ID lookup didn't match
  if (!channelItem) {
    const searchQuery = norm.value.replace(/^@/, '');
    const searchData = await ytApiGet('search', {
      part: 'snippet',
      type: 'channel',
      q: searchQuery,
      maxResults: 1,
    });
    const foundChannelId = searchData.items?.[0]?.snippet?.channelId || searchData.items?.[0]?.id?.channelId;
    if (foundChannelId) {
      const chData = await ytApiGet('channels', {
        part: 'snippet,statistics,contentDetails',
        id: foundChannelId,
      });
      channelItem = chData.items?.[0];
    }
  }

  if (!channelItem) {
    throw new Error(`Could not find any public YouTube channel matching "${rawInput}". Verify the channel URL or @handle.`);
  }

  const channelId: string = channelItem.id;
  const snippet = channelItem.snippet || {};
  const statistics = channelItem.statistics || {};
  const uploadsPlaylistId: string | undefined = channelItem.contentDetails?.relatedPlaylists?.uploads;

  const customUrl: string = snippet.customUrl || '';
  const handle = customUrl
    ? customUrl.startsWith('@')
      ? customUrl
      : `@${customUrl}`
    : norm.type === 'handle'
    ? norm.value
    : `@${(snippet.title || channelId).replace(/\s+/g, '').toLowerCase()}`;

  const subCountNum = Number(statistics.subscriberCount || 0);
  const vidCountNum = Number(statistics.videoCount || 0);

  const channel: DiscoveredChannel = {
    id: channelId,
    url: `https://www.youtube.com/${handle}`,
    name: snippet.title || handle.replace('@', ''),
    handle,
    description: snippet.description || '',
    avatarUrl:
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url ||
      '',
    subscriberCountText: statistics.hiddenSubscriberCount
      ? 'Subscribers hidden'
      : formatSubscribers(subCountNum),
    videoCountText: `${vidCountNum.toLocaleString()} videos`,
  };

  // 2. Collect Video IDs from the channel's uploads playlist
  const clampedTarget = Math.min(Math.max(Number(targetVideoCount) || 25, 1), 200);
  const videoIds: string[] = [];

  if (uploadsPlaylistId) {
    let nextPageToken: string | undefined = undefined;
    while (videoIds.length < clampedTarget) {
      const batchSize = Math.min(50, clampedTarget - videoIds.length);
      const plData: any = await ytApiGet('playlistItems', {
        part: 'contentDetails',
        playlistId: uploadsPlaylistId,
        maxResults: batchSize,
        ...(nextPageToken ? { pageToken: nextPageToken } : {}),
      });

      const items: any[] = plData.items || [];
      for (const item of items) {
        const vidId = item.contentDetails?.videoId;
        if (vidId && !videoIds.includes(vidId)) {
          videoIds.push(vidId);
        }
      }

      nextPageToken = plData.nextPageToken;
      if (!nextPageToken || items.length === 0) {
        break;
      }
    }
  }

  // If uploads playlist wasn't available, search videos by channelId
  if (videoIds.length === 0) {
    const searchVids = await ytApiGet('search', {
      part: 'id',
      channelId,
      type: 'video',
      order: 'date',
      maxResults: Math.min(50, clampedTarget),
    });
    for (const item of searchVids.items || []) {
      if (item.id?.videoId) {
        videoIds.push(item.id.videoId);
      }
    }
  }

  if (videoIds.length === 0) {
    throw new Error(`Channel "${channel.name}" (${channel.handle}) has no public videos available to analyze.`);
  }

  // 3. Hydrate full video metadata, durations, and exact view counts in batches of 50
  const videos: DiscoveredVideo[] = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const vidDetails = await ytApiGet('videos', {
      part: 'snippet,contentDetails,statistics',
      id: chunk.join(','),
    });

    for (const v of vidDetails.items || []) {
      const vSnippet = v.snippet || {};
      const vStats = v.statistics || {};
      const vContent = v.contentDetails || {};

      const { seconds, formatted } = parseIsoDuration(vContent.duration);
      const viewsNum = Number(vStats.viewCount || 0);
      const publishedDate = vSnippet.publishedAt
        ? new Date(vSnippet.publishedAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })
        : 'Unknown';

      const thumbUrl =
        vSnippet.thumbnails?.maxres?.url ||
        vSnippet.thumbnails?.standard?.url ||
        vSnippet.thumbnails?.high?.url ||
        vSnippet.thumbnails?.medium?.url ||
        `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;

      const descriptionText = vSnippet.description || '';
      const chapterMarkers = extractDescriptionChapters(descriptionText);

      videos.push({
        id: v.id,
        channelId,
        url: `https://www.youtube.com/watch?v=${v.id}`,
        title: vSnippet.title || 'Untitled Video',
        publishedAt: publishedDate,
        duration: formatted,
        durationSeconds: seconds,
        publicViews: formatViews(viewsNum),
        viewCountNum: viewsNum,
        thumbnailUrl: thumbUrl,
        description: descriptionText,
        chapterMarkers: chapterMarkers.length > 0 ? chapterMarkers : undefined,
      });
    }
  }

  // 4. Enrich top 4 videos with real timestamped YouTube transcripts/captions in parallel
  const topVideosForTranscript = videos.slice(0, 4);
  await Promise.allSettled(
    topVideosForTranscript.map(async (vid) => {
      const snippet = await fetchVideoTranscriptSnippet(vid.id);
      if (snippet) {
        vid.transcriptSnippet = snippet;
      }
    })
  );

  return { channel, videos };
}

export interface ChannelSnapshotData {
  channel: {
    id: string;
    name: string;
    handle: string;
    avatarUrl: string;
    url: string;
  };
  subscriberCount: number | null;
  totalViewCount: number;
  videoCount: number;
  videos: Array<{
    id: string;
    title: string;
    url: string;
    publishedAt: string;
    viewCount: number;
    thumbnailUrl: string;
    durationSeconds: number;
  }>;
}

/**
 * Lightweight snapshot for competitor tracking (Phase 4). Unlike
 * discoverChannelData it never uses search.list (100 quota units) and never
 * fetches transcripts: channels.list (1) + playlistItems.list (1) +
 * videos.list (1) ≈ 3 units per snapshot. Handle/custom inputs that do not
 * resolve directly throw instead of falling back to search.
 */
export async function fetchChannelSnapshot(
  rawInput: string,
  maxVideos: number = 15
): Promise<ChannelSnapshotData> {
  const norm = normalizeChannelInput(rawInput);
  let channelItem: any = null;

  const channelParams = { part: 'snippet,statistics,contentDetails' };
  if (norm.type === 'channelId') {
    channelItem = (await ytApiGet('channels', { ...channelParams, id: norm.value })).items?.[0];
  } else if (norm.type === 'videoId') {
    const vidData = await ytApiGet('videos', { part: 'snippet', id: norm.value });
    const foundChannelId = vidData.items?.[0]?.snippet?.channelId;
    if (foundChannelId) {
      channelItem = (await ytApiGet('channels', { ...channelParams, id: foundChannelId })).items?.[0];
    }
  } else {
    const handleWithAt = norm.value.startsWith('@') ? norm.value : `@${norm.value.replace(/^@/, '')}`;
    channelItem = (await ytApiGet('channels', { ...channelParams, forHandle: handleWithAt })).items?.[0];
    if (!channelItem && norm.type === 'custom') {
      channelItem = (await ytApiGet('channels', { ...channelParams, forUsername: norm.value })).items?.[0];
    }
  }

  if (!channelItem) {
    throw new Error(
      `Could not find a public YouTube channel matching "${rawInput}". Paste the channel URL or exact @handle.`
    );
  }

  const snippet = channelItem.snippet || {};
  const statistics = channelItem.statistics || {};
  const uploadsPlaylistId: string | undefined = channelItem.contentDetails?.relatedPlaylists?.uploads;
  const customUrl: string = snippet.customUrl || '';
  const handle = customUrl
    ? customUrl.startsWith('@')
      ? customUrl
      : `@${customUrl}`
    : norm.type === 'handle'
    ? norm.value
    : `@${(snippet.title || channelItem.id).replace(/\s+/g, '').toLowerCase()}`;

  const videos: ChannelSnapshotData['videos'] = [];
  if (uploadsPlaylistId) {
    const plData: any = await ytApiGet('playlistItems', {
      part: 'contentDetails',
      playlistId: uploadsPlaylistId,
      maxResults: Math.min(Math.max(maxVideos, 1), 50),
    });
    const videoIds: string[] = (plData.items || [])
      .map((item: any) => item.contentDetails?.videoId)
      .filter(Boolean);
    if (videoIds.length > 0) {
      const vidDetails = await ytApiGet('videos', {
        part: 'snippet,contentDetails,statistics',
        id: videoIds.join(','),
      });
      const byId = new Map<string, any>((vidDetails.items || []).map((v: any) => [v.id, v]));
      // Preserve uploads-playlist order (newest first).
      for (const vidId of videoIds) {
        const v = byId.get(vidId);
        if (!v) continue;
        const vSnippet = v.snippet || {};
        videos.push({
          id: v.id,
          title: vSnippet.title || 'Untitled Video',
          url: `https://www.youtube.com/watch?v=${v.id}`,
          publishedAt: vSnippet.publishedAt || new Date().toISOString(),
          viewCount: Number(v.statistics?.viewCount || 0),
          thumbnailUrl:
            vSnippet.thumbnails?.medium?.url ||
            vSnippet.thumbnails?.high?.url ||
            `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
          durationSeconds: parseIsoDuration(v.contentDetails?.duration).seconds,
        });
      }
    }
  }

  return {
    channel: {
      id: channelItem.id,
      name: snippet.title || handle.replace('@', ''),
      handle,
      avatarUrl:
        snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || '',
      url: `https://www.youtube.com/${handle}`,
    },
    subscriberCount: statistics.hiddenSubscriberCount
      ? null
      : Number(statistics.subscriberCount || 0),
    totalViewCount: Number(statistics.viewCount || 0),
    videoCount: Number(statistics.videoCount || 0),
    videos,
  };
}

/**
 * Extracts explicit timestamp chapter lines (e.g. "00:00 Intro", "02:35 The Test") from a video's description
 */
export function extractDescriptionChapters(description: string): string[] {
  if (!description) return [];
  const lines = description.split('\n');
  const chapters: string[] = [];
  const tsRegex = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?)\s+[-–—:]?\s*([A-Za-z0-9].{2,65})/;

  for (const line of lines) {
    const match = line.trim().match(tsRegex);
    if (match) {
      chapters.push(`${match[1]} ${match[2].trim()}`);
      if (chapters.length >= 12) break;
    }
  }
  return chapters;
}

function formatSecondsToMMSS(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetches real timestamped spoken captions/transcript for a YouTube video (Hook 0:00-1:00, Midpoint transitions, and Closing CTA).
 * Uses YouTube Innertube player captionTracks + watch page fallback with a fast 3.5s timeout.
 */
export async function fetchVideoTranscriptSnippet(videoId: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);

  try {
    let captionTracks: any[] = [];

    // Strategy 1: Innertube ANDROID / WEB player response
    try {
      const playerRes = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'com.google.android.youtube/19.09.37 (Linux; U; Android 13) gzip',
        },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: 'ANDROID',
              clientVersion: '19.09.37',
              androidSdkVersion: 33,
              hl: 'en',
              gl: 'US',
            },
          },
        }),
        signal: controller.signal,
      });

      if (playerRes.ok) {
        const playerJson: any = await playerRes.json();
        captionTracks =
          playerJson?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      }
    } catch {
      // Fallback to watch page below
    }

    // Strategy 2: Watch page HTML captionTracks extraction
    if (!captionTracks || captionTracks.length === 0) {
      const watchRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });
      if (watchRes.ok) {
        const html = await watchRes.text();
        const marker = '"captionTracks":';
        const idx = html.indexOf(marker);
        if (idx !== -1) {
          const startBracket = html.indexOf('[', idx);
          let depth = 0;
          let endBracket = -1;
          for (let i = startBracket; i < Math.min(html.length, startBracket + 15000); i++) {
            if (html[i] === '[') depth++;
            else if (html[i] === ']') {
              depth--;
              if (depth === 0) {
                endBracket = i;
                break;
              }
            }
          }
          if (startBracket !== -1 && endBracket !== -1) {
            captionTracks = JSON.parse(html.slice(startBracket, endBracket + 1));
          }
        }
      }
    }

    if (!Array.isArray(captionTracks) || captionTracks.length === 0) {
      clearTimeout(timeout);
      return '';
    }

    // Prefer English track (manual first, then auto-generated), else first track
    const selectedTrack =
      captionTracks.find((t) => /^en/i.test(t.languageCode) && t.kind !== 'asr') ||
      captionTracks.find((t) => /^en/i.test(t.languageCode)) ||
      captionTracks[0];

    const baseUrl: string | undefined = selectedTrack?.baseUrl;
    if (!baseUrl) {
      clearTimeout(timeout);
      return '';
    }

    const trackUrl = baseUrl.includes('fmt=') ? baseUrl : `${baseUrl}&fmt=json3`;
    const trackRes = await fetch(trackUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!trackRes.ok) return '';
    const rawText = await trackRes.text();

    const segments: Array<{ start: number; text: string }> = [];

    if (rawText.trim().startsWith('{')) {
      const json3 = JSON.parse(rawText);
      for (const ev of json3.events || []) {
        if (!ev.segs) continue;
        const line = ev.segs
          .map((s: any) => s.utf8 || '')
          .join('')
          .replace(/\s+/g, ' ')
          .trim();
        if (line && line !== '\n') {
          segments.push({
            start: (ev.tStartMs || 0) / 1000,
            text: decodeHtmlEntities(line),
          });
        }
      }
    } else {
      const regex = /<text start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(rawText)) !== null) {
        const line = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ''));
        if (line) {
          segments.push({ start: parseFloat(m[1]), text: line });
        }
      }
    }

    if (segments.length === 0) return '';

    // Group into Hook (0-60s), Midpoint Sample, and Outro/CTA (last 45s)
    const lastSec = segments[segments.length - 1].start;
    const hookSegs = segments.filter((s) => s.start <= 60).slice(0, 12);
    const midSegs = segments
      .filter((s) => s.start > 60 && s.start < Math.max(90, lastSec - 45))
      .filter((_, idx) => idx % 4 === 0)
      .slice(0, 8);
    const outroSegs = segments.filter((s) => s.start >= Math.max(65, lastSec - 45)).slice(-6);

    const formatGroup = (list: Array<{ start: number; text: string }>) =>
      list.map((s) => `[${formatSecondsToMMSS(s.start)}] ${s.text}`).join(' ');

    const parts: string[] = [];
    if (hookSegs.length > 0) parts.push(`HOOK (0:00-1:00): ${formatGroup(hookSegs).slice(0, 420)}`);
    if (midSegs.length > 0) parts.push(`BODY CADENCE: ${formatGroup(midSegs).slice(0, 320)}`);
    if (outroSegs.length > 0) parts.push(`OUTRO/CTA: ${formatGroup(outroSegs).slice(0, 260)}`);

    return parts.join(' | ');
  } catch {
    clearTimeout(timeout);
    return '';
  }
}

/**
 * Downloads a YouTube video thumbnail JPEG and encodes it as base64 for Vision AI inspection.
 */
export async function fetchThumbnailBase64(
  videoIdOrUrl: string
): Promise<{ base64: string; mimeType: string; url: string } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3200);
  try {
    const url = videoIdOrUrl.startsWith('http')
      ? videoIdOrUrl
      : `https://i.ytimg.com/vi/${videoIdOrUrl}/hqdefault.jpg`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;

    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    return { base64, mimeType: contentType, url };
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

export interface VideoStoryboardSheet {
  base64: string;
  mimeType: string;
  sheetIndex: number;
  url: string;
  label: string;
  /** Grid geometry from the storyboard spec (sheet kind only). */
  cols?: number;
  rows?: number;
  frameWidth?: number;
  frameHeight?: number;
  framesInSheet?: number;
  /** 'sheet' = sprite grid to crop into frames; 'frame' = single frame image. */
  kind?: 'sheet' | 'frame';
}

/**
 * Extracts real sequential YouTube storyboard sprite-sheet JPEGs for a video.
 * Each sheet contains up to 25 chronological frames inside the video, allowing
 * Vision AI to verify actual production style (3D CGI vs 2D illustration vs still images vs stock clips vs camera footage).
 */
export async function fetchVideoStoryboardBase64(
  videoId: string,
  maxSheets: number = 2
): Promise<VideoStoryboardSheet[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    let spec = '';

    // Strategy 1: Innertube WEB player response (consistently includes storyboards.playerStoryboardSpecRenderer.spec)
    try {
      const playerRes = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: 'WEB',
              clientVersion: '2.20240415.01.00',
              hl: 'en',
              gl: 'US',
            },
          },
        }),
        signal: controller.signal,
      });

      if (playerRes.ok) {
        const json: any = await playerRes.json();
        spec = json?.storyboards?.playerStoryboardSpecRenderer?.spec || '';
      }
    } catch {
      // Fall through to watch page HTML fallback
    }

    // Strategy 2: Watch page HTML regex extraction for playerStoryboardSpecRenderer
    if (!spec) {
      const watchRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });

      if (watchRes.ok) {
        const html = await watchRes.text();
        const match = html.match(/"playerStoryboardSpecRenderer"\s*:\s*\{\s*"spec"\s*:\s*"([^"]+)"/);
        if (match && match[1]) {
          spec = match[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
        }
      }
    }

    if (spec) {
      const parts = spec.split('|');
      if (parts.length >= 2) {
        const baseUrlTemplate = parts[0].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
        const levels = parts.slice(1);
        // Spec levels ascend in resolution: width#height#count#cols#rows#...
        // Pick the largest level whose frames are <=480px wide — bigger
        // native frames survive vision-model downscaling; the old fixed
        // level 2 made each frame tiny inside the sheet.
        let levelIdx = levels.length - 1;
        for (let i = levels.length - 1; i >= 0; i -= 1) {
          const w = parseInt(levels[i].split('#')[0], 10) || 0;
          if (w > 0 && w <= 480) { levelIdx = i; break; }
          if (i === 0) levelIdx = 0;
        }
        const levelFields = levels[levelIdx].split('#');

        if (levelFields.length >= 8) {
          const frameWidth = Math.max(0, parseInt(levelFields[0], 10) || 0);
          const frameHeight = Math.max(0, parseInt(levelFields[1], 10) || 0);
          const totalFrames = Math.max(1, parseInt(levelFields[2], 10) || 25);
          const cols = Math.max(1, parseInt(levelFields[3], 10) || 5);
          const rows = Math.max(1, parseInt(levelFields[4], 10) || 5);
          const namePattern = levelFields[6] || 'M$M';
          const sigh = levelFields[7] || '';

          const framesPerSheet = Math.max(1, cols * rows);
          const totalSheets = Math.max(1, Math.ceil(totalFrames / framesPerSheet));

          const candidateIndices = [0];
          if (maxSheets > 1 && totalSheets > 1) {
            candidateIndices.push(Math.floor(totalSheets / 2));
          }

          const fetchedSheets = await Promise.all(
            candidateIndices.slice(0, maxSheets).map(async (sheetIndex) => {
              const sheetName = namePattern.replace('$M', String(sheetIndex));
              let url = baseUrlTemplate
                .replace('$L', String(levelIdx))
                .replace('$N', sheetName);
              if (sigh) {
                url += (url.includes('?') ? '&' : '?') + `sigh=${encodeURIComponent(sigh)}`;
              }

              const res = await fetch(url, { signal: controller.signal });
              if (!res.ok) return null;

              const buf = await res.arrayBuffer();
              const base64 = Buffer.from(buf).toString('base64');
              const mimeType = res.headers.get('content-type') || 'image/jpeg';
              const sheet: VideoStoryboardSheet = {
                base64,
                mimeType,
                sheetIndex,
                url,
                label: sheetIndex === 0 ? 'Opening & Act 1' : 'Mid-Video',
                cols,
                rows,
                frameWidth,
                frameHeight,
                framesInSheet: Math.max(
                  1,
                  Math.min(framesPerSheet, totalFrames - sheetIndex * framesPerSheet)
                ),
                kind: 'sheet',
              };
              return sheet;
            })
          );

          const validSheets = fetchedSheets.filter((s): s is VideoStoryboardSheet => Boolean(s && s.base64));
          if (validSheets.length > 0) {
            clearTimeout(timeout);
            return validSheets;
          }
        }
      }
    }

    clearTimeout(timeout);
  } catch {
    clearTimeout(timeout);
  }

  // Fallback inside Method 2: Fetch YouTube's guaranteed auto-captured internal video frames (25%, 50%, 75%)
  // hosted on public CDN i.ytimg.com (never blocked by watch-page bot checks).
  return fetchInternalVideoFrameCaptures(videoId, maxSheets);
}

/**
 * Fetches YouTube's automatic inside-video frame captures (hq1.jpg = ~25%, hq2.jpg = ~50%, hq3.jpg = ~75%)
 * from i.ytimg.com as a zero-block backup for visual editing inspection.
 */
async function fetchInternalVideoFrameCaptures(
  videoId: string,
  maxFrames: number = 3
): Promise<VideoStoryboardSheet[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  const frameDefs = [
    { file: 'hq1.jpg', label: 'Internal Frame Capture (~25% mark)' },
    { file: 'hq2.jpg', label: 'Internal Frame Capture (~50% mark)' },
    { file: 'hq3.jpg', label: 'Internal Frame Capture (~75% mark)' },
  ].slice(0, Math.max(1, Math.min(3, maxFrames)));

  try {
    const results = await Promise.all(
      frameDefs.map(async (def, idx) => {
        const url = `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${def.file}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        if (buf.byteLength < 1500) return null;
        const frame: VideoStoryboardSheet = {
          base64: Buffer.from(buf).toString('base64'),
          mimeType: res.headers.get('content-type') || 'image/jpeg',
          sheetIndex: idx,
          url,
          label: def.label,
          kind: 'frame',
        };
        return frame;
      })
    );
    clearTimeout(timeout);
    return results.filter((r): r is VideoStoryboardSheet => Boolean(r));
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

export interface DiscoveredTutorialCandidate {
  videoId: string;
  title: string;
  url: string;
  channelName: string;
  thumbnailUrl: string;
  viewsFormatted: string;
  viewCountNum: number;
  publishedAt: string;
  fullDescription: string;
  descriptionSnippet: string;
  extractedLinks: Array<{ label: string; url: string }>;
  chapters: string[];
  mentionsTargetChannel: boolean;
  isFreeAlternative?: boolean;
  relevanceScore: number;
}

function classifyExtractedUrlLabel(rawUrl: string, surroundingLine: string): string {
  const lowerUrl = rawUrl.toLowerCase();
  const cleanLine = surroundingLine
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[:\-–—>|]+$/g, '')
    .trim();

  if (lowerUrl.includes('github.com') || lowerUrl.includes('gist.github.com')) {
    return cleanLine ? `GitHub: ${cleanLine.slice(0, 48)}` : 'GitHub Code / Skill Repo';
  }
  if (lowerUrl.includes('remotion.dev')) return 'Remotion (Code Video Framework)';
  if (lowerUrl.includes('claude.ai') || lowerUrl.includes('anthropic.com')) return 'Claude / Anthropic';
  if (lowerUrl.includes('elevenlabs')) return 'ElevenLabs AI Voice';
  if (lowerUrl.includes('notion.so') || lowerUrl.includes('notion.site')) {
    return cleanLine ? `Notion: ${cleanLine.slice(0, 45)}` : 'Notion Workflow / Prompt Doc';
  }
  if (lowerUrl.includes('docs.google.com') || lowerUrl.includes('drive.google.com')) {
    return cleanLine ? `Google Doc/Drive: ${cleanLine.slice(0, 42)}` : 'Google Drive / Blueprint Doc';
  }
  if (lowerUrl.includes('skool.com') || lowerUrl.includes('discord.gg') || lowerUrl.includes('discord.com')) {
    return cleanLine ? `Community (${cleanLine.slice(0, 36)})` : 'Creator Community / Templates';
  }
  if (lowerUrl.includes('gumroad.com') || lowerUrl.includes('patreon.com')) {
    return cleanLine ? `Creator Resource (${cleanLine.slice(0, 36)})` : 'External Creator Template';
  }
  if (cleanLine && cleanLine.length >= 3) {
    return cleanLine.slice(0, 52);
  }
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'Tutorial Resource Link';
  }
}

export function extractLinksFromDescription(description: string): Array<{ label: string; url: string }> {
  if (!description) return [];
  const seen = new Set<string>();
  const links: Array<{ label: string; url: string }> = [];
  const lines = description.split('\n');

  for (const line of lines) {
    const urls = line.match(/https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi) || [];
    for (let rawUrl of urls) {
      rawUrl = rawUrl.replace(/[),.;!?]+$/, '');
      const lower = rawUrl.toLowerCase();
      // Skip self-promotional social profile clutter unless meaningful tool/code/resource
      if (
        lower.includes('instagram.com/') ||
        lower.includes('tiktok.com/@') ||
        lower.includes('twitter.com/') ||
        lower.includes('x.com/') ||
        lower.includes('youtube.com/@') ||
        lower.includes('howyoutubeworks') ||
        (lower.includes('youtu.be/') && !lower.includes('watch'))
      ) {
        continue;
      }
      if (seen.has(rawUrl)) continue;
      seen.add(rawUrl);
      links.push({
        label: classifyExtractedUrlLabel(rawUrl, line),
        url: rawUrl,
      });
      if (links.length >= 8) return links;
    }
  }
  return links;
}

function isGenuineTutorialTitle(title: string): boolean {
  const lower = title.toLowerCase();
  const hasExplicitGuideWord =
    /\b(how\s+to|tutorial|full\s+guide|complete\s+guide|\bguide\b|rebuilt|rebuild|built\s+with|made\s+with|uses\s+claude|using\s+claude|with\s+claude|claude\s+code|claude\s+plugin|claude\s+skill|remotion|automate[sd]?|workflow|step[\s-]by[\s-]step|blueprint|\bskill\b|reverse\s+engineer)\b/i.test(
      lower
    ) || /\bmak(?:e|ing)\b[\s\S]{0,45}\b(videos?|shorts?|animations?|channel)\b/i.test(lower);

  if (!hasExplicitGuideWord) return false;

  // Reject entertainment/meme Shorts hashtags unless explicitly a creation tutorial
  if (/(#shorts|#funny|#meme|#comedy)\b/i.test(lower) && !/\b(how\s+to|tutorial|claude|guide|workflow)\b/i.test(lower)) {
    return false;
  }

  return true;
}

function isFreeAlternativeWorkaround(title: string, description: string = ''): boolean {
  const titleLower = title.toLowerCase();
  const topDesc = description.slice(0, 220).toLowerCase();
  // Explicit "no Claude / don't pay / 100% free alternative / $0 workaround" videos teach cheap substitutes rather than how the channel actually builds videos
  if (
    /\b(no\s+claude|without\s+claude|stop\s+using\s+claude|skip\s+claude|instead\s+of\s+claude|don'?t\s+need\s+claude|free\s+alternative|100%\s*free|completely\s+free|free\s*(?:&|and)\s*unlimited|free\s+forever|free\s+ai\s+tools?|free\s+method|free\s+claude|for\s+\$0|literally\s+\$0|\$0\s+(?:method|way|ai|tools?))\b/i.test(
      titleLower
    )
  ) {
    return true;
  }
  if (
    /\b(without\s+paying|no\s+claude\s+code|free\s+alternative\s+to\s+claude)\b/i.test(topDesc)
  ) {
    return true;
  }
  return false;
}

function isExplicitStickmanOrCodeMedium(visualMedium?: string, visualEvidenceText?: string): boolean {
  const combined = `${visualMedium || ''} ${visualEvidenceText || ''}`.toLowerCase();
  return /\b(stick\s*man|stick\s*figure|stick\s*character|manim|remotion|programmatic\s+animation|svg\s+code|code[\s-]driven)\b/i.test(
    combined
  );
}

function buildStyleFallbackQueries(
  visualMedium?: string,
  visualEvidenceText?: string,
  isShortsChannel?: boolean
): string[] {
  const combined = `${visualMedium || ''} ${visualEvidenceText || ''}`.toLowerCase();
  const shortOrLong = isShortsChannel ? 'shorts' : 'videos';

  // Only search Claude Code / stickman queries when the channel's visual frames explicitly show stick-figure or programmatic code animation
  if (isExplicitStickmanOrCodeMedium(visualMedium, visualEvidenceText)) {
    if (isShortsChannel) {
      return [
        'how to make viral animated shorts claude code',
        'how to make stickman animated shorts using claude',
        'viral animated shorts claude code remotion workflow',
      ];
    }
    return [
      'how to make 2D stickman animation videos claude code',
      'this channel uses claude code to make animated videos',
      'how to make animated explainer videos claude remotion',
    ];
  }

  // General 2D / cartoon / anime / motion-graphics overlay channels (NOT stickman code channels)
  if (/(cartoon|illustrat|vector|2d|character|anime|cel[\s-]shad)/i.test(combined)) {
    if (/(motion\s+graphics|text\s+overlay|arrow|composi|caption)/i.test(combined)) {
      return [
        `how to edit animated ${shortOrLong} with text overlays motion graphics tutorial`,
        `how to make 2D animated ${shortOrLong} editing workflow capcut after effects`,
      ];
    }
    return [
      `how to make 2D animated ${shortOrLong} tutorial workflow`,
      `how to create 2D cartoon animation ${shortOrLong} step by step`,
    ];
  }

  if (/(3d|cgi|blender|unreal|cinema4d|low[\s-]poly)/i.test(combined)) {
    return isShortsChannel
      ? [
          'how to make viral 3D animated shorts blender AI tutorial',
          'how to make 3D animation YouTube shorts workflow',
        ]
      : [
          'how to make 3D animation YouTube videos blender tutorial',
          'how to make 3D animated explainer videos workflow',
        ];
  }

  if (/(still\s+image|slideshow|ken\s+burns|static\s+image|ai\s+art)/i.test(combined)) {
    return [
      `how to make faceless AI image story ${shortOrLong} tutorial`,
      `how to make ${shortOrLong} with AI images and voiceover workflow`,
    ];
  }

  if (/(stock\s+footage|b-roll|documentary)/i.test(combined)) {
    return [`how to make viral documentary ${shortOrLong} editing workflow AI`];
  }

  const cleanMedium = (visualMedium || 'YouTube')
    .replace(/[+&/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return [`how to make ${cleanMedium} ${shortOrLong} editing workflow tutorial`];
}

interface InnertubeSearchMeta {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  viewCountNum: number;
  viewsFormatted: string;
  publishedAt: string;
  descriptionSnippet: string;
}

function parseViewsTextToNum(text: string): number {
  const digits = (text || '').replace(/[^0-9]/g, '');
  if (digits) return parseInt(digits, 10) || 0;
  return 0;
}

async function innertubeSearchVideos(query: string, limit: number = 12): Promise<InnertubeSearchMeta[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({
        query,
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20240415.01.00',
            hl: 'en',
            gl: 'US',
          },
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];

    const json: any = await res.json();
    const sections =
      json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const results: InnertubeSearchMeta[] = [];

    for (const sec of sections) {
      for (const item of sec?.itemSectionRenderer?.contents || []) {
        const vr = item?.videoRenderer;
        if (!vr?.videoId) continue;
        const title = Array.isArray(vr.title?.runs)
          ? vr.title.runs.map((r: any) => r.text || '').join('')
          : vr.title?.simpleText || '';
        const channelTitle =
          vr.ownerText?.runs?.[0]?.text || vr.longBylineText?.runs?.[0]?.text || 'YouTube Creator';
        const channelId =
          vr.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || '';
        const rawViewsText = vr.viewCountText?.simpleText || '';
        const viewCountNum = parseViewsTextToNum(rawViewsText);
        const snippetRuns = vr.detailedMetadataSnippets?.[0]?.snippetText?.runs;
        const descriptionSnippet = Array.isArray(snippetRuns)
          ? snippetRuns.map((r: any) => r.text || '').join('')
          : '';

        results.push({
          videoId: vr.videoId,
          title,
          channelTitle,
          channelId,
          viewCountNum,
          viewsFormatted: viewCountNum > 0 ? formatViews(viewCountNum) : rawViewsText || 'YouTube',
          publishedAt: vr.publishedTimeText?.simpleText || 'Recent',
          descriptionSnippet,
        });
        if (results.length >= limit) return results;
      }
    }
    return results;
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

/**
 * Searches YouTube for real breakdown & tutorial videos explaining how a target channel's videos are built.
 * Uses zero-quota YouTube Innertube Search first (protecting Data API quota) and enriches full descriptions/links.
 */
export async function searchProductionTutorials(
  channelName: string,
  channelHandle: string,
  channelId: string,
  visualMedium?: string,
  options?: {
    isShortsChannel?: boolean;
    visualEvidenceText?: string;
    skipStyleFallback?: boolean;
    styleQueriesOnly?: boolean;
  }
): Promise<{
  tutorials: DiscoveredTutorialCandidate[];
  queriesUsed: string[];
  usedStyleFallback: boolean;
}> {
  const cleanName =
    channelName
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || channelHandle.replace('@', '');
  const collapsedName = cleanName.replace(/\s+/g, '').toLowerCase();
  const cleanHandle = channelHandle.replace(/^@/, '').toLowerCase();
  const spacedCamelName = channelName
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const primaryQueries = [
    `how to make ${cleanName} videos tutorial`,
    `how to make ${options?.isShortsChannel ? 'shorts' : 'videos'} like ${cleanName}`,
    ...(spacedCamelName && spacedCamelName !== cleanName.toLowerCase()
      ? [`how to make ${options?.isShortsChannel ? 'shorts' : 'videos'} like ${spacedCamelName}`]
      : []),
  ];

  const queriesUsed: string[] = [];
  const rawVideoIds = new Set<string>();
  const innertubeMetaMap = new Map<string, InnertubeSearchMeta>();

  const runSearch = async (q: string, targetSet: Set<string>, excludeSet?: Set<string>) => {
    queriesUsed.push(q);
    // Primary: Zero-quota Innertube search
    const itResults = await innertubeSearchVideos(q, 10);
    if (itResults.length > 0) {
      for (const item of itResults) {
        if (item.channelId !== channelId && !excludeSet?.has(item.videoId)) {
          targetSet.add(item.videoId);
          if (!innertubeMetaMap.has(item.videoId)) {
            innertubeMetaMap.set(item.videoId, item);
          }
        }
      }
      return;
    }

    // Secondary fallback: YouTube Data API search if configured
    if (!isYouTubeApiConfigured()) return;
    try {
      const searchRes = await ytApiGet<any>('search', {
        part: 'snippet',
        type: 'video',
        q,
        maxResults: 6,
        order: 'relevance',
      });
      for (const item of searchRes?.items || []) {
        const vidId = item?.id?.videoId;
        const vidChannelId = item?.snippet?.channelId;
        if (vidId && vidChannelId !== channelId && !excludeSet?.has(vidId)) {
          targetSet.add(vidId);
        }
      }
    } catch (err: any) {
      console.warn(`[YouTubeService] Tutorial search query failed ("${q}"):`, err?.message || err);
    }
  };

  await Promise.all(
    options?.styleQueriesOnly ? [] : primaryQueries.map((q) => runSearch(q, rawVideoIds))
  );

  const isTarget2D = /(2d|stick|cartoon|illustrat|vector)/i.test(
    `${visualMedium || ''} ${options?.visualEvidenceText || ''}`
  );
  const isTarget3D = /\b(3d|cgi|blender|unreal|cinema\s*4d|low[\s-]poly)\b/i.test(
    `${visualMedium || ''} ${options?.visualEvidenceText || ''}`
  ) && !isTarget2D;

  const fetchAndScore = async (ids: string[], usedFallback: boolean): Promise<DiscoveredTutorialCandidate[]> => {
    if (ids.length === 0) return [];
    const targetIds = ids.slice(0, 18);

    // Fetch full descriptions & stats via low-cost videos.list (1 quota unit) when available
    const apiDetailsMap = new Map<string, any>();
    if (isYouTubeApiConfigured()) {
      try {
        const detailsRes = await ytApiGet<any>('videos', {
          part: 'snippet,statistics',
          id: targetIds.join(','),
        });
        for (const v of detailsRes?.items || []) {
          if (v?.id) apiDetailsMap.set(v.id, v);
        }
      } catch (err: any) {
        console.warn('[YouTubeService] Tutorial videos.list fallback to Innertube metadata:', err?.message || err);
      }
    }

    const tutorialKeywordRegex =
      /\b(how to|tutorial|full guide|rebuilt|claude code|claude plugin|claude skill|claude|remotion|html5|canvas|svg|workflow|animation|replicate|blueprint|after effects|blender|capcut|elevenlabs)\b/gi;

    const candidates: DiscoveredTutorialCandidate[] = [];
    for (const vidId of targetIds) {
      const apiItem = apiDetailsMap.get(vidId);
      const itItem = innertubeMetaMap.get(vidId);
      if (!apiItem && !itItem) continue;

      const snippet = apiItem?.snippet || {};
      const vidChannelId = snippet.channelId || itItem?.channelId || '';
      if (vidChannelId && vidChannelId === channelId) continue;

      const title = snippet.title || itItem?.title || 'Tutorial Video';
      const desc = snippet.description || itItem?.descriptionSnippet || '';
      const viewsNum = apiItem
        ? parseInt(apiItem.statistics?.viewCount || '0', 10) || 0
        : itItem?.viewCountNum || 0;

      // Hard filter 1: Reject low-credibility/spam uploads (<200 views when view count is known)
      if (viewsNum > 0 && viewsNum < 200) continue;

      // Hard filter 2: Video title itself MUST be a genuine tutorial/guide/breakdown
      if (!isGenuineTutorialTitle(title)) continue;

      const haystack = `${title}\n${desc}`.toLowerCase();
      const collapsedHaystack = haystack.replace(/\s+/g, '');

      // Hard filter 3: Only mark mentionsTargetChannel if the FULL name/handle appears (no partial word fragments like 'daddy'!)
      const mentionsChannel =
        (cleanName.length >= 4 && haystack.includes(cleanName.toLowerCase())) ||
        (cleanHandle.length >= 4 && haystack.includes(cleanHandle)) ||
        (collapsedName.length >= 5 && collapsedHaystack.includes(collapsedName)) ||
        (spacedCamelName.length >= 6 && haystack.includes(spacedCamelName));

      if (!usedFallback && !mentionsChannel) continue;

      const isFreeAlt = isFreeAlternativeWorkaround(title, desc);

      // Strip negated phrases ("no claude code", "without claude") before counting production-stack keywords
      const sanitizedHaystack = haystack.replace(
        /\b(?:no|without|skip|instead\s+of|not\s+using|don'?t\s+need)\s+claude(?:\s+code)?\b/gi,
        ''
      );
      const kwMatches = sanitizedHaystack.match(tutorialKeywordRegex) || [];
      const uniqueKwCount = new Set(kwMatches.map((k) => k.toLowerCase())).size;

      const isStickmanOrCodeTarget = isExplicitStickmanOrCodeMedium(
        visualMedium,
        options?.visualEvidenceText
      );

      const hasAuthenticCodeStack =
        (mentionsChannel || isStickmanOrCodeTarget) &&
        /\b(claude\s+code|claude\s+plugin|claude\s+skill|remotion|html5\s+canvas)\b/i.test(sanitizedHaystack) &&
        !isFreeAlt;

      // Penalize clear 3D tutorials on 2D channels, 2D stickman tutorials on 3D channels,
      // and unrelated Claude Code / stickman tutorials when the target channel is neither mentioned nor a stickman channel
      const lowerTitle = title.toLowerCase();
      const unrequestedStickmanCodePenalty =
        !mentionsChannel &&
        !isStickmanOrCodeTarget &&
        /\b(claude\s+code|claude|remotion|stickman|stick\s+figure)\b/i.test(lowerTitle)
          ? 70
          : 0;
      const mediumMismatchPenalty =
        (isTarget2D && /\b(3d|blender|unreal|cinema\s*4d)\b/i.test(lowerTitle) && !/\b2d\b/i.test(lowerTitle)) ||
        (isTarget3D && /\b(2d|stickman)\b/i.test(lowerTitle) && !/\b3d\b/i.test(lowerTitle))
          ? 55
          : 0;

      const score =
        (mentionsChannel ? 65 : 0) +
        (hasAuthenticCodeStack ? 28 : 0) +
        uniqueKwCount * 8 +
        Math.min(24, Math.log10(Math.max(10, viewsNum)) * 4) -
        (isFreeAlt ? 80 : 0) -
        mediumMismatchPenalty -
        unrequestedStickmanCodePenalty;

      const chapters = extractDescriptionChapters(desc);
      const extractedLinks = extractLinksFromDescription(desc);

      candidates.push({
        videoId: vidId,
        title,
        url: `https://www.youtube.com/watch?v=${vidId}`,
        channelName: snippet.channelTitle || itItem?.channelTitle || 'YouTube Creator',
        thumbnailUrl:
          snippet.thumbnails?.high?.url ||
          snippet.thumbnails?.medium?.url ||
          `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`,
        viewsFormatted: apiItem ? formatViews(viewsNum) : itItem?.viewsFormatted || 'YouTube',
        viewCountNum: viewsNum,
        publishedAt: snippet.publishedAt
          ? new Date(snippet.publishedAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
          : itItem?.publishedAt || 'Recent',
        fullDescription: desc,
        descriptionSnippet: desc.replace(/\s+/g, ' ').trim().slice(0, 220),
        extractedLinks,
        chapters,
        mentionsTargetChannel: mentionsChannel,
        isFreeAlternative: isFreeAlt,
        relevanceScore: score - (usedFallback ? 10 : 0),
      });
    }

    return candidates.sort((a, b) => b.relevanceScore - a.relevanceScore);
  };

  let scored = options?.styleQueriesOnly ? [] : await fetchAndScore(Array.from(rawVideoIds), false);
  let usedStyleFallback = false;

  const authenticDirectHits = scored.filter((t) => t.mentionsTargetChannel && !t.isFreeAlternative).length;

  // Run style/code-workflow fallback when fewer than 2 authentic direct breakdowns exist (unless skipStyleFallback is set)
  if (!options?.skipStyleFallback && (options?.styleQueriesOnly || authenticDirectHits < 2)) {
    usedStyleFallback = true;
    const styleQueries = buildStyleFallbackQueries(
      visualMedium,
      options?.visualEvidenceText,
      options?.isShortsChannel
    );
    const styleIds = new Set<string>();

    await Promise.all(styleQueries.map((sq) => runSearch(sq, styleIds, rawVideoIds)));

    const styleScored = await fetchAndScore(Array.from(styleIds), true);
    scored = [...scored, ...styleScored].sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  // Drop "free alternative / no Claude Code / $0 knockoff" videos whenever authentic reverse-engineering tutorials exist
  const authenticTutorials = scored.filter((t) => !t.isFreeAlternative);
  const finalTutorials =
    authenticTutorials.length >= 2
      ? authenticTutorials.slice(0, 4)
      : authenticTutorials.length === 1
      ? [...authenticTutorials, ...scored.filter((t) => t.isFreeAlternative)].slice(0, 4)
      : scored.slice(0, 4);

  return {
    tutorials: finalTutorials,
    queriesUsed,
    usedStyleFallback: usedStyleFallback && finalTutorials.filter((t) => t.mentionsTargetChannel).length === 0,
  };
}


