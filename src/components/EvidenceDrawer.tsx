import React from 'react';
import { EvidenceCitationItem } from '../types';
import { formatConfidencePercent } from '../formatProfile';
import { X, ShieldCheck, Video, Database, AlertCircle, Sparkles } from 'lucide-react';

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  evidenceItems: EvidenceCitationItem[];
  selectedFinding?: string;
  channelName: string;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  isOpen,
  onClose,
  evidenceItems,
  selectedFinding,
  channelName,
}) => {
  if (!isOpen) return null;

  // Filter or place the selected finding at the top if provided
  const sortedItems = selectedFinding
    ? [
        ...evidenceItems.filter((e) => e.finding.toLowerCase().includes(selectedFinding.toLowerCase())),
        ...evidenceItems.filter((e) => !e.finding.toLowerCase().includes(selectedFinding.toLowerCase())),
      ]
    : evidenceItems;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-xl bg-[#0B0F19] border-l border-white/[0.1] h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-6 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Observable Evidence Engine & Citations
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Grounding database for {channelName} blueprint conclusions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/20 text-xs text-[#CBD5E1] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
            <span>
              All blueprint deductions are grounded in the observable public dataset of video titles, descriptions, thumbnail layouts, and editing patterns.
            </span>
          </div>

          <div className="space-y-4 pt-2">
            {sortedItems.map((item, idx) => (
              <div
                key={item.id || idx}
                className={`p-4 rounded-xl border transition-all ${
                  selectedFinding && item.finding.toLowerCase().includes(selectedFinding.toLowerCase())
                    ? 'bg-[#6366F1]/10 border-[#6366F1]/50 shadow-lg'
                    : 'bg-white/[0.02] border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      item.type === 'OBSERVED'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                    }`}
                  >
                    {item.type || 'OBSERVED PATTERN'}
                  </span>
                  <span className="text-[11px] font-mono text-[#94A3B8]">
                    Confidence: <strong className="text-white">{formatConfidencePercent(item.confidence)}</strong>
                  </span>
                </div>

                <h4 className="text-xs font-semibold text-[#F8FAFC] leading-relaxed mb-2">
                  {item.finding}
                </h4>

                <p className="text-[11px] text-[#94A3B8] leading-relaxed mb-3">
                  {item.observedData}
                </p>

                {item.sourceVideos && item.sourceVideos.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.04]">
                    <span className="text-[10px] font-mono uppercase text-[#64748B]">
                      Sample Citations:
                    </span>
                    <ul className="space-y-1">
                      {item.sourceVideos.map((vid, vIdx) => (
                        <li
                          key={vIdx}
                          className="text-[11px] text-[#CBD5E1] flex items-center gap-2"
                        >
                          <Video className="w-3 h-3 text-[#6366F1] shrink-0" />
                          <span className="truncate">"{vid}"</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#080B12] text-center">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-white rounded-xl transition-colors cursor-pointer"
          >
            Close Evidence Drawer
          </button>
        </div>
      </div>
    </div>
  );
};
