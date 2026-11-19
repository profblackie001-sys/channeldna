import React from 'react';
import {
  Target,
  LayoutGrid,
  Type,
  Image as ImageIcon,
  Scissors,
  GitCommit,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Clock,
  Layers,
  HelpCircle,
  Wand2,
} from 'lucide-react';
import { WorkspaceTab, ChannelAnalysisResult } from '../types';
import { NicheCard } from './NicheCard';

interface WorkspaceOverviewProps {
  analysis: ChannelAnalysisResult;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenMasterPrompt?: () => void;
}

export const WorkspaceOverview: React.FC<WorkspaceOverviewProps> = ({
  analysis,
  onSelectTab,
  onOpenMasterPrompt,
}) => {
  const { niche, contentPillars, videoFormats, titlePatterns, thumbnailPatterns, editingPatterns, pacing, channel } = analysis;

  return (
    <div id="workspace-overview-root" className="space-y-8">
      {/* 1. Prominent Niche Intelligence Card */}
      <NicheCard niche={niche} sampleSize={channel.videoCount} />

      {/* 2. Phase 3 Master Blueprint Banner */}
      <div
        onClick={() => onSelectTab('blueprint')}
        className="p-5 rounded-2xl bg-gradient-to-r from-[#6366F1]/20 via-[#4F46E5]/15 to-[#0B0F19] border border-[#6366F1]/40 hover:border-[#6366F1]/70 transition-all cursor-pointer shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#6366F1]/25 border border-[#6366F1]/50 flex items-center justify-center text-[#6366F1] group-hover:scale-105 transition-transform shrink-0">
            <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#F8FAFC]">
                Master Channel Reverse-Engineering Blueprint
              </h4>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Synthesize 21+ analytical dimensions: Niche blueprint, Title syntax builder, Thumbnail matrix, 5-phase Editing recipe, and 8-step production framework.
            </p>
          </div>
        </div>

        <button className="px-4 py-2 bg-gradient-to-r from-[#6366F1] to-[#4F46E5] hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0 group-hover:shadow-[0_0_24px_rgba(99,102,241,0.5)]">
          <span>Open Blueprint</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ChatGPT / Claude Master Prompt CTA */}
      {onOpenMasterPrompt && (
        <div
          onClick={onOpenMasterPrompt}
          className="p-5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-[#111827] to-[#0B0F19] border border-emerald-500/30 hover:border-emerald-400/60 transition-all cursor-pointer shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
              <Wand2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">
                Copy ChatGPT / Claude Master Prompt (Thumbnails + High-Retention Script)
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1">
                One-click prompt packaged with {channel.name}'s Vision thumbnail rules, title syntax, and spoken retention pacing — paste into any AI chat model.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Get Master Prompt</span>
          </button>
        </div>
      )}

      {/* 3. Phase 2 AI Analyst Prompt Banner */}
      <div
        onClick={() => onSelectTab('chat')}
        className="p-5 rounded-2xl bg-gradient-to-r from-white/[0.04] via-white/[0.02] to-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#6366F1] group-hover:scale-105 transition-transform shrink-0">
            <Sparkles className="w-6 h-6 text-[#6366F1]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#F8FAFC]">
                Channel Reverse Engineering AI Analyst
              </h4>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#6366F1]/20 text-[#6366F1] font-bold border border-[#6366F1]/30">
                AI Chat
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Ask deep questions about {channel.name}'s title syntax, thumbnail rules, editing cut cadence, and retention arcs with grounded evidence.
            </p>
          </div>
        </div>

        <button className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.1] text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0 border border-white/[0.08]">
          <span>Start Analyst Chat</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3. Vector Deep Dive Bento Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">
              Observable Reverse-Engineering Vectors
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Computed across {channel.videoCount} public videos
            </p>
          </div>
          <button
            onClick={() => onSelectTab('dna')}
            className="text-xs font-mono text-[#6366F1] hover:text-[#818CF8] flex items-center gap-1 cursor-pointer"
          >
            View Channel DNA Matrix <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Content Pillars Vector Card */}
          <div
            onClick={() => onSelectTab('content')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8] bg-[#0D111A] px-2 py-0.5 rounded">
                  {contentPillars.length} Pillars
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#10B981] transition-colors">
                Content Pillars & Taxonomy
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                {contentPillars[0]?.name}: {contentPillars[0]?.description}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Dominant: {contentPillars[0]?.percentage}% of catalog</span>
              <span className="text-[#10B981]">Inspect →</span>
            </div>
          </div>

          {/* Title Psychology Vector Card */}
          <div
            onClick={() => onSelectTab('titles')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20">
                  <Type className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8] bg-[#0D111A] px-2 py-0.5 rounded">
                  Avg: {titlePatterns.averageTitleLength} chars
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#F59E0B] transition-colors">
                Title Syntax & Formulas
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2 font-mono">
                Formula: "{titlePatterns.recurringFormulas[0]?.formula || 'How to [X] with [Y]'}"
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Numbers in {titlePatterns.numberFormatsPercent}% of titles</span>
              <span className="text-[#F59E0B]">Inspect →</span>
            </div>
          </div>

          {/* Thumbnail Mechanics Vector Card */}
          <div
            onClick={() => onSelectTab('thumbnails')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#F43F5E]/10 text-[#F43F5E] border border-[#F43F5E]/20">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8] bg-[#0D111A] px-2 py-0.5 rounded">
                  {thumbnailPatterns.templates.length} Templates
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#F43F5E] transition-colors">
                Thumbnail Design System
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                {thumbnailPatterns.composition} • {thumbnailPatterns.textAmount} text density
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Lead: {thumbnailPatterns.templates[0]?.name || 'Template A'}</span>
              <span className="text-[#F43F5E]">Gallery →</span>
            </div>
          </div>

          {/* Editing & Cadence Vector Card */}
          <div
            onClick={() => onSelectTab('editing')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#8B5CF6]/10 text-[#8B5CF6] border border-[#8B5CF6]/20">
                  <Scissors className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8] bg-[#0D111A] px-2 py-0.5 rounded">
                  {editingPatterns.shotCutFrequency}
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#8B5CF6] transition-colors">
                Editing & Cut Cadence
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                {editingPatterns.bRollPercent}% B-roll, {editingPatterns.approxShotDuration} avg shot duration, {editingPatterns.jumpCutsUsage}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Pacing: {pacing.overallCadence}</span>
              <span className="text-[#8B5CF6]">Inspect →</span>
            </div>
          </div>

          {/* Retention Architecture Vector Card */}
          <div
            onClick={() => onSelectTab('structure')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#06B6D4]/10 text-[#06B6D4] border border-[#06B6D4]/20">
                  <GitCommit className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#94A3B8] bg-[#0D111A] px-2 py-0.5 rounded">
                  Hook to CTA
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#06B6D4] transition-colors">
                Retention Arc & Structure
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                0-30s Hook → Problem Context → Step Breakdown → Payoff → Fast Outro
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Interactive Timeline</span>
              <span className="text-[#06B6D4]">Timeline →</span>
            </div>
          </div>

          {/* Master Channel DNA Vector Card */}
          <div
            onClick={() => onSelectTab('dna')}
            className="p-5 rounded-2xl bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#6366F1]/10 text-[#6366F1] border border-[#6366F1]/20">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/20 px-2 py-0.5 rounded">
                  {analysis.channelDNA.confidence?.overall}% Confidence
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#6366F1] transition-colors">
                Channel DNA Matrix
              </h4>
              <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                Synthesized blueprint combining all observable mechanics with verified evidence tags.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
              <span>Export & JSON</span>
              <span className="text-[#6366F1]">Explore →</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Core Content Pillars Table */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <div>
            <h4 className="text-sm font-bold text-[#F8FAFC]">
              Observable Content Pillars
            </h4>
            <p className="text-xs text-[#94A3B8]">
              Thematic franchises organizing the channel’s output
            </p>
          </div>
          <span className="text-xs font-mono text-[#64748B]">
            {contentPillars.length} Core Pillars
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {contentPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-[#0D111A] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#F8FAFC]">
                    {pillar.name}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20">
                    {pillar.percentage}%
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed mb-3">
                  {pillar.description}
                </p>
              </div>

              <div className="pt-2 border-t border-white/[0.04] text-[10px] font-mono text-[#64748B]">
                {pillar.videoCount} sample videos analyzed
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
