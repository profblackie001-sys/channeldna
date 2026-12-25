import React from 'react';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { AnalysisProgressStep } from '../types';

interface AnalysisProgressBarProps {
  steps: AnalysisProgressStep[];
  currentStepIndex: number;
  channelInput: string;
}

export const AnalysisProgressBar: React.FC<AnalysisProgressBarProps> = ({
  steps,
  currentStepIndex,
  channelInput,
}) => {
  const percent = Math.min(100, Math.round(((currentStepIndex + 1) / steps.length) * 100));

  return (
    <div
      id="analysis-progress-card"
      className="bg-[#141416] border border-white/[0.12] rounded-2xl p-6 sm:p-8 max-w-2xl mx-auto shadow-[0_20px_50px_rgba(0,0,0,0.5)] space-y-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1]">
            <Loader2 className="w-5 h-5 text-[#9BA3E8] animate-spin" />
          </div>
          <div>
            <span className="text-xs font-mono uppercase text-[#9BA3E8] font-bold">
              Analysis Engine Running
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#FAFAFA]">
              Reverse-Engineering "{channelInput}"
            </h3>
          </div>
        </div>
        <span className="text-lg font-mono font-bold text-[#10B981]">{percent}%</span>
      </div>

      {/* Progress Bar Track */}
      <div className="w-full h-2 bg-[#101012] rounded-full overflow-hidden border border-white/[0.06]">
        <div
          className="h-full bg-[#5E6AD2] transition-all duration-500 rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Steps List */}
      <div className="space-y-2.5 pt-2">
        {steps.map((step, idx) => {
          const isDone = idx < currentStepIndex;
          const isCurrent = idx === currentStepIndex;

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
                {step.detail || (isDone ? 'Completed' : isCurrent ? 'Computing...' : 'Pending')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
