import React from 'react';
import { Sparkles, ArrowRight, Compass, ShieldCheck } from 'lucide-react';
import { BrandMark } from './YouTubePlayIcon';

interface EmptyDashboardProps {
  onFocusInput: () => void;
}

export const EmptyDashboard: React.FC<EmptyDashboardProps> = ({ onFocusInput }) => {
  return (
    <section id="empty-dashboard-section" className="w-full mt-14">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#FAFAFA]">
            Your channel analyses
          </h2>
          <p className="text-xs text-[#A8A8B0] mt-0.5">
            Decoded architectures and saved workspace snapshots.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#8F8F98]">
          <span className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
            0 Channels Indexed
          </span>
        </div>
      </div>

      {/* Beautiful Empty State Card */}
      <div
        id="empty-state-card"
        className="w-full bg-[#141416] border border-white/[0.08] border-dashed rounded-2xl px-6 py-10 sm:py-12 flex flex-col items-center justify-center text-center relative overflow-hidden"
      >
        {/* Subtle grid background accent */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/[0.02] via-transparent to-transparent pointer-events-none" />

        {/* YouTube play icon inside a subtle card */}
        <div id="empty-state-icon-box" className="mb-5 relative">
          <BrandMark size="lg" />
        </div>

        {/* Title */}
        <h3
          id="empty-state-title"
          className="text-xl font-bold tracking-tight text-[#FAFAFA] mb-2"
        >
          No channels analyzed yet
        </h3>

        {/* Description */}
        <p
          id="empty-state-desc"
          className="text-sm text-[#A8A8B0] max-w-md mb-6 leading-relaxed"
        >
          Paste a YouTube channel above to start discovering its content DNA.
        </p>

        {/* CTA Button */}
        <button
          id="btn-empty-analyze"
          onClick={onFocusInput}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold text-[#FAFAFA] bg-[#1B1B1E] hover:bg-[#26262A] border border-white/10 hover:border-white/20 transition-all flex items-center gap-2.5 shadow-sm group cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#9BA3E8] group-hover:rotate-12 transition-transform" />
          <span>Analyze a Channel</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#8F8F98] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
        </button>

        {/* Privacy badge */}
        <div className="mt-6 pt-5 border-t border-white/[0.04] flex items-center gap-2 text-xs text-[#8F8F98]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Public channel data only · Analyses saved to your account</span>
        </div>
      </div>
    </section>
  );
};
