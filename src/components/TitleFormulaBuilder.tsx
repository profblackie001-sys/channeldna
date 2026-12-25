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
  const [toolInput, setToolInput] = useState<string>('');
  const [resultInput, setResultInput] = useState<string>('');
  const [timeInput, setTimeInput] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const activePillar = pillars.find((p) => p.id === selectedPillarId) || pillars[0];
  const activeFormat = formats.find((f) => f.id === selectedFormatId) || formats[0];
  const activeFormula = formulas.find((f) => f.id === selectedFormulaId) || formulas[0];

  // Synthesize observed template
  const observedFormulaTemplate = activeFormula?.formula || 'Why [TOPIC] Is [ANGLE]';

  // Apply user test parameters
  const populatedTitlePreview = observedFormulaTemplate
    .replace(/\[(TOOL(\/SYSTEM)?|TOPIC|SUBJECT|PLACE|COUNTRY|CHANNEL|NAME)\]/gi, toolInput || '[TOPIC]')
    .replace(/\[((DESIRED )?RESULT|ANGLE|OUTCOME|ADJECTIVE|ODDITY|REASON)\]/gi, resultInput || '[ANGLE]')
    .replace(/\[(TIME(FRAME)?|CONSTRAINT|YEAR|DATE)\]/gi, timeInput || '[CONSTRAINT]')
    .replace(/\[NUMBER\]/gi, '5');

  const handleCopy = () => {
    navigator.clipboard.writeText(populatedTitlePreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-[#9BA3E8]">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#FAFAFA]">
              Interactive Title Formula & Syntax Workbench
            </h3>
            <p className="text-xs text-[#A8A8B0]">
              Test how observed channel formulas interact with content pillars and video formats to generate original, evidence-grounded title structures.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 self-start sm:self-auto">
          Analysis Tool (No Clickbait)
        </span>
      </div>

      {/* Selectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Content Pillar */}
        <div className="space-y-1.5">
          <label className="text-xs font-mono text-[#A8A8B0] uppercase">
            1. Select Content Pillar
          </label>
          <select
            value={selectedPillarId}
            onChange={(e) => setSelectedPillarId(e.target.value)}
            className="w-full bg-[#141416] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
          >
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.percentage || 30}%)
              </option>
            ))}
          </select>
          <p className="text-xs text-[#8F8F98]">
            Pillar: {activePillar?.name}
          </p>
        </div>

        {/* 2. Video Format */}
        <div className="space-y-1.5">
          <label className="text-xs font-mono text-[#A8A8B0] uppercase">
            2. Select Video Format
          </label>
          <select
            value={selectedFormatId}
            onChange={(e) => setSelectedFormatId(e.target.value)}
            className="w-full bg-[#141416] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
          >
            {formats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.formatName} {f.typicalDuration ? ` (~${f.typicalDuration})` : ''}
              </option>
            ))}
          </select>
          <p className="text-xs text-[#8F8F98]">
            Format structure: {activeFormat?.typicalStructure || 'Hook -> Core -> Payoff'}
          </p>
        </div>

        {/* 3. Observed Title Formula */}
        <div className="space-y-1.5">
          <label className="text-xs font-mono text-[#A8A8B0] uppercase">
            3. Select Observed Title Formula
          </label>
          <select
            value={selectedFormulaId}
            onChange={(e) => setSelectedFormulaId(e.target.value)}
            className="w-full bg-[#141416] border border-white/[0.1] rounded-xl px-3 py-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
          >
            {formulas.map((form) => (
              <option key={form.id} value={form.id}>
                {form.name} ({form.frequency || 'High'})
              </option>
            ))}
          </select>
          <p className="text-xs text-[#8F8F98]">
            Observed in {activeFormula?.frequency || 'multiple'} of sample videos
          </p>
        </div>
      </div>

      {/* Formula Output Box */}
      <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-[#A8A8B0] uppercase text-xs">
            Observed Formula Skeleton:
          </span>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.04] text-[#9BA3E8] font-semibold border border-white/[0.1]">
            Confidence: {activeFormula?.confidence || 90}%
          </span>
        </div>
        <div className="p-3 rounded-lg bg-[#0A0A0B] border border-white/[0.08] font-mono text-xs text-amber-300">
          {observedFormulaTemplate}
        </div>
        <div className="text-xs text-[#A8A8B0] flex items-center gap-2">
          <span className="text-[#9BA3E8] font-bold">Psychological Trigger:</span>
          <span>{activeFormula?.curiosityPattern || 'Curiosity gap opened in the title, paid off in the video'}</span>
        </div>
      </div>

      {/* Interactive Variable Substitution for Original Adaptation */}
      <div className="space-y-3 pt-2">
        <div className="text-xs font-bold text-[#FAFAFA] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-300" />
          <span>Adapt With Your Original Parameters (Not Impersonation)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-mono text-[#A8A8B0]">
              [TOPIC / SUBJECT]
            </label>
            <input
              type="text"
              value={toolInput}
              onChange={(e) => setToolInput(e.target.value)}
              className="w-full bg-[#141416] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
              placeholder="e.g. your topic or subject"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono text-[#A8A8B0]">
              [ANGLE / OUTCOME]
            </label>
            <input
              type="text"
              value={resultInput}
              onChange={(e) => setResultInput(e.target.value)}
              className="w-full bg-[#141416] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
              placeholder="e.g. the surprising angle"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-mono text-[#A8A8B0]">
              [TIMEFRAME / CONSTRAINT]
            </label>
            <input
              type="text"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              className="w-full bg-[#141416] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#5E6AD2]"
              placeholder="e.g. a year, place, or limit"
            />
          </div>
        </div>

        {/* Live Generated Title Preview */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-[#5E6AD2]/10 via-[#141416] to-[#0A0A0B] border border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-mono text-[#9BA3E8] uppercase font-bold">
              Synthesized Title Preview ({populatedTitlePreview.length} chars)
            </div>
            <div className="text-sm font-bold text-white tracking-tight break-words">
              "{populatedTitlePreview}"
            </div>
          </div>

          <button
            onClick={handleCopy}
            className="px-3.5 py-2 bg-[#5E6AD2] hover:bg-[#4C58B8] text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-md"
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
