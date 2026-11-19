import React, { useState, useEffect, useMemo } from 'react';
import {
  Flame,
  Search,
  TrendingUp,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  Compass,
  Play,
  Users,
  Clock,
  BarChart3,
} from 'lucide-react';
import {
  OutlierRadarPreset,
  OutlierFilterParams,
  OutlierCandidateItem,
  OutlierScanResult,
} from '../types';
import { authFetch } from '../utils/authFetch';

interface OutlierRadarViewProps {
  onReverseEngineerChannel: (channelUrl: string) => void;
}

const DEFAULT_PRESETS: OutlierRadarPreset[] = [
  {
    id: 'speculative-science',
    label: 'Speculative Science & Paradoxes',
    tagline: '2D/3D illustrated what-if scenarios, human evolution & cosmic paradoxes (BrainZap style)',
    seedQueries: ['what if humans evolved', 'what happens if you fell into', 'scientific paradox explained'],
    estimatedRpmRange: '$6.50 – $14.00 RPM',
    typicalFormat: '2D Illustrated / Animated Explainer (6–14 mins)',
  },
  {
    id: 'bizarre-history',
    label: 'Untold & Bizarre History',
    tagline: 'Immersive micro-documentaries on ancient survival, forgotten civilizations & historical anomalies',
    seedQueries: ['how people survived in medieval', 'worst punishment in ancient history'],
    estimatedRpmRange: '$7.00 – $15.50 RPM',
    typicalFormat: 'Faceless Narrative + Archival/AI Visuals (10–22 mins)',
  },
  {
    id: 'dark-psychology',
    label: 'Dark Psychology & Human Behavior',
    tagline: 'High-retention video essays on social dynamics, cognitive biases & philosophical frameworks',
    seedQueries: ['dark psychology explained', 'why intelligent people struggle'],
    estimatedRpmRange: '$8.00 – $16.00 RPM',
    typicalFormat: 'Minimalist Motion Graphics & Essay Voiceover (8–16 mins)',
  },
  {
    id: 'ai-wealth-tech',
    label: 'AI, Automation & Hidden Economics',
    tagline: 'Case studies on unusual business models, AI leverage & quiet monopolies',
    seedQueries: ['how this boring business makes millions', 'hidden monopoly explained'],
    estimatedRpmRange: '$14.00 – $32.00 RPM',
    typicalFormat: 'Kinetic Data Storytelling & Screen Breakdown (8–15 mins)',
  },
  {
    id: 'engineering-space',
    label: 'Engineering, Megaprojects & Space',
    tagline: 'Visual breakdowns of extreme physics, engineering disasters & deep-space discoveries',
    seedQueries: ['engineering disaster explained', 'why this megaproject failed'],
    estimatedRpmRange: '$9.00 – $18.50 RPM',
    typicalFormat: '3D Diagram / Map & Documentary Voiceover (10–18 mins)',
  },
  {
    id: 'internet-mysteries',
    label: 'Internet Mysteries & Deep Dives',
    tagline: 'Investigative storytelling on digital lore, strange disappearances & rise-and-fall sagas',
    seedQueries: ['unsolved internet mystery documentary', 'the bizarre rise and fall of'],
    estimatedRpmRange: '$6.00 – $13.00 RPM',
    typicalFormat: 'Investigative Chapter Documentary (12–28 mins)',
  },
];

type SortCriterion = 'multiplier' | 'score' | 'velocity' | 'smallestSubs';

export const OutlierRadarView: React.FC<OutlierRadarViewProps> = ({
  onReverseEngineerChannel,
}) => {
  const [presets, setPresets] = useState<OutlierRadarPreset[]>(DEFAULT_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('speculative-science');
  const [customQuery, setCustomQuery] = useState<string>('');

  const [maxSubscribers, setMaxSubscribers] = useState<number>(100000);
  const [daysAgo, setDaysAgo] = useState<number>(60);
  const [minMultiplier, setMinMultiplier] = useState<number>(2);
  const [videoFormat, setVideoFormat] = useState<'longform' | 'shorts' | 'all'>('longform');
  const [sortBy, setSortBy] = useState<SortCriterion>('multiplier');

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<OutlierScanResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/outliers/presets')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.presets && Array.isArray(data.presets) && data.presets.length > 0) {
          setPresets(data.presets);
        }
      })
      .catch(() => {});
  }, []);

  const executeScan = async (overrideParams?: Partial<OutlierFilterParams>) => {
    setIsScanning(true);
    setScanError(null);

    const payload: OutlierFilterParams = {
      query: overrideParams?.query !== undefined ? overrideParams.query : customQuery.trim(),
      presetId:
        overrideParams?.presetId !== undefined
          ? overrideParams.presetId
          : customQuery.trim()
          ? undefined
          : selectedPresetId,
      maxSubscribers:
        overrideParams?.maxSubscribers !== undefined ? overrideParams.maxSubscribers : maxSubscribers,
      daysAgo: overrideParams?.daysAgo !== undefined ? overrideParams.daysAgo : daysAgo,
      minMultiplier:
        overrideParams?.minMultiplier !== undefined ? overrideParams.minMultiplier : minMultiplier,
      videoFormat: overrideParams?.videoFormat !== undefined ? overrideParams.videoFormat : videoFormat,
    };

    try {
      const res = await authFetch('/api/outliers/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Failed to scan YouTube outliers (${res.status})`);
      }

      setScanResult(data as OutlierScanResult);
    } catch (err: any) {
      setScanError(err.message || 'Could not complete YouTube outlier scan.');
    } finally {
      setIsScanning(false);
    }
  };

  // Run initial scan on mount
  useEffect(() => {
    executeScan({ presetId: 'speculative-science', query: '' });
  }, []);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    setCustomQuery('');
    executeScan({ presetId, query: '' });
  };

  const handleCustomSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim()) return;
    executeScan({ query: customQuery.trim(), presetId: undefined });
  };

  const handleCopyIdea = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const sortedOutliers = useMemo(() => {
    if (!scanResult?.outliers) return [];
    const list = [...scanResult.outliers];
    if (sortBy === 'multiplier') {
      return list.sort((a, b) => b.outlierMultiplier - a.outlierMultiplier);
    }
    if (sortBy === 'score') {
      return list.sort((a, b) => b.breakoutScore - a.breakoutScore);
    }
    if (sortBy === 'velocity') {
      return list.sort((a, b) => b.viewsPerDay - a.viewsPerDay);
    }
    if (sortBy === 'smallestSubs') {
      return list.sort((a, b) => a.subscriberCount - b.subscriberCount);
    }
    return list;
  }, [scanResult, sortBy]);

  const activePreset = presets.find((p) => p.id === selectedPresetId);

  return (
    <div className="flex-1 bg-[#080B12] text-[#F8FAFC] pb-16">
      {/* Top Command Header */}
      <section className="border-b border-white/[0.08] bg-[#0B0F19]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                <Flame className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Live YouTube Breakout Intelligence</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="text-[#94A3B8]">Real-Time Outlier Multiplier Engine</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Outlier Radar & Viral Niche Finder
              </h1>
              <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
                Spot emerging YouTube channels with low subscriber counts generating disproportionate viral views. Filter by subscriber ceiling, upload recency, and views-to-subscriber multiplier, then reverse-engineer their full Channel DNA in one click.
              </p>
            </div>

            {/* Custom Seed Keyword Search Form */}
            <form onSubmit={handleCustomSearchSubmit} className="w-full lg:w-[440px]">
              <label htmlFor="outlier-custom-query" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Scan Any Custom Topic, Seed Keyword, or Micro-Niche
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="outlier-custom-query"
                    type="text"
                    value={customQuery}
                    onChange={(e) => setCustomQuery(e.target.value)}
                    placeholder="e.g. ancient survival, stoic philosophy, quantum paradox..."
                    className="w-full pl-10 pr-3.5 py-2.5 bg-[#080B12] border border-white/[0.12] focus:border-[#6366F1] rounded-lg text-xs text-white placeholder-[#64748B] outline-none transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isScanning}
                  className="px-4 py-2.5 bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1.5"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Scanning...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-3.5 h-3.5" />
                      <span>Scan Niche</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Curated High-RPM Breakout Radar Presets */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-[#94A3B8]">
                High-RPM Faceless & Creator Breakout Radars (1-Click Scan)
              </span>
              {activePreset && !customQuery && (
                <div className="hidden sm:flex items-center gap-2 text-xs text-[#94A3B8]">
                  <span>Est. Monetization: <strong className="text-emerald-400 font-mono">{activePreset.estimatedRpmRange}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Format: <strong className="text-white">{activePreset.typicalFormat}</strong></span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {presets.map((preset) => {
                const isSelected = !customQuery && selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#151C2A] border-[#6366F1] shadow-sm'
                        : 'bg-[#080B12]/70 border-white/[0.08] hover:border-white/20 hover:bg-[#111726]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {preset.label}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                        {preset.estimatedRpmRange.split(' ')[0]} RPM
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8] line-clamp-1">
                      {preset.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Precision Interactive Filter Controls */}
          <div className="mt-5 pt-5 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* Filter 1: Max Subscribers */}
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span className="text-xs text-[#94A3B8] font-medium">Channel Size:</span>
                <div className="flex items-center bg-[#080B12] p-0.5 rounded-lg border border-white/[0.08] overflow-x-auto max-w-full">
                  {[
                    { label: '< 25K', val: 25000 },
                    { label: '< 100K', val: 100000 },
                    { label: '< 500K', val: 500000 },
                    { label: 'Any', val: 0 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        setMaxSubscribers(opt.val);
                        executeScan({ maxSubscribers: opt.val });
                      }}
                      className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        maxSubscribers === opt.val
                          ? 'bg-[#1E293B] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter 2: Upload Recency */}
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span className="text-xs text-[#94A3B8] font-medium">Published:</span>
                <div className="flex items-center bg-[#080B12] p-0.5 rounded-lg border border-white/[0.08] overflow-x-auto max-w-full">
                  {[
                    { label: '14d', val: 14 },
                    { label: '30d', val: 30 },
                    { label: '60d', val: 60 },
                    { label: '180d', val: 180 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        setDaysAgo(opt.val);
                        executeScan({ daysAgo: opt.val });
                      }}
                      className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        daysAgo === opt.val
                          ? 'bg-[#1E293B] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter 3: Min Multiplier */}
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span className="text-xs text-[#94A3B8] font-medium">Min Outlier:</span>
                <div className="flex items-center bg-[#080B12] p-0.5 rounded-lg border border-white/[0.08] overflow-x-auto max-w-full">
                  {[
                    { label: '2x+', val: 2 },
                    { label: '5x+', val: 5 },
                    { label: '10x+', val: 10 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        setMinMultiplier(opt.val);
                        executeScan({ minMultiplier: opt.val });
                      }}
                      className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        minMultiplier === opt.val
                          ? 'bg-[#1E293B] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter 4: Format */}
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span className="text-xs text-[#94A3B8] font-medium">Format:</span>
                <div className="flex items-center bg-[#080B12] p-0.5 rounded-lg border border-white/[0.08] overflow-x-auto max-w-full">
                  {[
                    { label: 'Long-Form', val: 'longform' as const },
                    { label: 'Shorts', val: 'shorts' as const },
                    { label: 'All', val: 'all' as const },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => {
                        setVideoFormat(opt.val);
                        executeScan({ videoFormat: opt.val });
                      }}
                      className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        videoFormat === opt.val
                          ? 'bg-[#1E293B] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sort Order Selector */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              <span className="text-xs text-[#94A3B8] font-medium shrink-0">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortCriterion)}
                className="flex-1 sm:flex-none min-w-0 max-w-full bg-[#080B12] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none cursor-pointer"
              >
                <option value="multiplier">Outlier Multiplier (Views ÷ Subs)</option>
                <option value="score">Breakout Opportunity Score (0–99)</option>
                <option value="velocity">View Velocity (Views / Day)</option>
                <option value="smallestSubs">Smallest Channel Subscribers</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Market Telemetry Summary Bar */}
        {scanResult && !isScanning && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-xl bg-[#0D111A] border border-white/[0.08] mb-6">
            <div>
              <div className="text-xs text-[#94A3B8]">Peak Viral Outlier</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-emerald-400 tabular-nums">
                {scanResult.marketSummary.highestMultiplier}x Subs
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Views-to-subscriber ratio
              </div>
            </div>

            <div>
              <div className="text-xs text-[#94A3B8]">Fastest Daily Velocity</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-white tabular-nums">
                {scanResult.marketSummary.fastestVelocityPerDay.toLocaleString()}/day
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Sustained daily view momentum
              </div>
            </div>

            <div>
              <div className="text-xs text-[#94A3B8]">Repeatable Niche Channels</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-[#818CF8] tabular-nums">
                {scanResult.marketSummary.repeatableChannelsCount} of {sortedOutliers.length}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Channels with multi-video traction
              </div>
            </div>

            <div>
              <div className="text-xs text-[#94A3B8]">Fresh Breakout Channels</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums">
                {scanResult.marketSummary.freshChannelsCount} channels
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Under 35 total lifetime uploads
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {isScanning && (
          <div className="py-20 text-center bg-[#0D111A] rounded-xl border border-white/[0.08]">
            <RefreshCw className="w-8 h-8 text-[#6366F1] animate-spin mx-auto mb-3" />
            <h3 className="text-base font-bold text-white">
              Scanning YouTube for Breakout Channels...
            </h3>
            <p className="text-xs text-[#94A3B8] mt-1 max-w-md mx-auto">
              Comparing view velocity, subscriber ratios, and repeatable viral topics across recent uploads.
            </p>
          </div>
        )}

        {/* Error State */}
        {scanError && !isScanning && (
          <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/30 text-center">
            <p className="text-sm font-semibold text-rose-300">{scanError}</p>
            <button
              type="button"
              onClick={() => executeScan()}
              className="mt-3 px-4 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Retry Scan
            </button>
          </div>
        )}

        {/* Outlier Cards Grid */}
        {!isScanning && sortedOutliers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedOutliers.map((item) => {
              const isHighOutlier = item.outlierMultiplier >= 10;
              const isMediumOutlier = item.outlierMultiplier >= 3;

              return (
                <article
                  key={item.videoId}
                  className="bg-[#0D111A] border border-white/[0.08] hover:border-white/20 rounded-xl overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div>
                    {/* 16:9 Video Thumbnail & Outlier Multiplier Overlay */}
                    <div className="relative aspect-video bg-[#080B12] overflow-hidden group">
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#080B12] via-transparent to-black/40" />

                      {/* Top-Left Outlier Multiplier */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#080B12]/90 backdrop-blur-md border border-white/15">
                        <TrendingUp
                          className={`w-3.5 h-3.5 ${
                            isHighOutlier
                              ? 'text-emerald-400'
                              : isMediumOutlier
                              ? 'text-amber-400'
                              : 'text-[#818CF8]'
                          }`}
                        />
                        <span
                          className={`text-xs font-bold font-mono tabular-nums ${
                            isHighOutlier
                              ? 'text-emerald-400'
                              : isMediumOutlier
                              ? 'text-amber-300'
                              : 'text-white'
                          }`}
                        >
                          {item.outlierMultiplier}x OUTLIER
                        </span>
                      </div>

                      {/* Top-Right Breakout Opportunity Score */}
                      <div className="absolute top-3 right-3 px-2 py-1 rounded-md bg-[#080B12]/90 backdrop-blur-md border border-white/10 text-[11px] font-mono text-[#F8FAFC] tabular-nums">
                        Score <strong className="text-emerald-400">{item.breakoutScore}</strong>/99
                      </div>

                      {/* Bottom Metadata Bar on Thumbnail */}
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white">
                        <span className="bg-black/75 px-2 py-0.5 rounded">
                          {item.viewsFormatted} · {item.viewsPerDayFormatted}
                        </span>
                        <span className="bg-black/75 px-2 py-0.5 rounded">
                          {item.duration}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4">
                      {/* Unboxed Kicker Metadata Line */}
                      <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] mb-1.5">
                        <span className="text-emerald-400 font-medium">
                          {item.repeatabilityStatus}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.publishedDaysAgo}d ago</span>
                        {item.isFreshChannel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-medium">
                              Fresh Channel ({item.totalChannelVideos} vids)
                            </span>
                          </>
                        )}
                      </div>

                      {/* Video Title */}
                      <a
                        href={item.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-bold text-white hover:text-[#818CF8] transition-colors line-clamp-2 leading-snug"
                      >
                        {item.title}
                      </a>

                      {/* Channel Vitals Strip */}
                      <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.channelAvatarUrl ? (
                            <img
                              src={item.channelAvatarUrl}
                              alt={item.channelName}
                              className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-[#1E293B] flex items-center justify-center text-xs font-bold text-white shrink-0">
                              {item.channelName.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.channelName}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {item.channelHandle}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="text-xs font-bold text-white">
                            {item.subscriberFormatted} subs
                          </div>
                          <div className="text-[10px] text-[#94A3B8]">
                            Avg {item.channelAvgViewsFormatted}/vid
                          </div>
                        </div>
                      </div>

                      {/* AI Strategic Breakdown */}
                      <div className="mt-3.5 p-3 rounded-lg bg-[#080B12] border border-white/[0.06] space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#94A3B8] truncate">
                            Style: <strong className="text-white">{item.aiInsight.productionStyle}</strong>
                          </span>
                          <span
                            className={`font-semibold shrink-0 ml-2 ${
                              item.aiInsight.replicability === 'Easy'
                                ? 'text-emerald-400'
                                : item.aiInsight.replicability === 'Medium'
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {item.aiInsight.replicability} to Make
                          </span>
                        </div>

                        <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                          <strong className="text-[#CBD5E1]">Why it blew up:</strong>{' '}
                          {item.aiInsight.whyItWentViral}
                        </p>

                        {/* Spin-Off Video Idea */}
                        <div className="pt-2 border-t border-white/[0.06] flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="block text-[10px] uppercase tracking-wider text-[#6366F1] font-semibold">
                              Spin-Off Video Title to Film Next
                            </span>
                            <p className="text-xs font-medium text-white mt-0.5 leading-snug">
                              "{item.aiInsight.spinOffIdea}"
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyIdea(item.videoId, item.aiInsight.spinOffIdea)}
                            className="p-1.5 text-[#94A3B8] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded transition-colors cursor-pointer shrink-0"
                            title="Copy spin-off title idea"
                          >
                            {copiedId === item.videoId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReverseEngineerChannel(item.channelUrl)}
                      className="flex-1 py-2 px-3 bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Reverse Engineer Channel DNA</span>
                    </button>

                    <a
                      href={item.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-2.5 bg-[#151C2A] hover:bg-[#1E293B] text-[#CBD5E1] hover:text-white border border-white/[0.08] rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                      title="Watch breakout video on YouTube"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
