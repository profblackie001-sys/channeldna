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
        className="p-5 rounded-2xl bg-gradient-to-r from-[#5E6AD2]/20 via-[#4C58B8]/15 to-[#0E0E10] border border-white/[0.1] hover:border-white/[0.1] transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#5E6AD2]/25 border border-white/[0.1] flex items-center justify-center text-[#9BA3E8] group-hover:scale-105 transition-transform shrink-0">
            <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#FAFAFA]">
                Master Channel Reverse-Engineering Blueprint
              </h4>
            </div>
            <p className="text-xs text-[#A8A8B0] mt-1">
              Synthesize 21+ analytical dimensions: Niche blueprint, Title syntax builder, Thumbnail matrix, 5-phase Editing recipe, and 8-step production framework.
            </p>
          </div>
        </div>

        <button className="px-4 py-2 bg-[#5E6AD2] hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0 group-">
          <span>Open Blueprint</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* ChatGPT / Claude Master Prompt CTA */}
      {onOpenMasterPrompt && (
        <div
          onClick={onOpenMasterPrompt}
          className="p-5 rounded-2xl bg-[#141416] border border-emerald-500/30 hover:border-emerald-400/60 transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
              <Wand2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#FAFAFA]">
                Copy ChatGPT / Claude Master Prompt (Thumbnails + High-Retention Script)
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1">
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
        className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-[#9BA3E8] group-hover:scale-105 transition-transform shrink-0">
            <Sparkles className="w-6 h-6 text-[#9BA3E8]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-[#FAFAFA]">
                Channel Reverse Engineering AI Analyst
              </h4>
              <span className="px-2 py-0.5 rounded text-xs font-mono uppercase bg-white/[0.04] text-[#9BA3E8] font-bold border border-white/[0.1]">
                AI Chat
              </span>
            </div>
            <p className="text-xs text-[#A8A8B0] mt-1">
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
            <h3 className="text-base font-bold text-[#FAFAFA]">
              Observable Reverse-Engineering Vectors
            </h3>
            <p className="text-xs text-[#A8A8B0]">
              Computed across {channel.videoCount} public videos
            </p>
          </div>
          <button
            onClick={() => onSelectTab('dna')}
            className="text-xs font-mono text-[#9BA3E8] hover:text-[#9BA3E8] flex items-center gap-1 cursor-pointer"
          >
            View Channel DNA Matrix <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Content Pillars Vector Card */}
          <div
            onClick={() => onSelectTab('content')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#A8A8B0] bg-[#101012] px-2 py-0.5 rounded">
                  {contentPillars.length} Pillars
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#10B981] transition-colors">
                Content Pillars & Taxonomy
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2">
                {contentPillars[0]?.name}: {contentPillars[0]?.description}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Dominant: {contentPillars[0]?.percentage}% of catalog</span>
              <span className="text-[#10B981]">Inspect →</span>
            </div>
          </div>

          {/* Title Psychology Vector Card */}
          <div
            onClick={() => onSelectTab('titles')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20">
                  <Type className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#A8A8B0] bg-[#101012] px-2 py-0.5 rounded">
                  Avg: {titlePatterns.averageTitleLength} chars
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#F59E0B] transition-colors">
                Title Syntax & Formulas
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2 font-mono">
                Formula: "{titlePatterns.recurringFormulas[0]?.formula || 'How to [X] with [Y]'}"
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Numbers in {titlePatterns.numberFormatsPercent}% of titles</span>
              <span className="text-[#F59E0B]">Inspect →</span>
            </div>
          </div>

          {/* Thumbnail Mechanics Vector Card */}
          <div
            onClick={() => onSelectTab('thumbnails')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#F43F5E]/10 text-[#F43F5E] border border-[#F43F5E]/20">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#A8A8B0] bg-[#101012] px-2 py-0.5 rounded">
                  {thumbnailPatterns.templates.length} Templates
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#F43F5E] transition-colors">
                Thumbnail Design System
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2">
                {thumbnailPatterns.composition} • {thumbnailPatterns.textAmount} text density
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Lead: {thumbnailPatterns.templates[0]?.name || 'Template A'}</span>
              <span className="text-[#F43F5E]">Gallery →</span>
            </div>
          </div>

          {/* Editing & Cadence Vector Card */}
          <div
            onClick={() => onSelectTab('editing')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                  <Scissors className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#A8A8B0] bg-[#101012] px-2 py-0.5 rounded">
                  {editingPatterns.shotCutFrequency}
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#9BA3E8] transition-colors">
                Editing & Cut Cadence
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2">
                {editingPatterns.bRollPercent}% B-roll, {editingPatterns.approxShotDuration} avg shot duration, {editingPatterns.jumpCutsUsage}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Pacing: {pacing.overallCadence}</span>
              <span className="text-[#9BA3E8]">Inspect →</span>
            </div>
          </div>

          {/* Retention Architecture Vector Card */}
          <div
            onClick={() => onSelectTab('structure')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-[#9BA3E8]/10 text-[#9BA3E8] border border-[#9BA3E8]/20">
                  <GitCommit className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#A8A8B0] bg-[#101012] px-2 py-0.5 rounded">
                  Hook to CTA
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#9BA3E8] transition-colors">
                Retention Arc & Structure
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2">
                0-30s Hook → Problem Context → Step Breakdown → Payoff → Fast Outro
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Interactive Timeline</span>
              <span className="text-[#9BA3E8]">Timeline →</span>
            </div>
          </div>

          {/* Master Channel DNA Vector Card */}
          <div
            onClick={() => onSelectTab('dna')}
            className="p-5 rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/20 transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-xl bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/20 px-2 py-0.5 rounded">
                  {analysis.channelDNA.confidence?.overall}% Confidence
                </span>
              </div>
              <h4 className="text-sm font-bold text-[#FAFAFA] group-hover:text-[#9BA3E8] transition-colors">
                Channel DNA Matrix
              </h4>
              <p className="text-xs text-[#A8A8B0] mt-1 line-clamp-2">
                Synthesized blueprint combining all observable mechanics with verified evidence tags.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>Export & JSON</span>
              <span className="text-[#9BA3E8]">Explore →</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Core Content Pillars Table */}
      <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <div>
            <h4 className="text-sm font-bold text-[#FAFAFA]">
              Observable Content Pillars
            </h4>
            <p className="text-xs text-[#A8A8B0]">
              Thematic franchises organizing the channel’s output
            </p>
          </div>
          <span className="text-xs font-mono text-[#8F8F98]">
            {contentPillars.length} Core Pillars
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {contentPillars.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-[#101012] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#FAFAFA]">
                    {pillar.name}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-mono bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20">
                    {pillar.percentage}%
                  </span>
                </div>
                <p className="text-xs text-[#A8A8B0] leading-relaxed mb-3">
                  {pillar.description}
                </p>
              </div>

              <div className="pt-2 border-t border-white/[0.04] text-xs font-mono text-[#8F8F98]">
                {pillar.videoCount} sample videos analyzed
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
