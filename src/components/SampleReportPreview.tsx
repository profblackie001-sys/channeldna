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
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1] mb-2">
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
      <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 lg:col-span-2 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4 text-[#9BA3E8]" />
          <h3 className="text-sm font-bold text-[#FAFAFA]">Outlier pattern</h3>
        </div>
        <div className="flex flex-col justify-center gap-3.5 text-sm flex-1 py-2">
          {[
            ['“I Lived on $1 a Day for 30 Days” (sample)', '8.4× channel median', '92%'],
            ['“Why Airports Are Designed to Confuse You” (sample)', '5.1× channel median', '64%'],
            ['“7 Money Mistakes Beginners Always Make” (sample)', '3.7× channel median', '48%'],
            ['“The $20 Hotel Room Nobody Books” (sample)', '2.9× channel median', '39%'],
          ].map(([title, multiple, width]) => (
            <div key={title}>
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-[#D4D4D8] truncate">{title}</span>
                <span className="font-mono text-[#C7CCF5] shrink-0">{multiple}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div className="h-full rounded-full bg-[#5E6AD2]" style={{ width }} />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/[0.06] text-center">
          {[['1.0×','channel median'],['8.4×','top outlier'],['3 of 25','videos ≥3× median']].map(([v,l]) => (
            <div key={l} className="bg-[#101012] border border-white/[0.06] rounded-lg px-2 py-2.5">
              <div className="font-mono text-sm font-semibold text-[#FAFAFA]">{v}</div>
              <div className="text-xs text-[#8F8F98] mt-0.5">{l}</div>
            </div>
          ))}
        </div>
        <p className="text-sm text-[#A8A8B0] leading-relaxed mt-4">
          <strong className="text-[#E4E4E7]">Takeaway:</strong> challenge + time-box titles outperform the
          channel baseline; the blueprint turns that pattern into original topics for your niche.
        </p>
      </div>

      <div className="grid grid-rows-3 gap-5 h-full">
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Type className="w-4 h-4 text-[#9BA3E8]" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Title formula</h3>
          </div>
          <p className="text-sm font-mono text-[#D4D4D8] leading-relaxed bg-[#101012] border border-white/[0.06] rounded-lg px-3 py-2">
            I [did X] for [time] — e.g. “I Lived on $1 a Day for 30 Days”
          </p>
          <p className="text-sm text-[#A8A8B0] mt-3 leading-relaxed">Hook lands in the first 5 seconds; payoff is teased, not given away.</p>
          <ul className="mt-3 space-y-1.5 text-sm text-[#A8A8B0]">
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>Number or money figure in 7 of the top 10 titles</li>
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>Time-box (“for 30 days”) on every challenge video</li>
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>Median title length 48 characters, Title Case</li>
          </ul>
        </div>
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <ImageIcon className="w-4 h-4 text-[#9BA3E8]" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Thumbnail system</h3>
          </div>
          <p className="text-sm text-[#A8A8B0] leading-relaxed">
            One large subject, 2–3 word text, high-contrast background. Same layout family across outliers.
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-[#A8A8B0]">
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>Subject fills the right half, face turned to camera</li>
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>Text repeats the stakes, never the full title</li>
            <li className="flex gap-2"><span className="text-[#9BA3E8]">•</span>One accent colour per thumbnail, dark backdrop</li>
          </ul>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {['Subject right', '2–3 words', 'High contrast'].map((chip) => (
              <span key={chip} className="text-xs px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[#A8A8B0]">{chip}</span>
            ))}
          </div>
        </div>
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Film className="w-4 h-4 text-[#9BA3E8]" />
            <h3 className="text-sm font-bold text-[#FAFAFA]">Structure</h3>
          </div>
          <p className="text-sm text-[#A8A8B0] leading-relaxed">
            Cold-open result → stakes → escalating tests → twist → loop back to the opening claim.
          </p>
          <ol className="mt-3 space-y-1.5 text-sm text-[#A8A8B0]">
            {[['0:00','Result shown first, no intro'],['0:20','Stakes and rules stated'],['Mid','Tests escalate every ~90 seconds'],['End','Twist, then loop to the opening claim']].map(([t, beat]) => (
              <li key={t} className="flex gap-2.5">
                <span className="font-mono text-xs text-[#C7CCF5] w-9 shrink-0 pt-0.5">{t}</span>
                <span>{beat}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  </section>
);
