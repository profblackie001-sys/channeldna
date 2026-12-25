import React, { useState } from 'react';
import { TopicMapNode, VideoItem } from '../types';
import { Network, Folder, Video, ChevronRight, ChevronDown, Sparkles, ExternalLink } from 'lucide-react';

interface TopicMapViewerProps {
  topicMap: TopicMapNode[];
  videos?: VideoItem[];
  onSelectVideo?: (video: VideoItem) => void;
}

export const TopicMapViewer: React.FC<TopicMapViewerProps> = ({
  topicMap,
  videos = [],
  onSelectVideo,
}) => {
  const [selectedTopic, setSelectedTopic] = useState<TopicMapNode | null>(topicMap[0] || null);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    [topicMap[0]?.id || 'root']: true,
  });

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Find videos matching the selected topic keyword
  const matchingVideos = selectedTopic
    ? videos.filter((v) =>
        v.title.toLowerCase().includes(selectedTopic.name.toLowerCase()) ||
        v.topic?.toLowerCase().includes(selectedTopic.name.toLowerCase())
      )
    : [];

  const displayVideos = matchingVideos.length > 0 ? matchingVideos : videos.slice(0, 4);

  return (
    <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-[#9BA3E8]">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#FAFAFA]">
              Interactive Channel Topic Taxonomy Map
            </h3>
            <p className="text-xs text-[#A8A8B0]">
              Hierarchical map of recurring topic clusters observed across the sample. Click any node to filter related videos.
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-white/[0.04] text-[#A8A8B0] border border-white/[0.06] self-start sm:self-auto">
          {topicMap.length} Primary Clusters
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Tree View of Topics */}
        <div className="lg:col-span-6 space-y-3">
          <div className="text-xs font-mono text-[#A8A8B0] uppercase tracking-wider">
            Observed Topic Clusters & Sub-Categories
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2">
            {topicMap.map((node) => {
              const isSelected = selectedTopic?.id === node.id;
              const isExpanded = !!expandedNodes[node.id];

              return (
                <div key={node.id} className="space-y-1.5">
                  <div
                    onClick={() => setSelectedTopic(node)}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white/[0.04] border-white/[0.1] text-white shadow-md'
                        : 'bg-white/[0.02] hover:bg-white/[0.05] border-white/[0.06] text-[#A8A8B0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {node.children && node.children.length > 0 ? (
                        <button
                          onClick={(e) => toggleExpand(node.id, e)}
                          className="p-1 hover:bg-white/10 rounded transition-colors text-[#A8A8B0]"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-[#9BA3E8] shrink-0 ml-1" />
                      )}
                      <span className="text-xs font-semibold truncate text-[#FAFAFA]">
                        {node.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/[0.06] text-[#A8A8B0]">
                        ~{node.percentage || 25}% of uploads
                      </span>
                    </div>
                  </div>

                  {/* Children / Sub-nodes */}
                  {isExpanded && node.children && (
                    <div className="pl-6 space-y-1.5 border-l-2 border-white/[0.08] ml-4">
                      {node.children.map((sub) => {
                        const isSubSelected = selectedTopic?.id === sub.id;
                        return (
                          <div
                            key={sub.id}
                            onClick={() => setSelectedTopic(sub)}
                            className={`flex items-center justify-between p-2.5 rounded-lg border text-xs transition-all cursor-pointer ${
                              isSubSelected
                                ? 'bg-white/[0.04] border-white/[0.1] text-white font-medium'
                                : 'bg-white/[0.01] hover:bg-white/[0.04] border-white/[0.04] text-[#A8A8B0] hover:text-[#FAFAFA]'
                            }`}
                          >
                            <span className="truncate">{sub.name}</span>
                            <span className="text-xs font-mono text-[#8F8F98]">
                              {sub.videoCount} sample hits
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Topic Details & Linked Videos */}
        <div className="lg:col-span-6 rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 sm:p-5 flex flex-col justify-between space-y-4">
          {selectedTopic ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span className="text-xs font-mono uppercase text-[#9BA3E8] font-bold">
                      Topic Cluster Drill-Down
                    </span>
                  </div>
                  <span className="text-xs font-mono text-[#A8A8B0]">
                    {selectedTopic.percentage ? `${selectedTopic.percentage}% Frequency` : 'Core Branch'}
                  </span>
                </div>

                <h4 className="text-base font-bold text-[#FAFAFA]">
                  {selectedTopic.name}
                </h4>

                <p className="text-xs text-[#A8A8B0] leading-relaxed">
                  {selectedTopic.percentage ? `About ${selectedTopic.percentage}% of the sampled uploads sit in this cluster.` : 'A recurring cluster in the sampled uploads.'} The titles below are the observed examples from the sample.
                </p>

                {/* Example Titles from this Topic */}
                {selectedTopic.exampleVideoTitles && selectedTopic.exampleVideoTitles.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <div className="text-xs font-mono text-[#8F8F98] uppercase">
                      Observed Title Samples:
                    </div>
                    <ul className="space-y-1">
                      {selectedTopic.exampleVideoTitles.map((title, i) => (
                        <li
                          key={i}
                          className="text-xs text-[#D4D4D8] bg-white/[0.03] p-2 rounded-lg border border-white/[0.04] flex items-start gap-2"
                        >
                          <span className="text-[#9BA3E8] font-bold shrink-0">•</span>
                          <span className="line-clamp-2">"{title}"</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Sample Videos Linked to Topic */}
              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <div className="text-xs font-mono text-[#A8A8B0] flex items-center justify-between">
                  <span>Linked Videos in Dataset ({displayVideos.length})</span>
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {displayVideos.map((vid) => (
                    <div
                      key={vid.id}
                      onClick={() => onSelectVideo?.(vid)}
                      className="p-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.04] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Video className="w-3.5 h-3.5 text-[#9BA3E8] shrink-0" />
                        <span className="truncate text-[#D4D4D8] group-hover:text-white font-medium">
                          {vid.title}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-[#8F8F98] shrink-0">
                        {vid.duration || 'Video'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-[#A8A8B0] text-xs">
              Select a topic from the taxonomy tree to inspect associated videos and titles.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
