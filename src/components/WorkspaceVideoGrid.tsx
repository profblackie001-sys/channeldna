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
            <h2 className="text-lg font-bold tracking-tight text-[#FAFAFA]">
              Analyzed Video Library
            </h2>
            <span className="px-2 py-0.5 rounded text-xs font-mono bg-[#141416] text-[#A8A8B0] border border-white/[0.08]">
              {videos.length} Analyzed Public Videos
            </span>
          </div>
          <p className="text-xs text-[#A8A8B0] mt-0.5">
            Select 2 or more videos to run side-by-side pattern comparison.
          </p>
        </div>

        {/* Comparison Action Button */}
        {selectedVideoIds.length > 0 && (
          <button
            onClick={onOpenComparison}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#5E6AD2] hover:bg-[#4C58B8] transition-all flex items-center gap-2 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Compare Selected ({selectedVideoIds.length})</span>
          </button>
        )}
      </div>

      {/* Search & Filtering Toolbar */}
      <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-3.5 flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search bar */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#8F8F98] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search analyzed titles..."
            className="w-full bg-[#101012] border border-white/[0.08] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#FAFAFA] placeholder-[#8F8F98] focus:outline-none focus:border-[#5E6AD2]"
          />
        </div>

        {/* Filter and Sort options */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          <span className="text-xs font-mono text-[#8F8F98] shrink-0">Format:</span>
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="bg-[#101012] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#A8A8B0] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Formats ({videos.length})</option>
            {distinctFormats.map((f, i) => (
              <option key={i} value={f}>
                {f}
              </option>
            ))}
          </select>

          <span className="text-xs font-mono text-[#8F8F98] shrink-0 ml-2">Sort:</span>
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="bg-[#101012] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-[#A8A8B0] focus:outline-none cursor-pointer"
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
              className={`bg-[#141416] border rounded-2xl overflow-hidden flex flex-col justify-between transition-all group ${
                isSelected
                  ? 'border-[#5E6AD2] bg-[#1B1B1E]'
                  : 'border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div>
                {/* Thumbnail Header with Duration and Checkbox */}
                <div className="relative aspect-video w-full bg-[#101012] overflow-hidden">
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
                      <CheckSquare className="w-4 h-4 text-[#9BA3E8]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#A8A8B0]" />
                    )}
                  </button>

                  {/* Duration Badge */}
                  <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-xs font-mono bg-black/80 text-[#A8A8B0] backdrop-blur-sm">
                    {video.duration}
                  </div>

                  {/* Hook Type Badge */}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-xs font-mono uppercase bg-black/80 text-[#F59E0B] border border-white/10 backdrop-blur-sm">
                    {video.hookType || 'Hook'}
                  </div>
                </div>

                {/* Title & Metadata */}
                <div className="p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#FAFAFA] line-clamp-2 leading-snug group-hover:text-[#9BA3E8] transition-colors">
                    {video.title}
                  </h4>

                  <div className="flex items-center gap-2 text-xs font-mono text-[#8F8F98]">
                    <span className="text-[#10B981] font-semibold">{video.publicViews}</span>
                    <span>•</span>
                    <span>{video.publishedAt}</span>
                  </div>

                  {/* Format & Formula Tags */}
                  <div className="space-y-1 pt-1 text-xs font-mono">
                    <div className="flex items-center justify-between text-[#A8A8B0]">
                      <span className="text-[#8F8F98]">Format:</span>
                      <span className="truncate max-w-[140px]">{video.format || 'Tutorial'}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#A8A8B0]">
                      <span className="text-[#8F8F98]">Template:</span>
                      <span>{video.thumbnailTemplate || 'Template A'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Select / Compare Footer */}
              <div className="p-3 bg-[#101012] border-t border-white/[0.04] flex items-center justify-between">
                <button
                  onClick={() => onToggleSelect(video.id)}
                  className={`text-xs font-mono font-medium transition-colors cursor-pointer ${
                    isSelected ? 'text-[#9BA3E8]' : 'text-[#8F8F98] hover:text-[#A8A8B0]'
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
