import React from 'react';
import { X, Check, ArrowRight, Eye, Film, Scissors, Type, Image as ImageIcon } from 'lucide-react';
import { VideoItem } from '../types';

interface VideoComparisonModalProps {
  videos: VideoItem[];
  selectedVideoIds: string[];
  onToggleSelect: (id: string) => void;
  onClose: () => void;
}

export const VideoComparisonModal: React.FC<VideoComparisonModalProps> = ({
  videos,
  selectedVideoIds,
  onToggleSelect,
  onClose,
}) => {
  const selectedVideos = videos.filter((v) => selectedVideoIds.includes(v.id));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="bg-[#111827] border border-white/[0.12] rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#0D111A]">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#6366F1] font-bold">
              Video Comparison Matrix
            </span>
            <h3 className="text-lg font-bold text-[#F8FAFC]">
              Side-by-Side Observable Pattern Comparison
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[#151C2A] text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Select Bar */}
        <div className="p-4 bg-[#151C2A] border-b border-white/[0.06] overflow-x-auto flex items-center gap-2">
          <span className="text-xs text-[#94A3B8] font-mono shrink-0 mr-2">
            Select Videos to Compare ({selectedVideos.length}/3):
          </span>
          {videos.map((v) => {
            const isSel = selectedVideoIds.includes(v.id);
            return (
              <button
                key={v.id}
                onClick={() => onToggleSelect(v.id)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition-all truncate max-w-[200px] shrink-0 border cursor-pointer ${
                  isSel
                    ? 'bg-[#6366F1] text-white border-[#6366F1] font-bold'
                    : 'bg-[#0D111A] text-[#94A3B8] border-white/[0.08] hover:text-white'
                }`}
              >
                {isSel ? '✓ ' : '+ '}
                {v.title}
              </button>
            );
          })}
        </div>

        {/* Comparison Table / Matrix */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          {selectedVideos.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#94A3B8] font-mono">
              Please select at least 2 videos above to compare their observable mechanics.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {selectedVideos.map((video) => (
                <div
                  key={video.id}
                  className="bg-[#0D111A] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between space-y-4"
                >
                  <div>
                    {/* Thumbnail */}
                    <div className="aspect-video w-full rounded-lg overflow-hidden bg-black mb-3 relative">
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/80 text-[#94A3B8]">
                        {video.duration}
                      </div>
                    </div>

                    <h4 className="text-xs font-bold text-[#F8FAFC] line-clamp-2 mb-3">
                      {video.title}
                    </h4>

                    {/* Matrix Rows */}
                    <div className="space-y-2 text-xs">
                      <div className="p-2 bg-[#111827] rounded-lg border border-white/[0.04]">
                        <span className="text-[10px] font-mono text-[#64748B] block">PUBLIC VIEWS</span>
                        <span className="font-semibold text-[#10B981] font-mono">{video.publicViews}</span>
                      </div>

                      <div className="p-2 bg-[#111827] rounded-lg border border-white/[0.04]">
                        <span className="text-[10px] font-mono text-[#64748B] block">FORMAT</span>
                        <span className="font-semibold text-[#F8FAFC]">{video.format || 'Tutorial'}</span>
                      </div>

                      <div className="p-2 bg-[#111827] rounded-lg border border-white/[0.04]">
                        <span className="text-[10px] font-mono text-[#64748B] block">TITLE SYNTAX</span>
                        <span className="text-[#94A3B8] font-mono text-[11px]">{video.titleFormula || 'Standard Formula'}</span>
                      </div>

                      <div className="p-2 bg-[#111827] rounded-lg border border-white/[0.04]">
                        <span className="text-[10px] font-mono text-[#64748B] block">THUMBNAIL TEMPLATE</span>
                        <span className="font-semibold text-[#F59E0B]">{video.thumbnailTemplate || 'Template A'}</span>
                      </div>

                      <div className="p-2 bg-[#111827] rounded-lg border border-white/[0.04]">
                        <span className="text-[10px] font-mono text-[#64748B] block">PACING</span>
                        <span className="font-semibold text-[#8B5CF6]">{video.pacing || 'Fast-paced'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/[0.04] text-[10px] font-mono text-[#64748B] text-center">
                    Published: {video.publishedAt}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
