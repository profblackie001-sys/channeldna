import React from 'react';
import { X, Sliders, Shield, Database, Cpu, Check } from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      id="settings-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="settings-modal-container"
        className="w-full max-w-lg bg-[#111827] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#0D111A]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-[#6366F1]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              TubeReverse Settings
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#64748B] hover:text-[#F8FAFC] hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Section 1: Engine Interface */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Engine Interface
            </h4>
            <div className="p-3.5 rounded-xl bg-[#0D111A] border border-white/[0.06] flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <span className="font-medium text-[#F8FAFC]">Interface Theme</span>
                <p className="text-[11px] text-[#94A3B8]">
                  Research & Developer Dark Mode (Default)
                </p>
              </div>
              <span className="px-2 py-1 rounded bg-[#151C2A] text-[#10B981] font-mono text-[10px] flex items-center gap-1 border border-white/[0.08]">
                <Check className="w-3 h-3" /> Active
              </span>
            </div>
          </div>

          {/* Section 2: YouTube Metadata Pipeline */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Data Extraction
            </h4>
            <div className="p-3.5 rounded-xl bg-[#0D111A] border border-white/[0.06] space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <YouTubePlayIcon size="sm" />
                <span className="font-medium text-[#F8FAFC]">Observable Metadata Mode</span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Decodes publicly available channel pages, upload playlists, video descriptions, and observable timeline patterns.
              </p>
            </div>
          </div>

          {/* Section 3: Engine Info */}
          <div className="p-3.5 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/20 text-xs text-[#94A3B8] flex items-start gap-2.5">
            <Cpu className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#F8FAFC]">Multimodal Vision & Transcript Intelligence</span>
              <p className="text-[11px] mt-0.5">
                Combines public upload metrics, visual thumbnail analysis, and spoken transcript structure into actionable creator playbooks.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-[#080B12] border-t border-white/[0.06] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">ChannelDNA Studio</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg font-semibold bg-[#151C2A] hover:bg-[#1E293B] text-white border border-white/10 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
