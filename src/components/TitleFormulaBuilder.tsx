import React, { useState } from 'react';
import { TitleFormulaItem } from '../types';
import { Sparkles, Copy, Check, Terminal, Sliders, ArrowRight } from 'lucide-react';

export interface FormatOption {
  id: string;
  formatName: string;
  typicalDuration?: string;
  typicalStructure?: string;
  observableStructure?: string;
  percentage?: number;
  frequency?: number;
}

export interface PillarOption {
  id: string;
  name: string;
  percentage?: number;
  description?: string;
}

interface TitleFormulaBuilderProps {
  formulas: TitleFormulaItem[];
  pillars: PillarOption[];
  formats: FormatOption[];
  channelName: string;
}

export const TitleFormulaBuilder: React.FC<TitleFormulaBuilderProps> = ({
  formulas,
  pillars,
  formats,
  channelName,
}) => {
  const [selectedPillarId, setSelectedPillarId] = useState<string>(pillars[0]?.id || 'p0');
  const [selectedFormatId, setSelectedFormatId] = useState<string>(formats[0]?.id || 'f0');
  const [selectedFormulaId, setSelectedFormulaId] = useState<string>(formulas[0]?.id || 'form0');

  // Dynamic variable inputs to test original adaptations
  const [toolInput, setToolInput] = useState<string>('Claude 3.7 & Next.js');
  const [resultInput, setResultInput] = useState<string>('Build Full-Stack AI Apps');
  const [timeInput, setTimeInput] = useState<string>('15 Minutes');
  const [copied, setCopied] = useState<boolean>(false);

  const activePillar = pillars.find((p) => p.id === selectedPillarId) || pillars[0];
  const activeFormat = formats.find((f) => f.id === selectedFormatId) || formats[0];
  const activeFormula = formulas.find((f) => f.id === selectedFormulaId) || formulas[0];

  // Synthesize observed template
  const observedFormulaTemplate = activeFormula?.formula || 'How to [DESIRED RESULT] with [TOOL] in [TIMEFRAME]';

  // Apply user test parameters
  const populatedTitlePreview = observedFormulaTemplate
    .replace(/\[TOOL(\/SYSTEM)?\]/gi, toolInput || '[TOOL]')
    .replace(/\[(DESIRED )?RESULT\]/gi, resultInput || '[RESULT]')
    .replace(/\[TIME(FRAME)?\]/gi, timeInput || '[TIMEFRAME]')
    .replace(/\[NUMBER\]/gi, '5')
    .replace(/\[ACTION\]/gi, 'Automate');

  const handleCopy = () => {
    navigator.clipboard.writeText(populatedTitlePreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl bg-[#0B0F19] border border-white/[0.08] p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              Interactive Title Formula & Syntax Workbench
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Test how observed channel formulas interact with content pillars and video formats to generate original, evidence-grounded title structures.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 self-start sm:self-auto">
          Analysis Tool (No Clickbait)
        </span>
      </div>

      {/* Selectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Content Pillar */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-[#94A3B8] uppercase">
            1. Select Content Pillar
          </label>
          <select
            value={selectedPillarId}
            onChange={(e) => setSelectedPillarId(e.target.value)}
            className="w-full bg-[#111827] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
          >
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.percentage || 30}%)
              </option>
            ))}
          </select>
          <p className="text-[10px] text-[#64748B]">
            Pillar: {activePillar?.name}
          </p>
        </div>

        {/* 2. Video Format */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-[#94A3B8] uppercase">
            2. Select Video Format
          </label>
          <select
            value={selectedFormatId}
            onChange={(e) => setSelectedFormatId(e.target.value)}
            className="w-full bg-[#111827] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
          >
            {formats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.formatName} (~{f.typicalDuration || '10m'})
              </option>
            ))}
          </select>
          <p className="text-[10px] text-[#64748B]">
            Format structure: {activeFormat?.typicalStructure || 'Hook -> Demo -> Payoff'}
          </p>
        </div>

        {/* 3. Observed Title Formula */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono text-[#94A3B8] uppercase">
            3. Select Observed Title Formula
          </label>
          <select
            value={selectedFormulaId}
            onChange={(e) => setSelectedFormulaId(e.target.value)}
            className="w-full bg-[#111827] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
          >
            {formulas.map((form) => (
              <option key={form.id} value={form.id}>
                {form.name} ({form.frequency || 'High'})
              </option>
            ))}
          </select>
          <p className="text-[10px] text-[#64748B]">
            Observed in {activeFormula?.frequency || 'multiple'} of sample videos
          </p>
        </div>
      </div>

      {/* Formula Output Box */}
      <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-[#94A3B8] uppercase text-[11px]">
            Observed Formula Skeleton:
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#6366F1]/15 text-[#6366F1] font-semibold border border-[#6366F1]/30">
            Confidence: {activeFormula?.confidence || 90}%
          </span>
        </div>
        <div className="p-3 rounded-lg bg-[#080B12] border border-white/[0.08] font-mono text-xs text-amber-300">
          {observedFormulaTemplate}
        </div>
        <div className="text-[11px] text-[#94A3B8] flex items-center gap-2">
          <span className="text-[#6366F1] font-bold">Psychological Trigger:</span>
          <span>{activeFormula?.curiosityPattern || 'Direct Utility with specific tool attribution'}</span>
        </div>
      </div>

      {/* Interactive Variable Substitution for Original Adaptation */}
      <div className="space-y-3 pt-2">
        <div className="text-xs font-bold text-[#F8FAFC] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Adapt With Your Original Parameters (Not Impersonation)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-[#94A3B8]">
              [TOOL/SYSTEM]
            </label>
            <input
              type="text"
              value={toolInput}
              onChange={(e) => setToolInput(e.target.value)}
              className="w-full bg-[#111827] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
              placeholder="e.g. Docker, Figma, Notion"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-[#94A3B8]">
              [DESIRED RESULT]
            </label>
            <input
              type="text"
              value={resultInput}
              onChange={(e) => setResultInput(e.target.value)}
              className="w-full bg-[#111827] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
              placeholder="e.g. Build Production SaaS"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-[#94A3B8]">
              [TIMEFRAME / CONSTRAINT]
            </label>
            <input
              type="text"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              className="w-full bg-[#111827] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#6366F1]"
              placeholder="e.g. 10 Minutes"
            />
          </div>
        </div>

        {/* Live Generated Title Preview */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-[#6366F1]/10 via-[#111827] to-[#080B12] border border-[#6366F1]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-mono text-[#6366F1] uppercase font-bold">
              Synthesized Title Preview ({populatedTitlePreview.length} chars)
            </div>
            <div className="text-sm font-bold text-white tracking-tight break-words">
              "{populatedTitlePreview}"
            </div>
          </div>

          <button
            onClick={handleCopy}
            className="px-3.5 py-2 bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Title</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
