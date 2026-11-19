import React from 'react';
import {
  Sparkles,
  Cpu,
  CheckCircle2,
  Clock,
  Dna,
  Layers,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { ChannelAnalysisResult, WorkspaceTab } from '../types';

interface WorkspaceInsightsPanelProps {
  channelHandle?: string;
  analysis: ChannelAnalysisResult | null;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export const WorkspaceInsightsPanel: React.FC<WorkspaceInsightsPanelProps> = ({
  channelHandle = '@channel',
  analysis,
  onSelectTab,
}) => {
  const confidence = analysis?.channelDNA?.confidence?.overall || 0;

  const analysisVectors = [
    { label: 'Category & Sub-niche', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
    { label: 'Title Syntax Formulas', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
    { label: 'Thumbnail Visual Layouts', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
    { label: 'Editing Pacing (Cuts/min)', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
    { label: 'Video Hook Retention Arcs', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
    { label: 'Recurring Content Pillars', status: analysis ? 'Extracted' : 'Pending', isDone: !!analysis },
  ];

  return (
    <aside
      id="workspace-right-panel"
      className="hidden xl:flex w-80 shrink-0 bg-[#0D111A] border-l border-white/[0.08] p-5 flex-col justify-between h-[calc(100vh-4rem)] sticky top-16 select-none overflow-y-auto space-y-6"
    >
      <div className="space-y-6">
        {/* Panel Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#6366F1]" />
            <h3 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
              Insights Panel
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#151C2A] text-[#10B981] border border-[#10B981]/20">
            {analysis ? 'Online' : 'Observer v0.1'}
          </span>
        </div>

        {/* Pattern Confidence Gauge Card */}
        <div
          id="insights-confidence-card"
          className="bg-[#111827] border border-white/[0.08] rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F8FAFC]">
              Pattern Confidence
            </span>
            <span className="text-xs font-mono text-[#10B981] font-bold">
              {analysis ? `${confidence}%` : '— / 100'}
            </span>
          </div>

          {/* Progress bar shell */}
          <div className="w-full h-2 bg-[#0D111A] rounded-full overflow-hidden border border-white/[0.04]">
            <div
              className="h-full bg-gradient-to-r from-[#6366F1] to-[#10B981] transition-all duration-500 rounded-full"
              style={{ width: `${confidence}%` }}
            />
          </div>

          <p className="text-[11px] text-[#94A3B8] leading-tight">
            {analysis
              ? `Grounded across ${analysis.channel.videoCount} analyzed videos with verified evidence tags.`
              : 'Confidence score calculates sample size against pattern consistency.'}
          </p>
        </div>

        {/* Quick Findings Snapshot when analyzed */}
        {analysis && (
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Quick Snapshot
            </span>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl bg-[#111827] border border-white/[0.06] space-y-1">
                <span className="text-[10px] font-mono text-[#64748B] block">PRIMARY SUB-NICHE</span>
                <span className="font-semibold text-[#F8FAFC] line-clamp-1">
                  {analysis.niche.subNiche}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#111827] border border-white/[0.06] space-y-1">
                <span className="text-[10px] font-mono text-[#64748B] block">LEAD TITLE FORMULA</span>
                <span className="font-mono text-[11px] text-[#F59E0B] line-clamp-2">
                  "{analysis.titlePatterns.recurringFormulas[0]?.formula || 'How to [X]'}"
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#111827] border border-white/[0.06] space-y-1">
                <span className="text-[10px] font-mono text-[#64748B] block">DOMINANT THUMBNAIL</span>
                <span className="font-semibold text-[#F43F5E]">
                  {analysis.thumbnailPatterns.templates[0]?.name || 'Template A'} ({analysis.thumbnailPatterns.templates[0]?.percentage || 50}%)
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Analytical Pipeline Vectors */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Observable Vectors
            </span>
            <span className="text-[10px] font-mono text-[#64748B]">
              {analysis ? '6 / 6 Active' : '6 Ready'}
            </span>
          </div>

          <div className="space-y-2">
            {analysisVectors.map((v, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#111827] border border-white/[0.06] text-xs"
              >
                <span className="text-[#94A3B8] font-medium">{v.label}</span>
                <span className="flex items-center gap-1.5 text-[10px] font-mono text-[#64748B]">
                  {v.isDone ? (
                    <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  <span className={v.isDone ? 'text-[#10B981]' : ''}>{v.status}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Integrity Notice */}
        <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" />
            <span className="text-xs font-bold text-[#F8FAFC]">Observable Grounding</span>
          </div>
          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
            All analysis derives strictly from public YouTube uploads. No private studio access required.
          </p>
        </div>
      </div>

      {/* Bottom Action Section */}
      <div className="pt-4 border-t border-white/[0.08] space-y-2">
        <button
          onClick={() => onSelectTab('chat')}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#F8FAFC] bg-[#6366F1] hover:bg-[#4F46E5] transition-all cursor-pointer shadow-[0_0_16px_rgba(99,102,241,0.3)]"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Ask AI Strategy Analyst</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onSelectTab('dna')}
          className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Dna className="w-4 h-4 text-[#6366F1]" />
            <span>View Channel DNA</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
