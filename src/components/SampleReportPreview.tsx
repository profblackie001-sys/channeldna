import React from 'react';
import { BarChart3, Film, Image as ImageIcon, Sparkles, Type } from 'lucide-react';

/**
 * Static, clearly-labelled illustration of analysis output for guests.
 * Numbers are illustrative examples, not a real channel report.
 */
export const SampleReportPreview: React.FC = () => (
  <section id="sample-report-preview" className="w-full mt-14" aria-label="Sample ChannelDNA report">
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-400/10 text-amber-300 border border-amber-400/20 mb-2">
          <Sparkles className="w-3 h-3" /> Sample report — illustrative example
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-[#FAFAFA]">See what an analysis looks like</h2>
        <p className="text-sm text-[#A8A8B0] mt-1 max-w-2xl">
          This static preview shows the kind of output ChannelDNA produces. Run a free analysis on a real
          channel to get its actual outliers, title formulas, thumbnail system and production blueprint.
        </p>
      </div>
      <span className="text-xs font-mono text-[#8F8F98] shrink-0">Example channel · 25 videos sampled</span>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 lg:col-span-2">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold text-[#FAFAFA]">Outlier pattern</h3>
        </div>
        <div className="space-y-3 text-xs">
          {[
            ['“I Tested [Extreme Thing] for 30 Days”', '8.4× channel median', '92%'],
            ['“Why [Familiar Thing] Is Quietly Broken”', '5.1× channel median', '64%'],
            ['“[Number] Mistakes Beginners Always Make”', '3.7× channel median', '48%'],
          ].map(([title, multiple, width]) => (
            <div key={title}>
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-[#D4D4D8] truncate">{title}</span>
                <span className="font-mono text-emerald-300 shrink-0">{multiple}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div className="h-full rounded-full bg-emerald-400/80" style={{ width }} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#A8A8B0] leading-relaxed mt-5">
          <strong className="text-[#E4E4E7]">Takeaway:</strong> challenge + time-box titles outperform the
          channel baseline; the blueprint turns that pattern into original topics for your niche.
        </p>
      </div>

      <div className="space-y-5">
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Type className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Title formula</h3>
          </div>
          <p className="text-xs font-mono text-[#D4D4D8] bg-[#101012] border border-white/[0.06] rounded-lg px-3 py-2">
            I [verb] [extreme object] for [time]
          </p>
          <p className="text-xs text-[#A8A8B0] mt-3">Hook lands in the first 5 seconds; payoff is teased, not given away.</p>
        </div>
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <ImageIcon className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Thumbnail system</h3>
          </div>
          <p className="text-xs text-[#A8A8B0] leading-relaxed">
            One large subject, 2–3 word text, high-contrast background. Same layout family across outliers.
          </p>
        </div>
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Film className="w-4 h-4 text-[#9BA3E8]" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Structure</h3>
          </div>
          <p className="text-xs text-[#A8A8B0] leading-relaxed">
            Cold-open result → stakes → escalating tests → twist → loop back to the opening claim.
          </p>
        </div>
      </div>
    </div>
  </section>
);
