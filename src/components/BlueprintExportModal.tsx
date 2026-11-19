import React, { useState } from 'react';
import {
  FileCode2,
  X,
  Copy,
  Check,
  Download,
  Sparkles,
  Layers,
  Cpu,
} from 'lucide-react';
import { ChannelAnalysisResult, ChannelBlueprintData } from '../types';

interface BlueprintExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: ChannelAnalysisResult;
}

export const BlueprintExportModal: React.FC<BlueprintExportModalProps> = ({
  isOpen,
  onClose,
  analysis,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const blueprintData: ChannelBlueprintData = {
    nicheInsights: [
      `Primary Niche: ${analysis.niche.primaryNiche}`,
      `Sub-Niche: ${analysis.niche.subNiche} (${analysis.niche.microNiche})`,
      `Positioning: ${analysis.niche.channelPositioning}`,
      `Content Category: ${analysis.niche.contentCategory}`,
    ],
    contentInsights: analysis.contentPillars.map(
      (p) => `${p.name} (${p.percentage}%): ${p.description}`
    ),
    titleInsights: [
      `Length: ${analysis.titlePatterns.averageTitleLength} chars average`,
      `Formulas: ${analysis.titlePatterns.recurringFormulas.map((f) => f.formula).join(' | ')}`,
      `Question Rate: ${analysis.titlePatterns.questionFormatsPercent}% | Number Rate: ${analysis.titlePatterns.numberFormatsPercent}%`,
      `Common Words: ${analysis.titlePatterns.commonWords.slice(0, 6).join(', ')}`,
    ],
    thumbnailInsights: [
      `Composition: ${analysis.thumbnailPatterns.composition}`,
      `Templates: ${analysis.thumbnailPatterns.templates.map((t) => `${t.name} (${t.percentage}%)`).join(', ')}`,
      `Visual Hierarchy: ${analysis.thumbnailPatterns.visualHierarchy}`,
      `Color Accents: ${analysis.thumbnailPatterns.colorPatterns.join(', ')}`,
    ],
    editingInsights: [
      `Cut Frequency: ${analysis.editingPatterns.shotCutFrequency} (~${analysis.editingPatterns.approxShotDuration})`,
      `Visual Mix: B-Roll ${analysis.editingPatterns.bRollPercent}% | Screen Rec ${analysis.editingPatterns.screenRecordingsPercent}% | Talking Head ${analysis.editingPatterns.talkingHeadPercent}%`,
      `Captions: ${analysis.editingPatterns.textOverlaysAndCaptions}`,
      `Motion Graphics: ${analysis.editingPatterns.motionGraphics}`,
    ],
    structureInsights: [
      `Overall Cadence: ${analysis.pacing.overallCadence}`,
      `Opening Hook: ${analysis.pacing.openingVelocity}`,
      `Timeline Arcs: ${analysis.videoStructures.map((s) => s.titlePattern).join(' | ')}`,
    ],
    audienceInsights: [
      `Target: ${analysis.niche.targetAudience}`,
      `Interests: ${analysis.niche.audienceInterests?.join(', ') || 'General'}`,
    ],
    evidence: analysis.evidenceEngine.map(
      (e) => `[${e.type} - ${e.confidence}%] ${e.finding}`
    ),
    confidence: {
      overall: analysis.channelDNA.confidence.overall,
      niche: analysis.channelDNA.confidence.nicheConfidence,
      pattern: analysis.channelDNA.confidence.patternConfidence,
    },
  };

  const formattedJson = JSON.stringify(
    {
      channel: {
        name: analysis.channel.name,
        handle: analysis.channel.handle,
        analyzedSample: `${analysis.channel.videoCount} videos`,
        analyzedAt: analysis.channel.analyzedAt,
      },
      phase3Blueprint: blueprintData,
    },
    null,
    2
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(formattedJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `channeldna-blueprint-${analysis.channel.handle.replace('@', '')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      id="blueprint-export-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
    >
      <div className="bg-[#111827] border border-white/[0.12] rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#0D111A]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/20 flex items-center justify-center text-[#6366F1]">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#F8FAFC]">Channel Blueprint Export</h2>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Structured analytical matrix for <span className="text-[#6366F1] font-mono">{analysis.channel.handle}</span> ready for creator prompt generation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F8FAFC] bg-white/[0.06] hover:bg-white/[0.1] rounded-lg border border-white/[0.08] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#6366F1] hover:bg-[#4F46E5] rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Phase 3 Bridge Info Banner */}
        <div className="p-3.5 bg-[#6366F1]/10 border-b border-[#6366F1]/20 flex items-center justify-between text-xs text-[#CBD5E1]">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#6366F1] shrink-0" />
            <span>
              This JSON structure contains all normalized title formulas, thumbnail templates, and pacing metrics for generating tailored video scripts and packaging.
            </span>
          </div>
        </div>

        {/* JSON Code Viewer */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#080B12] font-mono text-xs text-[#CBD5E1]">
          <pre className="whitespace-pre-wrap leading-relaxed">{formattedJson}</pre>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0D111A] flex items-center justify-between text-xs text-[#94A3B8]">
          <div className="flex items-center gap-4">
            <span>Overall Matrix Confidence: <strong className="text-[#10B981]">{analysis.channelDNA.confidence.overall}%</strong></span>
            <span>Grounded Evidence Points: <strong className="text-[#F8FAFC]">{analysis.evidenceEngine.length}</strong></span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white/[0.08] hover:bg-white/[0.12] text-[#F8FAFC] rounded-lg transition-colors cursor-pointer font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
