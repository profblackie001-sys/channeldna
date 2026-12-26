import { getYouTubeApiKey, parseIsoDuration, formatViews } from './youtubeService';
import { getAIProvider } from './ai/index';
import {
  OutlierRadarPreset,
  OutlierFilterParams,
  OutlierCandidateItem,
  OutlierScanResult,
  OutlierAIInsight,
} from '../src/types';

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export const OUTLIER_RADAR_PRESETS: OutlierRadarPreset[] = [
  {
    id: 'speculative-science',
    label: 'Speculative Science & Paradoxes',
    tagline: '2D/3D illustrated what-if scenarios, human evolution & cosmic paradoxes (BrainZap / Kurzgesagt style)',
    seedQueries: [
      'what if humans evolved',
      'what happens if you fell into',
      'scientific paradox explained',
    ],
    estimatedRpmRange: '$6.50 – $14.00 RPM',
    typicalFormat: '2D Illustrated / Animated Explainer (6–14 mins)',
  },
  {
    id: 'bizarre-history',
    label: 'Untold & Bizarre History',
    tagline: 'Immersive micro-documentaries on ancient survival, forgotten civilizations & historical anomalies',
    seedQueries: [
      'how people survived in medieval',
      'worst punishment in ancient history',
      'forgotten historical event documentary',
    ],
    estimatedRpmRange: '$7.00 – $15.50 RPM',
    typicalFormat: 'Faceless Narrative + Archival/AI Visuals (10–22 mins)',
  },
  {
    id: 'dark-psychology',
    label: 'Dark Psychology & Human Behavior',
    tagline: 'High-retention video essays on social dynamics, cognitive biases & philosophical frameworks',
    seedQueries: [
      'dark psychology explained',
      'why intelligent people struggle',
      'machiavellianism psychology',
    ],
    estimatedRpmRange: '$8.00 – $16.00 RPM',
    typicalFormat: 'Minimalist Motion Graphics & Essay Voiceover (8–16 mins)',
  },
  {
    id: 'ai-wealth-tech',
    label: 'AI, Automation & Hidden Economics',
    tagline: 'Case studies on unusual business models, AI leverage & quiet monopolies',
    seedQueries: [
      'how this boring business makes millions',
      'hidden monopoly explained',
      'one person ai business breakdown',
    ],
    estimatedRpmRange: '$14.00 – $32.00 RPM',
    typicalFormat: 'Kinetic Data Storytelling & Screen Breakdown (8–15 mins)',
  },
  {
    id: 'engineering-space',
    label: 'Engineering, Megaprojects & Space',
    tagline: 'Visual breakdowns of extreme physics, engineering disasters & deep-space discoveries',
    seedQueries: [
      'engineering disaster explained',
      'why this megaproject failed',
      'strangest planet discovered',
    ],
    estimatedRpmRange: '$9.00 – $18.50 RPM',
    typicalFormat: '3D Diagram / Map & Documentary Voiceover (10–18 mins)',
  },
  {
    id: 'internet-mysteries',
    label: 'Internet Mysteries & Deep Dives',
    tagline: 'Investigative storytelling on digital lore, strange disappearances & rise-and-fall sagas',
    seedQueries: [
      'unsolved internet mystery documentary',
      'the bizarre rise and fall of',
      'strangest disappearance explained',
    ],
    estimatedRpmRange: '$6.00 – $13.00 RPM',
    typicalFormat: 'Investigative Chapter Documentary (12–28 mins)',
  },
];

// 10-minute in-memory cache to save YouTube Data API quota on repeated scans
const outlierScanCache = new Map<string, { timestamp: number; data: OutlierScanResult }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function formatCompactCount(num: number, suffix = ''): string {
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B' + suffix;
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M' + suffix;
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K' + suffix;
  }
  return num.toLocaleString() + suffix;
}

async function ytGet<T = any>(endpoint: string, params: Record<string, string | number>): Promise<T> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    throw new Error('YOUTUBE_API_KEY is not configured.');
  }

  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).length > 0) {
      url.searchParams.set(k, String(v));
    }
  }
  url.searchParams.set('key', apiKey);

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`YouTube API error (${endpoint}): ${msg}`);
  }
  return data as T;
}

function buildHeuristicOutlierInsight(
  title: string,
  channelName: string,
  outlierMultiplier: number,
  isFreshChannel: boolean,
  presetLabel?: string
): OutlierAIInsight {
  const lower = title.toLowerCase();
  let productionStyle = 'Faceless Voiceover + Visual Storytelling';
  let replicability: 'Easy' | 'Medium' | 'Hard' = 'Easy';

  if (/animation|evolved|what if|human|sun|planet|black hole|paradox/i.test(lower)) {
    productionStyle = '2D Illustrated / Animated Scenario Explainer';
    replicability = 'Easy';
  } else if (/medieval|ancient|history|survived|civilization|century/i.test(lower)) {
    productionStyle = 'Immersive Historical Narrative + AI/Archival Visuals';
    replicability = 'Easy';
  } else if (/psychology|mind|intelligent|behavior|social|stoic/i.test(lower)) {
    productionStyle = 'Minimalist Motion Graphics & Essay Narration';
    replicability = 'Easy';
  } else if (/business|million|monopoly|company|money|economy|ai/i.test(lower)) {
    productionStyle = 'Kinetic Data & Case-Study Documentary';
    replicability = 'Medium';
  } else if (/engineering|disaster|megaproject|machine|physics/i.test(lower)) {
    productionStyle = '3D Technical Diagram & Documentary Breakdown';
    replicability = 'Medium';
  }

  const coreTopicWords = title
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 4)
    .join(' ');

  return {
    nicheLabel: presetLabel || 'High-Curiosity Explainer',
    productionStyle,
    replicability,
    whyItWentViral: `Achieved a ${outlierMultiplier}x views-to-subscriber breakout by pairing an immediate curiosity gap ("${title.slice(0, 58)}${title.length > 58 ? '...' : ''}") with ${isFreshChannel ? 'a fresh low-upload channel that the algorithm pushed purely on click-through & retention.' : 'a proven repeatable topic angle.'}`,
    spinOffIdea: `What Happens When ${coreTopicWords || channelName} Goes Too Far? (The Hidden Truth)`,
  };
}

/**
 * Single-call AI enrichment for the top discovered breakout videos
 */
async function enrichOutliersWithAI(
  candidates: OutlierCandidateItem[],
  queryContext: string
): Promise<void> {
  if (candidates.length === 0) return;
  const topSlice = candidates.slice(0, 8);

  const listText = topSlice
    .map(
      (c, i) =>
        `${i + 1}. Video: "${c.title}" | Channel: ${c.channelName} (${c.subscriberFormatted} subs, ${c.totalChannelVideos} total uploads) | Views: ${c.viewsFormatted} (${c.outlierMultiplier}x outlier, ${c.viewsPerDayFormatted}/day)`
    )
    .join('\n');

  const prompt = `You are a YouTube Outlier & Viral Niche Strategist. Analyze these ${topSlice.length} real breakout YouTube videos (small/emerging channels getting massive views in "${queryContext}"):
${listText}

For each item (1 to ${topSlice.length}), return a concise JSON array of objects with:
- "index": number (1 to ${topSlice.length})
- "nicheLabel": specific 2-4 word micro-niche name
- "productionStyle": concise production format (e.g. "2D Illustrated Faceless Explainer", "Archival Mini-Doc + Voiceover", "Kinetic Essay")
- "replicability": "Easy", "Medium", or "Hard" for a solo creator to replicate
- "whyItWentViral": 1 sharp sentence explaining the psychological hook & why the algorithm pushed this video far beyond its subscriber base
- "spinOffIdea": 1 specific, high-CTR spin-off video title a creator should make next in this exact micro-niche

Return ONLY valid JSON array:
[
  {
    "index": 1,
    "nicheLabel": "...",
    "productionStyle": "...",
    "replicability": "Easy",
    "whyItWentViral": "...",
    "spinOffIdea": "..."
  }
]`;

  try {
    const provider = getAIProvider();
    const enriched = await provider.generateStructured<
      Array<{
        index: number;
        nicheLabel: string;
        productionStyle: string;
        replicability: 'Easy' | 'Medium' | 'Hard';
        whyItWentViral: string;
        spinOffIdea: string;
      }>
    >(prompt, undefined, {
      temperature: 0.25,
      maxTokens: 1600,
    });

    if (Array.isArray(enriched)) {
      for (const item of enriched) {
        const target = topSlice[(item.index || 1) - 1];
        if (target && item.whyItWentViral && item.spinOffIdea) {
          target.aiInsight = {
            nicheLabel: item.nicheLabel || target.aiInsight.nicheLabel,
            productionStyle: item.productionStyle || target.aiInsight.productionStyle,
            replicability:
              item.replicability === 'Easy' || item.replicability === 'Medium' || item.replicability === 'Hard'
                ? item.replicability
                : target.aiInsight.replicability,
            whyItWentViral: item.whyItWentViral,
            spinOffIdea: item.spinOffIdea,
          };
        }
      }
    }
  } catch (err) {
    console.log('[OutlierRadar] Using deterministic strategic insights fallback:', (err as any)?.message || err);
  }
}

/**
 * Main Outlier Radar & Viral Niche Discovery Pipeline
 */
function normalizeOutlierScanParams(rawParams: Partial<OutlierFilterParams>) {
  const preset = OUTLIER_RADAR_PRESETS.find((p) => p.id === rawParams.presetId);
  const customQuery = (rawParams.query || '').trim();

  const filters: OutlierFilterParams = {
    query: customQuery,
    presetId: preset?.id || (customQuery ? undefined : 'speculative-science'),
    maxSubscribers: typeof rawParams.maxSubscribers === 'number' ? rawParams.maxSubscribers : 100000,
    daysAgo: typeof rawParams.daysAgo === 'number' && rawParams.daysAgo > 0 ? rawParams.daysAgo : 60,
    minMultiplier: typeof rawParams.minMultiplier === 'number' && rawParams.minMultiplier > 0 ? rawParams.minMultiplier : 2,
    videoFormat: rawParams.videoFormat || 'longform',
  };

  const activePreset = OUTLIER_RADAR_PRESETS.find((p) => p.id === filters.presetId);
  const seedQueries = customQuery
    ? [customQuery]
    : activePreset
    ? activePreset.seedQueries.slice(0, 2)
    : OUTLIER_RADAR_PRESETS[0].seedQueries.slice(0, 2);

  const queryDisplay = customQuery || activePreset?.label || 'Speculative Science & Paradoxes';
  const cacheKey = JSON.stringify({ seedQueries, filters });
  return { customQuery, filters, activePreset, seedQueries, queryDisplay, cacheKey };
}

/** True when an identical scan is still fresh in cache (no API cost to serve). */
export function hasFreshCachedOutlierScan(rawParams: Partial<OutlierFilterParams>): boolean {
  const { cacheKey } = normalizeOutlierScanParams(rawParams);
  const cached = outlierScanCache.get(cacheKey);
  return Boolean(cached && Date.now() - cached.timestamp < CACHE_TTL_MS);
}

export async function scanYouTubeOutliers(rawParams: Partial<OutlierFilterParams>): Promise<OutlierScanResult> {
  const { filters, activePreset, seedQueries, queryDisplay, cacheKey } =
    normalizeOutlierScanParams(rawParams);

  const cached = outlierScanCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const publishedAfterDate = new Date(Date.now() - filters.daysAgo * 24 * 60 * 60 * 1000).toISOString();

  // Map videoFormat to YouTube API videoDuration parameter ('medium' is 4-20m, 'short' is <4m)
  const ytDurationParam =
    filters.videoFormat === 'shorts'
      ? 'short'
      : filters.videoFormat === 'longform'
      ? 'medium'
      : 'any';

  // 1. Run parallel search queries (both relevance & viewCount orders) to capture small breakout channels + high-velocity hits
  const searchTasks: Promise<any>[] = [];
  for (const q of seedQueries) {
    searchTasks.push(
      ytGet('search', {
        part: 'id',
        type: 'video',
        q,
        publishedAfter: publishedAfterDate,
        order: 'relevance',
        videoDuration: ytDurationParam,
        relevanceLanguage: 'en',
        maxResults: 35,
      })
    );
    searchTasks.push(
      ytGet('search', {
        part: 'id',
        type: 'video',
        q,
        publishedAfter: publishedAfterDate,
        order: 'viewCount',
        videoDuration: ytDurationParam,
        relevanceLanguage: 'en',
        maxResults: 25,
      })
    );
  }

  const searchResponses = await Promise.allSettled(searchTasks);
  const uniqueVideoIds = new Set<string>();

  for (const res of searchResponses) {
    if (res.status === 'fulfilled' && Array.isArray(res.value?.items)) {
      for (const item of res.value.items) {
        const vidId = item?.id?.videoId;
        if (vidId) uniqueVideoIds.add(vidId);
      }
    }
  }

  const videoIdList = Array.from(uniqueVideoIds).slice(0, 90);
  if (videoIdList.length === 0) {
    throw new Error(`No recent YouTube videos found for "${queryDisplay}". Try a broader keyword or timeframe.`);
  }

  // 2. Batch hydrate full video details (views, likes, duration, channelId)
  const rawVideos: any[] = [];
  for (let i = 0; i < videoIdList.length; i += 50) {
    const chunk = videoIdList.slice(i, i + 50);
    const vData = await ytGet('videos', {
      part: 'snippet,contentDetails,statistics',
      id: chunk.join(','),
    });
    if (Array.isArray(vData?.items)) {
      rawVideos.push(...vData.items);
    }
  }

  // 3. Batch hydrate parent channel statistics (subscriberCount, videoCount, viewCount)
  const uniqueChannelIds = Array.from(
    new Set(rawVideos.map((v) => v?.snippet?.channelId).filter(Boolean))
  ) as string[];

  const channelMap = new Map<string, any>();
  for (let i = 0; i < uniqueChannelIds.length; i += 50) {
    const chunk = uniqueChannelIds.slice(i, i + 50);
    const cData = await ytGet('channels', {
      part: 'snippet,statistics',
      id: chunk.join(','),
    });
    for (const ch of cData?.items || []) {
      channelMap.set(ch.id, ch);
    }
  }

  // 4. Compute Outlier Multiplier, View Velocity, Freshness & Repeatability Score for each video
  const allEvaluated: OutlierCandidateItem[] = [];
  const nowMs = Date.now();

  for (const v of rawVideos) {
    const vSnippet = v.snippet || {};
    const vStats = v.statistics || {};
    const vContent = v.contentDetails || {};
    const ch = channelMap.get(vSnippet.channelId);
    if (!ch) continue;

    const chSnippet = ch.snippet || {};
    const chStats = ch.statistics || {};

    const { seconds: durationSeconds, formatted: duration } = parseIsoDuration(vContent.duration);

    // Filter by format duration
    if (filters.videoFormat === 'longform' && durationSeconds > 0 && durationSeconds < 120) {
      continue;
    }
    if (filters.videoFormat === 'shorts' && durationSeconds > 95) {
      continue;
    }

    const viewsCount = Number(vStats.viewCount || 0);
    if (viewsCount < 1000) continue; // Ignore videos with negligible views

    const likesCount = Number(vStats.likeCount || 0);
    const subscriberCount = Number(chStats.subscriberCount || 0);
    const totalChannelVideos = Math.max(1, Number(chStats.videoCount || 1));
    const totalChannelViews = Number(chStats.viewCount || viewsCount);

    const publishedMs = vSnippet.publishedAt ? new Date(vSnippet.publishedAt).getTime() : nowMs;
    const publishedDaysAgo = Math.max(1, Math.round((nowMs - publishedMs) / (1000 * 60 * 60 * 24)));

    const effectiveSubFloor = Math.max(subscriberCount, 150);
    const outlierMultiplier = Number((viewsCount / effectiveSubFloor).toFixed(1));

    const channelAvgViews = Math.round(totalChannelViews / totalChannelVideos);
    const vsChannelAvgMultiplier = Number((viewsCount / Math.max(channelAvgViews, 200)).toFixed(1));
    const viewsPerDay = Math.round(viewsCount / publishedDaysAgo);
    const isFreshChannel = totalChannelVideos <= 35;

    let repeatabilityStatus: OutlierCandidateItem['repeatabilityStatus'] = 'Single-Video Breakout';
    if (channelAvgViews >= effectiveSubFloor * 0.75 && totalChannelVideos >= 3) {
      repeatabilityStatus = 'Repeatable Breakout Niche';
    } else if (channelAvgViews >= effectiveSubFloor * 0.35 || vsChannelAvgMultiplier >= 2.5) {
      repeatabilityStatus = 'Rising Multi-Hit Channel';
    }

    // Composite Breakout Opportunity Score (0 - 99)
    const multScore = Math.min(45, Math.log2(Math.max(1, outlierMultiplier) + 1) * 11);
    const velocityScore = Math.min(25, Math.log10(Math.max(10, viewsPerDay)) * 5.5);
    const freshScore = isFreshChannel ? 15 : totalChannelVideos <= 75 ? 8 : 3;
    const repeatScore =
      repeatabilityStatus === 'Repeatable Breakout Niche'
        ? 14
        : repeatabilityStatus === 'Rising Multi-Hit Channel'
        ? 9
        : 4;

    const breakoutScore = Math.min(99, Math.max(52, Math.round(multScore + velocityScore + freshScore + repeatScore)));

    const customUrl = chSnippet.customUrl || '';
    const channelHandle = customUrl
      ? customUrl.startsWith('@')
        ? customUrl
        : `@${customUrl}`
      : `@${(chSnippet.title || ch.id).replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;

    const thumbUrl =
      vSnippet.thumbnails?.maxres?.url ||
      vSnippet.thumbnails?.standard?.url ||
      vSnippet.thumbnails?.high?.url ||
      `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;

    const channelName = chSnippet.title || channelHandle;

    allEvaluated.push({
      videoId: v.id,
      videoUrl: `https://www.youtube.com/watch?v=${v.id}`,
      title: vSnippet.title || 'Untitled Video',
      thumbnailUrl: thumbUrl,
      publishedAt: new Date(publishedMs).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      publishedDaysAgo,
      duration,
      durationSeconds,
      viewsCount,
      viewsFormatted: formatViews(viewsCount),
      likesCount,
      viewsPerDay,
      viewsPerDayFormatted: `${formatCompactCount(viewsPerDay)}/day`,
      channelId: ch.id,
      channelName,
      channelHandle,
      channelUrl: `https://www.youtube.com/${channelHandle}`,
      channelAvatarUrl:
        chSnippet.thumbnails?.medium?.url ||
        chSnippet.thumbnails?.default?.url ||
        '',
      subscriberCount,
      subscriberFormatted: formatCompactCount(subscriberCount),
      totalChannelVideos,
      totalChannelViews,
      channelAvgViews,
      channelAvgViewsFormatted: formatCompactCount(channelAvgViews),
      outlierMultiplier,
      vsChannelAvgMultiplier,
      breakoutScore,
      isFreshChannel,
      repeatabilityStatus,
      aiInsight: buildHeuristicOutlierInsight(
        vSnippet.title || '',
        channelName,
        outlierMultiplier,
        isFreshChannel,
        activePreset?.label
      ),
    });
  }

  // 5. Apply user's subscriber cap & multiplier filter, with graceful fallback if ultra-strict filter yields < 4 results
  let filtered = allEvaluated.filter((item) => {
    const passesSubCap =
      filters.maxSubscribers <= 0 || item.subscriberCount <= filters.maxSubscribers;
    const passesMultiplier = item.outlierMultiplier >= filters.minMultiplier;
    return passesSubCap && passesMultiplier;
  });

  // If strict filter yielded fewer than 5 items, progressively include the next best high-multiplier outliers so the user always gets actionable discoveries
  if (filtered.length < 5) {
    const relaxed = allEvaluated
      .filter((item) => !filtered.some((f) => f.videoId === item.videoId))
      .sort((a, b) => b.outlierMultiplier - a.outlierMultiplier || b.breakoutScore - a.breakoutScore);
    filtered = [...filtered, ...relaxed].slice(0, 14);
  }

  // Deduplicate by channelId (keep highest outlier video per channel so 1 channel doesn't dominate the whole grid)
  const bestPerChannel = new Map<string, OutlierCandidateItem>();
  for (const item of filtered) {
    const existing = bestPerChannel.get(item.channelId);
    if (!existing || item.outlierMultiplier > existing.outlierMultiplier) {
      bestPerChannel.set(item.channelId, item);
    }
  }

  const finalOutliers = Array.from(bestPerChannel.values())
    .sort((a, b) => b.outlierMultiplier - a.outlierMultiplier || b.breakoutScore - a.breakoutScore)
    .slice(0, 15);

  // 6. Enrich top results with AI Strategic Insights ("Why It Blew Up" + "Spin-Off Video Idea")
  await enrichOutliersWithAI(finalOutliers, queryDisplay);

  const highestMultiplier =
    finalOutliers.length > 0 ? Math.max(...finalOutliers.map((o) => o.outlierMultiplier)) : 0;
  const fastestVelocityPerDay =
    finalOutliers.length > 0 ? Math.max(...finalOutliers.map((o) => o.viewsPerDay)) : 0;
  const repeatableChannelsCount = finalOutliers.filter(
    (o) => o.repeatabilityStatus === 'Repeatable Breakout Niche' || o.repeatabilityStatus === 'Rising Multi-Hit Channel'
  ).length;
  const freshChannelsCount = finalOutliers.filter((o) => o.isFreshChannel).length;

  const result: OutlierScanResult = {
    queryUsed: queryDisplay,
    presetLabel: activePreset?.label,
    scannedVideosCount: rawVideos.length,
    scannedChannelsCount: uniqueChannelIds.length,
    filtersApplied: filters,
    outliers: finalOutliers,
    marketSummary: {
      topBreakoutNiche: finalOutliers[0]?.aiInsight?.nicheLabel || queryDisplay,
      highestMultiplier,
      fastestVelocityPerDay,
      repeatableChannelsCount,
      freshChannelsCount,
    },
    scannedAt: new Date().toISOString(),
  };

  outlierScanCache.set(cacheKey, { timestamp: Date.now(), data: result });
  return result;
}
