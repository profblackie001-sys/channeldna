import React from 'react';
import { Layers, Plus, Sparkles, ArrowRight, ChevronRight, Target } from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { ChannelAnalysisResult } from '../types';

interface ChannelsViewProps {
  onAnalyzeNew: () => void;
  savedAnalyses?: ChannelAnalysisResult[];
  onSelectChannel?: (analysis: ChannelAnalysisResult) => void;
}

export const ChannelsView: React.FC<ChannelsViewProps> = ({
  onAnalyzeNew,
  savedAnalyses = [],
  onSelectChannel,
}) => {
  return (
    <div id="channels-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Tracked Channels & Blueprints
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Collection of analyzed YouTube channels and competitive intelligence workspaces.
          </p>
        </div>

        <button
          id="btn-channels-new"
          onClick={onAnalyzeNew}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#FF0000] hover:bg-[#E60000] hover:shadow-[0_0_18px_rgba(255,0,0,0.4)] transition-all flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Analyze Channel</span>
        </button>
      </div>

      {savedAnalyses.length === 0 ? (
        /* Empty State */
        <div className="bg-[#111827] border border-white/[0.08] border-dashed rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="p-4 rounded-2xl bg-[#0D111A] border border-white/[0.08] mb-4">
            <Layers className="w-8 h-8 text-[#6366F1]" />
          </div>
          <h3 className="text-lg font-bold text-[#F8FAFC] mb-1">
            No tracked channels yet
          </h3>
          <p className="text-sm text-[#94A3B8] max-w-sm mb-6">
            Paste any YouTube channel link on the Analyze tab to decode its content blueprints and save it here.
          </p>
          <button
            onClick={onAnalyzeNew}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#151C2A] hover:bg-[#1E293B] border border-white/10 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Analyze First Channel</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8]" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {savedAnalyses.map((item) => (
            <div
              key={item.channel.id}
              onClick={() => onSelectChannel?.(item)}
              className="bg-[#111827] border border-white/[0.08] hover:border-white/20 rounded-2xl p-5 cursor-pointer transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <YouTubePlayIcon size="sm" />
                    <div>
                      <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#6366F1] transition-colors">
                        {item.channel.name}
                      </h4>
                      <span className="text-xs font-mono text-[#64748B]">{item.channel.handle}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#6366F1]/10 text-[#6366F1] border border-[#6366F1]/20 font-bold">
                    DNA Ready
                  </span>
                </div>

                <div className="p-3 bg-[#0D111A] rounded-xl border border-white/[0.04] space-y-1.5 my-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Niche:</span>
                    <span className="text-[#F8FAFC] font-semibold truncate max-w-[170px]">{item.niche.primaryNiche}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Dominant Format:</span>
                    <span className="text-[#10B981] truncate max-w-[170px]">{item.videoFormats[0]?.formatName || 'Breakdown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Pacing:</span>
                    <span className="text-[#8B5CF6]">{item.pacing.overallCadence}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                <span>{item.channel.videoCount} videos indexed</span>
                <span className="text-[#6366F1] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  Explore DNA <ChevronRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
