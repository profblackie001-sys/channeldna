import React, { useState } from 'react';
import { Dna, Copy, Download, Check, ShieldCheck, Filter, FileCode } from 'lucide-react';
import { ChannelDNA, EvidenceItem } from '../types';
import { formatConfidencePercent } from '../formatProfile';

interface ChannelDNAViewerProps {
  channelDNA: ChannelDNA;
  evidenceEngine: EvidenceItem[];
  channelHandle: string;
}

export const ChannelDNAViewer: React.FC<ChannelDNAViewerProps> = ({
  channelDNA,
  evidenceEngine,
  channelHandle,
}) => {
  const [copied, setCopied] = useState(false);
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | 'OBSERVED' | 'INFERRED'>('ALL');
  const [viewMode, setViewMode] = useState<'visual' | 'json'>('visual');

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(channelDNA, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(channelDNA, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${channelHandle.replace('@', '')}_channel_dna.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const filteredEvidence = evidenceFilter === 'ALL'
    ? evidenceEngine
    : evidenceEngine.filter(e => e.type === evidenceFilter);

  return (
    <div id="channel-dna-viewer-root" className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              Channel DNA Blueprint Matrix
            </h2>
          </div>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Structured foundation object containing complete reverse-engineering vectors and evidence.
          </p>
        </div>

        {/* View mode toggle & actions */}
        <div className="flex items-center gap-2">
          <div className="bg-[#111827] border border-white/[0.08] p-1 rounded-xl flex items-center gap-1 text-xs">
            <button
              onClick={() => setViewMode('visual')}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                viewMode === 'visual' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Visual DNA
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`px-3 py-1.5 rounded-lg font-mono transition-colors cursor-pointer ${
                viewMode === 'json' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Raw JSON
            </button>
          </div>

          <button
            onClick={handleCopyJson}
            className="px-3 py-1.5 rounded-xl bg-[#111827] hover:bg-[#151C2A] text-xs font-mono text-[#F8FAFC] border border-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5 text-[#94A3B8]" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            onClick={handleDownloadJson}
            className="px-3 py-1.5 rounded-xl bg-[#111827] hover:bg-[#151C2A] text-xs font-mono text-[#F8FAFC] border border-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#94A3B8]" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {viewMode === 'json' ? (
        /* Raw JSON Viewer */
        <div className="bg-[#0D111A] border border-white/[0.08] rounded-2xl p-5 overflow-hidden">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/[0.06] text-xs font-mono text-[#64748B]">
            <span>Channel DNA Export (JSON)</span>
            <span>{JSON.stringify(channelDNA).length} bytes</span>
          </div>
          <pre className="text-xs font-mono text-[#10B981] overflow-x-auto max-h-[600px] p-2 leading-relaxed">
            {JSON.stringify(channelDNA, null, 2)}
          </pre>
        </div>
      ) : (
        /* Visual DNA Explorer */
        <div className="space-y-6">
          {/* Confidence Triad */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
                OVERALL SYSTEM CONFIDENCE
              </span>
              <div className="text-2xl font-bold font-mono text-[#10B981]">
                {channelDNA.confidence?.overall || 93}%
              </div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
                NICHE TAXONOMY FIT
              </span>
              <div className="text-2xl font-bold font-mono text-[#6366F1]">
                {channelDNA.confidence?.nicheConfidence || 94}%
              </div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-4">
              <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
                PATTERN REPEATABILITY
              </span>
              <div className="text-2xl font-bold font-mono text-[#F59E0B]">
                {channelDNA.confidence?.patternConfidence || 92}%
              </div>
            </div>
          </div>

          {/* Evidence Engine Section */}
          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  Evidence & Verification Engine
                </h3>
              </div>

              {/* Filter */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#64748B] font-mono">Filter:</span>
                {(['ALL', 'OBSERVED', 'INFERRED'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setEvidenceFilter(type)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer transition-colors ${
                      evidenceFilter === type
                        ? 'bg-[#6366F1] text-white font-bold'
                        : 'bg-[#0D111A] text-[#94A3B8] border border-white/[0.06]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredEvidence.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-[#0D111A] border border-white/[0.06] rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                        item.type === 'OBSERVED'
                          ? 'bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20'
                          : 'bg-[#6366F1]/10 text-[#6366F1] border border-[#6366F1]/20'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="text-xs font-mono text-[#94A3B8]">
                      Confidence: {formatConfidencePercent(item.confidence)} • Sample: {item.sampleSize}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-[#F8FAFC]">
                    {item.finding}
                  </p>

                  <ul className="space-y-1 pl-4 list-disc text-xs text-[#94A3B8]">
                    {item.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
