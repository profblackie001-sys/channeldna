import React from 'react';
import {
  Target,
  LayoutGrid,
  Type,
  Image as ImageIcon,
  Scissors,
  GitCommit,
  Sparkles,
  MessageSquare,
  FileCode2,
  TrendingUp,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { WorkspaceTab, ChannelAnalysisResult } from '../types';
import { formatConfidencePercent } from '../formatProfile';
import { NicheCard } from './NicheCard';
import { ThumbnailGallery } from './ThumbnailGallery';
import { EditingTimeline } from './EditingTimeline';

interface VectorDetailViewProps {
  tab: WorkspaceTab;
  analysis: ChannelAnalysisResult | null;
  onTriggerAnalyze?: () => void;
}

export const VectorDetailView: React.FC<VectorDetailViewProps> = ({
  tab,
  analysis,
  onTriggerAnalyze,
}) => {
  if (!analysis) {
    return (
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-12 text-center space-y-4">
        <Sparkles className="w-8 h-8 text-[#6366F1] mx-auto animate-pulse" />
        <h3 className="text-base font-bold text-[#F8FAFC]">
          No Active Channel Analysis
        </h3>
        <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
          Run an analysis on any public YouTube channel to populate this vector breakdown.
        </p>
        <button
          onClick={onTriggerAnalyze}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#6366F1] hover:bg-[#4F46E5] transition-all cursor-pointer inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>Analyze Channel</span>
        </button>
      </div>
    );
  }

  // 1. NICHE VECTOR
  if (tab === 'niche') {
    return (
      <div className="space-y-6">
        <NicheCard niche={analysis.niche} sampleSize={analysis.channel.videoCount} />
      </div>
    );
  }

  // 2. CONTENT PILLARS & TOPICS
  if (tab === 'content') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              Content Pillars & Topic Taxonomy
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Observable franchise pillars and topic clusters identified across {analysis.channel.videoCount} videos.
            </p>
          </div>
        </div>

        {/* Content Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.contentPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-[#F8FAFC]">{pillar.name}</span>
                  <span className="px-2 py-0.5 rounded text-xs font-mono bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20 font-bold">
                    {pillar.percentage}% of Catalog
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed mb-4">
                  {pillar.description}
                </p>

                <div className="space-y-1 bg-[#0D111A] p-3 rounded-xl border border-white/[0.04]">
                  <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
                    Representative Video Examples:
                  </span>
                  {pillar.exampleVideos.map((ex, i) => (
                    <p key={i} className="text-xs text-[#F8FAFC] truncate font-sans">
                      • {ex}
                    </p>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.04] text-[10px] font-mono text-[#64748B]">
                Sample count: {pillar.videoCount} videos
              </div>
            </div>
          ))}
        </div>

        {/* Topic Clusters */}
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            Observed Topic Clusters & Frequencies
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analysis.topicClusters.map((cluster) => (
              <div
                key={cluster.id}
                className="bg-[#0D111A] border border-white/[0.06] rounded-xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F8FAFC]">{cluster.topic}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#6366F1]/10 text-[#6366F1]">
                    {cluster.relativeFrequency} Freq
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#94A3B8]">
                  {cluster.videoCount} videos ({cluster.percentage}%)
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 3. TITLE SYNTAX & FORMULAS
  if (tab === 'titles') {
    const { titlePatterns } = analysis;
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
            Title Syntax, Psychology & Recurring Formulas
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Character lengths, curiosity framing, power words, and repeatable formulas.
          </p>
        </div>

        {/* Title Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
            <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
              AVG CHARACTER LENGTH
            </span>
            <div className="text-xl font-bold font-mono text-[#F8FAFC]">
              {titlePatterns.averageTitleLength} chars
            </div>
          </div>
          <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
            <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
              NUMBER IN TITLE %
            </span>
            <div className="text-xl font-bold font-mono text-[#10B981]">
              {titlePatterns.numberFormatsPercent}%
            </div>
          </div>
          <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
            <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
              QUESTION FORMATS %
            </span>
            <div className="text-xl font-bold font-mono text-[#F59E0B]">
              {titlePatterns.questionFormatsPercent}%
            </div>
          </div>
          <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
            <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
              EMOTIONAL INTENSITY
            </span>
            <div className="text-xl font-bold font-mono text-[#6366F1]">
              {titlePatterns.emotionalIntensity}
            </div>
          </div>
        </div>

        {/* Recurring Formulas */}
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            Observed Repeatable Title Formulas
          </h3>
          <div className="space-y-3">
            {titlePatterns.recurringFormulas.map((form, i) => (
              <div
                key={i}
                className="bg-[#0D111A] border border-white/[0.06] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#6366F1] font-bold block mb-1">
                    Formula #{i + 1} ({form.frequency} Frequency)
                  </span>
                  <p className="text-sm font-mono font-bold text-[#F8FAFC]">
                    "{form.formula}"
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Example: <span className="text-[#10B981] font-sans">"{form.example}"</span>
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded text-xs font-mono bg-[#151C2A] text-[#94A3B8] border border-white/[0.08] shrink-0">
                  Observed in {form.observedCount} videos
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Common Keywords and phrases */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5">
            <span className="text-xs font-mono uppercase text-[#64748B] block mb-3">
              HIGH-FREQUENCY KEYWORDS
            </span>
            <div className="flex flex-wrap gap-2">
              {titlePatterns.commonWords.map((word, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-lg text-xs font-mono bg-[#0D111A] text-[#F8FAFC] border border-white/[0.08]"
                >
                  {word}
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-5">
            <span className="text-xs font-mono uppercase text-[#64748B] block mb-3">
              REPEATED HOOK PHRASES
            </span>
            <div className="flex flex-wrap gap-2">
              {titlePatterns.repeatedPhrases.map((phrase, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-lg text-xs font-mono bg-[#0D111A] text-[#F59E0B] border border-[#F59E0B]/20"
                >
                  "{phrase}"
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. THUMBNAILS
  if (tab === 'thumbnails') {
    return (
      <ThumbnailGallery
        thumbnailPatterns={analysis.thumbnailPatterns}
        videos={analysis.videos}
      />
    );
  }

  // 5. EDITING
  if (tab === 'editing') {
    return (
      <EditingTimeline
        videoStructures={analysis.videoStructures}
        editingPatterns={analysis.editingPatterns}
        analysis={analysis}
        channelHandle={analysis.channel.handle}
      />
    );
  }

  // 6. VIDEO STRUCTURE
  if (tab === 'structure') {
    return (
      <EditingTimeline
        videoStructures={analysis.videoStructures}
        editingPatterns={analysis.editingPatterns}
        analysis={analysis}
        channelHandle={analysis.channel.handle}
      />
    );
  }

  // 7. PACING
  if (tab === 'pacing') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
            Pacing Cadence & Pattern Interrupt Dynamics
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Quantifying cognitive load, visual change rates, and retention anchors.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-3">
            <span className="text-[10px] font-mono uppercase text-[#6366F1] font-bold">
              OVERALL CADENCE
            </span>
            <h3 className="text-xl font-bold text-[#F8FAFC]">
              {analysis.pacing.overallCadence}
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Opening Velocity: {analysis.pacing.openingVelocity}
            </p>
          </div>

          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-3">
            <span className="text-[10px] font-mono uppercase text-[#10B981] font-bold">
              VISUAL REFRESH RATE
            </span>
            <h3 className="text-xl font-bold text-[#F8FAFC]">
              {analysis.pacing.visualChangeRate}
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Pattern Interrupts: {analysis.pacing.patternInterruptions}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 8. PERFORMANCE OBSERVATIONS
  if (tab === 'performance') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
            Observable Performance & Outlier Patterns
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Sample correlations observed across video views, formats, and title choices.
          </p>
        </div>

        <div className="space-y-4">
          {analysis.performanceObservations.map((obs, i) => (
            <div
              key={i}
              className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-mono uppercase font-bold bg-[#6366F1]/10 text-[#6366F1] border border-[#6366F1]/20">
                  {obs.type} Correlation
                </span>
                <span className="text-xs font-mono text-[#10B981]">
                  Confidence: {formatConfidencePercent(obs.confidence)}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#F8FAFC]">
                {obs.observation}
              </p>
              <p className="text-xs text-[#64748B] font-mono italic">
                Note: {obs.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 9. CHAT
  if (tab === 'chat') {
    return (
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#6366F1]/10 border border-[#6366F1]/20 flex items-center justify-center mx-auto text-[#6366F1]">
          <MessageSquare className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-[#F8FAFC]">
          Channel Strategy AI Analyst
        </h3>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Query scripting formulas, test new title ideas against the creator's patterns, and build retention hooks grounded in the channel's uploads.
        </p>
      </div>
    );
  }

  // 10. BLUEPRINT
  if (tab === 'blueprint') {
    return (
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#10B981]/10 border border-[#10B981]/20 flex items-center justify-center mx-auto text-[#10B981]">
          <FileCode2 className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-[#F8FAFC]">
          Reproducible Creator Blueprint
        </h3>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          Compile all title formulas, thumbnail templates, and pacing timelines into an exportable step-by-step production playbook.
        </p>
      </div>
    );
  }

  return null;
};
