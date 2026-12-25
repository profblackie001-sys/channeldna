import crypto from 'crypto';
import { DiscoveredChannel, DiscoveredVideo } from '../youtubeService';
import {
  ChannelAnalysisResult,
  NicheAnalysis,
  ContentPillar,
  TopicCluster,
  VideoFormat,
  TitlePatterns,
  ThumbnailPatterns,
  EditingPatterns,
  VideoStructure,
  PerformanceObservation,
  ChannelDNA,
} from '../../src/types';
import { ANALYSIS_SCHEMA_VERSION, isCurrentAnalysis } from '../../src/analysisVersion';

/**
 * Deterministic hash generator for channel input data
 */
export function computeChannelDataHash(
  channel: DiscoveredChannel,
  videos: DiscoveredVideo[]
): string {
  const payload = [
    `schema-v${ANALYSIS_SCHEMA_VERSION}`,
    channel.id,
    channel.handle.toLowerCase(),
    channel.name,
    videos.length,
    videos.slice(0, 10).map((v) => `${v.id}:${v.title}:${v.publicViews || ''}`).join('|'),
  ].join(':::');

  return crypto.createHash('sha256').update(payload).digest('hex').substring(0, 16);
}

export interface CachedAnalysisEntry {
  hash: string;
  timestamp: number;
  data: ChannelAnalysisResult;
}

export interface SectionCacheEntry<T> {
  hash: string;
  timestamp: number;
  data: T;
}

/**
 * In-memory multi-tier AI Cache for TubeReverse
 */
export class AICacheManager {
  private fullAnalysisCache = new Map<string, CachedAnalysisEntry>();
  private nicheCache = new Map<string, SectionCacheEntry<NicheAnalysis>>();
  private titleCache = new Map<string, SectionCacheEntry<TitlePatterns>>();
  private thumbnailCache = new Map<string, SectionCacheEntry<ThumbnailPatterns>>();
  private editingCache = new Map<string, SectionCacheEntry<EditingPatterns>>();
  private contentCache = new Map<string, SectionCacheEntry<{ pillars: ContentPillar[]; topics: TopicCluster[]; formats: VideoFormat[] }>>();
  private performanceCache = new Map<string, SectionCacheEntry<PerformanceObservation[]>>();
  private dnaCache = new Map<string, SectionCacheEntry<ChannelDNA>>();

  // Cache TTL: 2 hours by default
  private ttlMs = 2 * 60 * 60 * 1000;

  getChannelAnalysis(channelId: string, currentHash?: string): ChannelAnalysisResult | null {
    const key = channelId.toLowerCase();
    const entry = this.fullAnalysisCache.get(key);
    if (!entry) return null;
    if (!isCurrentAnalysis(entry.data)) {
      this.fullAnalysisCache.delete(key);
      return null;
    }

    // Check expiration
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.fullAnalysisCache.delete(key);
      return null;
    }

    // If currentHash is provided, verify it matches
    if (currentHash && entry.hash !== currentHash) {
      return null;
    }

    return entry.data;
  }

  setChannelAnalysis(channelId: string, hash: string, data: ChannelAnalysisResult): void {
    const key = channelId.toLowerCase();
    this.fullAnalysisCache.set(key, {
      hash,
      timestamp: Date.now(),
      data,
    });
  }

  getNiche(channelId: string, currentHash?: string): NicheAnalysis | null {
    const entry = this.nicheCache.get(channelId.toLowerCase());
    if (!entry || (currentHash && entry.hash !== currentHash)) return null;
    return entry.data;
  }

  setNiche(channelId: string, hash: string, data: NicheAnalysis): void {
    this.nicheCache.set(channelId.toLowerCase(), { hash, timestamp: Date.now(), data });
  }

  getTitles(channelId: string, currentHash?: string): TitlePatterns | null {
    const entry = this.titleCache.get(channelId.toLowerCase());
    if (!entry || (currentHash && entry.hash !== currentHash)) return null;
    return entry.data;
  }

  setTitles(channelId: string, hash: string, data: TitlePatterns): void {
    this.titleCache.set(channelId.toLowerCase(), { hash, timestamp: Date.now(), data });
  }

  getThumbnails(channelId: string, currentHash?: string): ThumbnailPatterns | null {
    const entry = this.thumbnailCache.get(channelId.toLowerCase());
    if (!entry || (currentHash && entry.hash !== currentHash)) return null;
    return entry.data;
  }

  setThumbnails(channelId: string, hash: string, data: ThumbnailPatterns): void {
    this.thumbnailCache.set(channelId.toLowerCase(), { hash, timestamp: Date.now(), data });
  }

  getEditing(channelId: string, currentHash?: string): EditingPatterns | null {
    const entry = this.editingCache.get(channelId.toLowerCase());
    if (!entry || (currentHash && entry.hash !== currentHash)) return null;
    return entry.data;
  }

  setEditing(channelId: string, hash: string, data: EditingPatterns): void {
    this.editingCache.set(channelId.toLowerCase(), { hash, timestamp: Date.now(), data });
  }

  invalidate(channelId: string): void {
    const key = channelId.toLowerCase();
    this.fullAnalysisCache.delete(key);
    this.nicheCache.delete(key);
    this.titleCache.delete(key);
    this.thumbnailCache.delete(key);
    this.editingCache.delete(key);
    this.contentCache.delete(key);
    this.performanceCache.delete(key);
    this.dnaCache.delete(key);
  }

  size(): number {
    return this.fullAnalysisCache.size;
  }
}

export const globalAICache = new AICacheManager();
