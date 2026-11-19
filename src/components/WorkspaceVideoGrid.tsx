import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckSquare,
  Square,
  Play,
  Eye,
  Clock,
  Sparkles,
  Layers,
  ArrowUpDown,
} from 'lucide-react';
import { VideoItem } from '../types';

interface WorkspaceVideoGridProps {
  videos: VideoItem[];
  selectedVideoIds: string[];
  onToggleSelect: (id: string) => void;
  onOpenComparison: () => void;
}

export const WorkspaceVideoGrid: React.FC<WorkspaceVideoGridProps> = ({
  videos,
  selectedVideoIds,
  onToggleSelect,
  onOpenComparison,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'default' | 'views' | 'duration'>('default');

  // Extract distinct formats
  const distinctFormats = Array.from(new Set(videos.map((v) => v.format || 'Standard')));

  // Filter & Sort
  let filtered = videos.filter((v) => {
    const matchesSearch = v.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFormat = formatFilter === 'ALL' || v.format === formatFilter;
    return matchesSearch && matchesFormat;
  });

  if (sortBy === 'views') {
    filtered = [...filtered].sort((a, b) => (b.viewCountNum || 0) - (a.viewCountNum || 0));
  } else if (sortBy === 'duration') {
    filtered = [...filtered].sort((a, b) => (b.durationSeconds || 0) - (a.durationSeconds || 0));
  }

  return (
    <div id="workspace-video-grid-root" className="space-y-6">
      {/* Top Header & Search / Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              Analyzed Video Library
            </h2>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#111827] text-[#94A3B8] border border-white/[0.08]">
              {videos.length} Analyzed Public Videos
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Select 2 or more videos to run side-by-side pattern comparison.
          </p>
        </div>

        {/* Comparison Action Button */}
        {selectedVideoIds.length > 0 && (
          <button
            onClick={onOpenComparison}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#6366F1] hover:bg-[#4F46E5] shadow-[0_0_16px_rgba(99,102,241,0.4)] transition-all flex items-center gap-2 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Compare Selected ({selectedVideoIds.length})</span>
          </button>
        )}
      </div>

      {/* Search & Filtering Toolbar */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-3.5 flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search bar */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search analyzed titles..."
            className="w-full bg-[#0D111A] border border-white/[0.08] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
          />
        </div>

        {/* Filter and Sort options */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          <span className="text-[11px] font-mono text-[#64748B] shrink-0">Format:</span>
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="bg-[#0D111A] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#94A3B8] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Formats ({videos.length})</option>
            {distinctFormats.map((f, i) => (
              <option key={i} value={f}>
                {f}
              </option>
            ))}
          </select>

          <span className="text-[11px] font-mono text-[#64748B] shrink-0 ml-2">Sort:</span>
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="bg-[#0D111A] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#94A3B8] focus:outline-none cursor-pointer"
          >
            <option value="default">Default Order</option>
            <option value="views">Most Views</option>
            <option value="duration">Longest Duration</option>
          </select>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((video) => {
          const isSelected = selectedVideoIds.includes(video.id);

          return (
            <div
              key={video.id}
              className={`bg-[#111827] border rounded-2xl overflow-hidden flex flex-col justify-between transition-all group ${
                isSelected
                  ? 'border-[#6366F1] shadow-[0_0_20px_rgba(99,102,241,0.2)] bg-[#151C2A]'
                  : 'border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div>
                {/* Thumbnail Header with Duration and Checkbox */}
                <div className="relative aspect-video w-full bg-[#0D111A] overflow-hidden">
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />

                  {/* Select Checkbox Button */}
                  <button
                    onClick={() => onToggleSelect(video.id)}
                    className="absolute top-2 left-2 p-1.5 rounded-lg bg-black/70 hover:bg-black text-white backdrop-blur-sm border border-white/20 cursor-pointer transition-all"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#6366F1]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#94A3B8]" />
                    )}
                  </button>

                  {/* Duration Badge */}
                  <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/80 text-[#94A3B8] backdrop-blur-sm">
                    {video.duration}
                  </div>

                  {/* Hook Type Badge */}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-[9px] font-mono uppercase bg-black/80 text-[#F59E0B] border border-white/10 backdrop-blur-sm">
                    {video.hookType || 'Hook'}
                  </div>
                </div>

                {/* Title & Metadata */}
                <div className="p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#F8FAFC] line-clamp-2 leading-snug group-hover:text-[#6366F1] transition-colors">
                    {video.title}
                  </h4>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#64748B]">
                    <span className="text-[#10B981] font-semibold">{video.publicViews}</span>
                    <span>•</span>
                    <span>{video.publishedAt}</span>
                  </div>

                  {/* Format & Formula Tags */}
                  <div className="space-y-1 pt-1 text-[10px] font-mono">
                    <div className="flex items-center justify-between text-[#94A3B8]">
                      <span className="text-[#64748B]">Format:</span>
                      <span className="truncate max-w-[140px]">{video.format || 'Tutorial'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#94A3B8]">
                      <span className="text-[#64748B]">Template:</span>
                      <span>{video.thumbnailTemplate || 'Template A'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Select / Compare Footer */}
              <div className="p-3 bg-[#0D111A] border-t border-white/[0.04] flex items-center justify-between">
                <button
                  onClick={() => onToggleSelect(video.id)}
                  className={`text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                    isSelected ? 'text-[#6366F1]' : 'text-[#64748B] hover:text-[#94A3B8]'
                  }`}
                >
                  {isSelected ? 'Selected for comparison ✓' : '+ Add to comparison'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
