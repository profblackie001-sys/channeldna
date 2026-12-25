import React from 'react';
import { Sparkles, ArrowRight, Compass, ShieldCheck } from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';

interface EmptyDashboardProps {
  onFocusInput: () => void;
}

export const EmptyDashboard: React.FC<EmptyDashboardProps> = ({ onFocusInput }) => {
  return (
    <section id="empty-dashboard-section" className="w-full mt-12">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Your channel analyses
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Decoded architectures and saved workspace snapshots.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#64748B]">
          <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
            0 Channels Indexed
          </span>
        </div>
      </div>

      {/* Beautiful Empty State Card */}
      <div
        id="empty-state-card"
        className="w-full bg-[#111827] border border-white/[0.08] border-dashed rounded-2xl p-10 sm:p-14 flex flex-col items-center justify-center text-center relative overflow-hidden"
      >
        {/* Subtle grid background accent */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/[0.02] via-transparent to-transparent pointer-events-none" />

        {/* YouTube play icon inside a subtle card */}
        <div
          id="empty-state-icon-box"
          className="p-5 rounded-2xl bg-[#0D111A] border border-white/[0.08] shadow-inner mb-5 relative group"
        >
          <div className="absolute -inset-1 bg-gradient-to-r from-[#FF0000]/20 to-[#6366F1]/20 rounded-2xl blur-md opacity-40 group-hover:opacity-80 transition duration-500" />
          <YouTubePlayIcon size="lg" glow />
        </div>

        {/* Title */}
        <h3
          id="empty-state-title"
          className="text-xl font-bold tracking-tight text-[#F8FAFC] mb-2"
        >
          No channels analyzed yet
        </h3>

        {/* Description */}
        <p
          id="empty-state-desc"
          className="text-sm text-[#94A3B8] max-w-md mb-8 leading-relaxed"
        >
          Paste a YouTube channel above to start discovering its content DNA.
        </p>

        {/* CTA Button */}
        <button
          id="btn-empty-analyze"
          onClick={onFocusInput}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-[#F8FAFC] bg-[#151C2A] hover:bg-[#1E293B] border border-white/10 hover:border-white/20 transition-all flex items-center gap-2.5 shadow-sm group cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#6366F1] group-hover:rotate-12 transition-transform" />
          <span>Analyze a Channel</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#64748B] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
        </button>

        {/* Privacy badge */}
        <div className="mt-8 pt-6 border-t border-white/[0.04] flex items-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Free account required to run analyses · No card required · Public channel data only</span>
        </div>
      </div>
    </section>
  );
};
