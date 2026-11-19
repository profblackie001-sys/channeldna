import { DiscoveredChannel, DiscoveredVideo } from "./youtubeService";
import { ChannelAnalysisResult } from "../src/types";
import { generateChannelDNA } from "./ai/analysisPipeline";

/**
 * Runs deep multi-vector reverse engineering analysis across collected YouTube videos
 * using the production Phase 4 AI Pipeline with OpenRouter/Gemini, multi-vector reasoning, and deterministic caching.
 */
export async function runChannelReverseEngineering(
  channel: DiscoveredChannel,
  videos: DiscoveredVideo[],
  options?: { depth?: string; forceRegenerate?: boolean }
): Promise<ChannelAnalysisResult> {
  const allowNativeVideo = options?.depth === 'Deep';
  return generateChannelDNA(channel, videos, Boolean(options?.forceRegenerate), undefined, {
    allowNativeVideo,
  });
}

