import React from 'react';
import { Target, ShieldCheck, HelpCircle, Users, Compass, Tag, Sparkles } from 'lucide-react';
import { NicheAnalysis } from '../types';

interface NicheCardProps {
  niche: NicheAnalysis;
  sampleSize: number;
}

export const NicheCard: React.FC<NicheCardProps> = ({ niche, sampleSize }) => {
  return (
    <div
      id="niche-card-container"
      className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.4)]"
    >
      {/* Top Accent Gradient Bar */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#5E6AD2]" />

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold tracking-wider uppercase bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1] flex items-center gap-1.5">
              <Target className="w-3 h-3" />
              Niche Intelligence
            </span>
            <span className="text-xs text-[#8F8F98] font-mono">
              Sample: {sampleSize} observable videos
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-xs font-mono uppercase tracking-wider text-[#A8A8B0]">
              PRIMARY NICHE
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#FAFAFA] tracking-tight">
              {niche.primaryNiche}
            </h2>
          </div>
        </div>

        {/* Confidence Badge */}
        <div className="flex items-center gap-3 bg-[#101012] border border-white/[0.08] rounded-xl px-4 py-3 shrink-0">
          <div className="p-2 rounded-lg bg-[#10B981]/10 border border-[#10B981]/20">
            <ShieldCheck className="w-5 h-5 text-[#10B981]" />
          </div>
          <div>
            <div className="text-xs font-mono text-[#A8A8B0] uppercase">
              NICHE CONFIDENCE
            </div>
            <div className="text-xl font-bold font-mono text-[#10B981]">
              {niche.confidence}%
            </div>
          </div>
        </div>
      </div>

      {/* 3-Column Granular Breakdown: Sub-Niche, Micro-Niche, Target Audience */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
        {/* Sub-Niche */}
        <div className="bg-[#101012] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono uppercase text-[#A8A8B0] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#9BA3E8]" />
              SUB-NICHE
            </span>
          </div>
          <p className="text-sm font-semibold text-[#FAFAFA] leading-snug">
            {niche.subNiche}
          </p>
        </div>

        {/* Micro-Niche */}
        <div className="bg-[#101012] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono uppercase text-[#A8A8B0] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#F59E0B]" />
              MICRO-NICHE
            </span>
          </div>
          <p className="text-sm font-semibold text-[#FAFAFA] leading-snug">
            {niche.microNiche}
          </p>
        </div>

        {/* Target Audience */}
        <div className="bg-[#101012] border border-white/[0.06] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono uppercase text-[#A8A8B0] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#10B981]" />
              TARGET AUDIENCE
            </span>
          </div>
          <p className="text-sm font-semibold text-[#FAFAFA] leading-snug">
            {niche.targetAudience}
          </p>
        </div>
      </div>

      {/* Audience Interests & Positioning */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-[#101012]/60 border border-white/[0.04] rounded-xl p-4">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-2">
            AUDIENCE INTEREST CLUSTER
          </span>
          <div className="flex flex-wrap gap-1.5">
            {niche.audienceInterests.map((interest, i) => (
              <span
                key={i}
                className="px-2.5 py-1 rounded-lg text-xs bg-[#1B1B1E] text-[#A8A8B0] border border-white/[0.06]"
              >
                {interest}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-[#101012]/60 border border-white/[0.04] rounded-xl p-4">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">
            CHANNEL POSITIONING
          </span>
          <p className="text-xs text-[#A8A8B0] leading-relaxed">
            {niche.channelPositioning}
          </p>
        </div>
      </div>

      {/* Evidence Explanation: WHY */}
      <div
        id="niche-why-box"
        className="bg-[#0A0A0B] border border-white/[0.08] rounded-xl p-5 relative"
      >
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-4 h-4 text-[#9BA3E8]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#FAFAFA]">
            Evidence-Based Derivation (Why this Niche)
          </h4>
        </div>
        <p className="text-xs sm:text-sm text-[#A8A8B0] leading-relaxed font-sans">
          {niche.explanation}
        </p>
      </div>
    </div>
  );
};
