import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Layers,
  Layout,
  Palette,
  Eye,
  CheckCircle2,
  ExternalLink,
  Sliders,
} from 'lucide-react';
import { ThumbnailPatterns, VideoItem } from '../types';

interface ThumbnailGalleryProps {
  thumbnailPatterns: ThumbnailPatterns;
  videos: VideoItem[];
}

export const ThumbnailGallery: React.FC<ThumbnailGalleryProps> = ({
  thumbnailPatterns,
  videos,
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('all');
  const [activeThumbnailIndex, setActiveThumbnailIndex] = useState<number | null>(null);

  const filteredVideos =
    selectedTemplateId === 'all'
      ? videos
      : videos.filter(
          (v) =>
            v.thumbnailTemplate?.toLowerCase().includes(selectedTemplateId.replace('template-', '')) ||
            selectedTemplateId === 'all'
        );

  return (
    <div id="thumbnail-gallery-root" className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              Thumbnail Design System & Template Detection
            </h2>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#111827] text-[#94A3B8] border border-white/[0.08]">
              {thumbnailPatterns.templates.length} Templates Detected
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Deconstructing composition, typography placement, contrast ratios, and recurring design templates.
          </p>
        </div>
      </div>

      {/* Visual Design Mechanics Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
            COMPOSITION
          </span>
          <p className="text-xs font-semibold text-[#F8FAFC] line-clamp-1">
            {thumbnailPatterns.composition}
          </p>
        </div>

        <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
            TEXT DENSITY
          </span>
          <p className="text-xs font-semibold text-[#F8FAFC]">
            {thumbnailPatterns.textAmount}
          </p>
        </div>

        <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
            CONTRAST RATIO
          </span>
          <p className="text-xs font-semibold text-[#10B981]">
            {thumbnailPatterns.contrastRatio}
          </p>
        </div>

        <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-[10px] font-mono uppercase text-[#64748B] block mb-1">
            ACCENT ELEMENTS
          </span>
          <p className="text-xs font-semibold text-[#F59E0B] line-clamp-1">
            {thumbnailPatterns.visualAccents.join(', ')}
          </p>
        </div>
      </div>

      {/* Template Groups Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {thumbnailPatterns.templates.map((template) => {
          const isSelected = selectedTemplateId === template.id;
          return (
            <div
              key={template.id}
              onClick={() => setSelectedTemplateId(isSelected ? 'all' : template.id)}
              className={`p-5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#151C2A] border-[#6366F1] shadow-[0_0_20px_rgba(99,102,241,0.2)]'
                  : 'bg-[#111827] border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold font-mono uppercase text-[#6366F1]">
                    {template.name}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#0D111A] text-[#94A3B8] border border-white/[0.06]">
                    {template.count} videos ({template.percentage}%)
                  </span>
                </div>

                <p className="text-xs text-[#94A3B8] leading-relaxed mb-4">
                  {template.description}
                </p>

                <div className="space-y-2 text-[11px] font-mono bg-[#0D111A] p-3 rounded-lg border border-white/[0.04]">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Subject:</span>
                    <span className="text-[#F8FAFC] text-right font-sans">{template.subjectLayout}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Text:</span>
                    <span className="text-[#F8FAFC] text-right font-sans">{template.textLayout}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Accent:</span>
                    <span className="text-[#F59E0B] font-sans">{template.colorAccent}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Click to filter sample</span>
                <span className="text-[#6366F1] font-semibold">
                  {isSelected ? 'Filtered ✓' : 'Filter →'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#64748B]">Filter by template:</span>
          <button
            onClick={() => setSelectedTemplateId('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
              selectedTemplateId === 'all'
                ? 'bg-[#6366F1] text-white font-bold'
                : 'bg-[#111827] text-[#94A3B8] border border-white/[0.08]'
            }`}
          >
            All ({videos.length})
          </button>
          {thumbnailPatterns.templates.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedTemplateId(t.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                selectedTemplateId === t.id
                  ? 'bg-[#6366F1] text-white font-bold'
                  : 'bg-[#111827] text-[#94A3B8] border border-white/[0.08]'
              }`}
            >
              {t.name} ({t.count})
            </button>
          ))}
        </div>
      </div>

      {/* Thumbnails Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredVideos.map((video, idx) => (
          <div
            key={video.id}
            onClick={() => setActiveThumbnailIndex(idx)}
            className="group bg-[#111827] border border-white/[0.08] hover:border-white/20 rounded-xl overflow-hidden cursor-pointer transition-all flex flex-col justify-between"
          >
            <div>
              {/* Thumbnail Image */}
              <div className="relative aspect-video w-full bg-[#0D111A] overflow-hidden">
                <img
                  src={video.thumbnailUrl}
                  alt={video.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    // Fallback to elegant placeholder if external image is restricted
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-mono bg-black/80 text-[#F8FAFC] border border-white/10 backdrop-blur-sm">
                  {video.thumbnailTemplate || 'Template A'}
                </div>
                <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-black/80 text-[#94A3B8]">
                  {video.duration}
                </div>
              </div>

              {/* Title and stats */}
              <div className="p-3.5">
                <h4 className="text-xs font-semibold text-[#F8FAFC] line-clamp-2 leading-snug group-hover:text-[#6366F1] transition-colors">
                  {video.title}
                </h4>
                <div className="flex items-center gap-2 mt-2 text-[10px] font-mono text-[#64748B]">
                  <span>{video.publicViews}</span>
                  <span>•</span>
                  <span>{video.publishedAt}</span>
                </div>
              </div>
            </div>

            <div className="px-3.5 pb-3 pt-1 border-t border-white/[0.04] flex items-center justify-between text-[10px] font-mono text-[#64748B]">
              <span>Observed Template</span>
              <span className="text-[#94A3B8]">{video.thumbnailTemplate || 'Standard'}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Thumbnail Inspection Modal */}
      {activeThumbnailIndex !== null && filteredVideos[activeThumbnailIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setActiveThumbnailIndex(null)}
        >
          <div
            className="bg-[#111827] border border-white/[0.12] rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#6366F1] font-bold">
                  Thumbnail Design Breakdown
                </span>
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  {filteredVideos[activeThumbnailIndex].title}
                </h3>
              </div>
              <button
                onClick={() => setActiveThumbnailIndex(null)}
                className="text-[#94A3B8] hover:text-white text-sm font-mono cursor-pointer"
              >
                ✕ Close
              </button>
            </div>

            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10">
              <img
                src={filteredVideos[activeThumbnailIndex].thumbnailUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-[#0D111A] rounded-xl border border-white/[0.04]">
                <span className="text-[10px] font-mono text-[#64748B] block">TEMPLATE</span>
                <span className="font-semibold text-[#F8FAFC]">
                  {filteredVideos[activeThumbnailIndex].thumbnailTemplate || 'Template A'}
                </span>
              </div>
              <div className="p-3 bg-[#0D111A] rounded-xl border border-white/[0.04]">
                <span className="text-[10px] font-mono text-[#64748B] block">PUBLIC VIEWS</span>
                <span className="font-semibold text-[#10B981]">
                  {filteredVideos[activeThumbnailIndex].publicViews}
                </span>
              </div>
              <div className="p-3 bg-[#0D111A] rounded-xl border border-white/[0.04]">
                <span className="text-[10px] font-mono text-[#64748B] block">HOOK PATTERN</span>
                <span className="font-semibold text-[#F59E0B]">
                  {filteredVideos[activeThumbnailIndex].hookType || 'High Stakes'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Observed design system: Asymmetrical split composition with high focal contrast against dark viewer feeds.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
