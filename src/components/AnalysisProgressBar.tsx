import React, { useEffect, useState } from 'react';
import { Loader2, CheckCircle2, Clock } from 'lucide-react';
import { AnalysisProgressStep } from '../types';
import {
  completionPercent,
  formatElapsed,
  progressHintForElapsed,
  progressPercentForElapsed,
  stepIndexForElapsed,
} from '../analysisProgress';

interface AnalysisProgressBarProps {
  steps: AnalysisProgressStep[];
  channelInput: string;
  /** Epoch ms when the analysis request started; survives tab remounts. */
  startedAt: number | null;
  /** Response is in hand: animate the bar to 100% before revealing results. */
  completing?: boolean;
}

export const AnalysisProgressBar: React.FC<AnalysisProgressBarProps> = ({
  steps,
  channelInput,
  startedAt,
  completing = false,
}) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), completing ? 50 : 500);
    return () => clearInterval(timer);
  }, [completing]);

  const elapsedMs = startedAt ? Math.max(0, now - startedAt) : 0;
  // Never 100% before the response returns: percent is asymptotic, capped.
  // Once completing, ease from the current percent to exactly 100.
  const [completionStart] = useState(() => ({ at: 0, from: 0 }));
  if (completing && completionStart.at === 0) {
    completionStart.at = Date.now();
    completionStart.from = progressPercentForElapsed(elapsedMs);
  }
  if (!completing && completionStart.at !== 0) {
    completionStart.at = 0;
    completionStart.from = 0;
  }
  const percent = completing
    ? completionPercent(completionStart.from, now - completionStart.at)
    : progressPercentForElapsed(elapsedMs);
  const currentStepIndex = completing
    ? steps.length - 1
    : stepIndexForElapsed(elapsedMs, steps.length);

  return (
    <div
      id="analysis-progress-card"
      className="bg-[#141416] border border-white/[0.12] rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-[0_20px_50px_rgba(0,0,0,0.5)] space-y-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] shrink-0">
            <Loader2 className="w-5 h-5 text-[#9BA3E8] animate-spin" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-mono uppercase text-[#9BA3E8] font-bold">
              Analysis Engine Running
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#FAFAFA] truncate">
              Reverse-Engineering "{channelInput}"
            </h3>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="text-lg font-mono font-bold text-[#10B981]">{percent}%</span>
          <div className="flex items-center justify-end gap-1 text-xs font-mono text-[#8F8F98]">
            <Clock className="w-3 h-3" />
            <span>{formatElapsed(elapsedMs)} elapsed</span>
          </div>
        </div>
      </div>

      {/* Progress Bar Track */}
      <div className="w-full h-2 bg-[#101012] rounded-full overflow-hidden border border-white/[0.06]">
        <div
          className="h-full bg-[#5E6AD2] transition-all duration-500 rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className="text-xs text-[#A8A8B0]">
        {completing ? 'Analysis complete — preparing your workspace.' : progressHintForElapsed(elapsedMs)}
      </p>

      {/* Steps List */}
      <div className="space-y-2.5 pt-2">
        {steps.map((step, idx) => {
          const isDone = completing ? percent >= 100 || idx < currentStepIndex : idx < currentStepIndex;
          const isCurrent = !isDone && idx === currentStepIndex;

          return (
            <div
              key={step.id}
              className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-all ${
                isCurrent
                  ? 'bg-[#1B1B1E] border-white/[0.1] text-[#FAFAFA]'
                  : isDone
                  ? 'bg-[#101012] border-white/[0.04] text-[#A8A8B0]'
                  : 'bg-[#101012]/40 border-transparent text-[#8F8F98]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                ) : isCurrent ? (
                  <Loader2 className="w-4 h-4 text-[#9BA3E8] animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-white/20 shrink-0" />
                )}
                <span className="font-medium">{step.label}</span>
              </div>
              <span className="text-xs font-mono text-[#8F8F98]">
                {step.detail || (isDone ? 'Completed' : isCurrent ? 'Working...' : 'Pending')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
