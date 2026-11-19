import React, { useState } from 'react';
import {
  Bookmark,
  X,
  Copy,
  Check,
  Trash2,
  Download,
  Search,
  Filter,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { SavedInsight } from '../types';

interface SavedInsightsModalProps {
  isOpen: boolean;
  onClose: () => void;
  insights: SavedInsight[];
  onDeleteInsight?: (id: string) => void;
  channelHandle?: string;
}

export const SavedInsightsModal: React.FC<SavedInsightsModalProps> = ({
  isOpen,
  onClose,
  insights,
  onDeleteInsight,
  channelHandle = '@channel',
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const filtered = insights.filter((item) => {
    const matchesCat =
      filterCategory === 'all' || item.category === filterCategory;
    const matchesSearch =
      searchQuery.trim() === '' ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.insight.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.evidence && item.evidence.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportAll = () => {
    const dataStr = JSON.stringify(insights, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `channeldna-insights-${channelHandle.replace('@', '')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      id="saved-insights-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn"
    >
      <div className="bg-[#111827] border border-white/[0.12] rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#0D111A]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/20 flex items-center justify-center text-[#6366F1]">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#F8FAFC]">Saved Channel Insights</h2>
              <p className="text-xs text-[#94A3B8]">
                Collected evidence and analytical deductions for <span className="text-[#6366F1] font-mono">{channelHandle}</span> ({insights.length} total)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {insights.length > 0 && (
              <button
                onClick={handleExportAll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F8FAFC] bg-white/[0.06] hover:bg-white/[0.1] rounded-lg border border-white/[0.08] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter / Search Bar */}
        <div className="p-4 border-b border-white/[0.06] bg-[#080B12]/50 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search saved findings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#111827] border border-white/[0.08] rounded-lg text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['all', 'niche', 'content', 'titles', 'thumbnails', 'editing', 'structure'].map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                  filterCategory === cat
                    ? 'bg-[#6366F1] text-white'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.08]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Insights Content List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Sparkles className="w-8 h-8 text-[#64748B] mx-auto mb-3 opacity-40" />
              <h3 className="text-sm font-semibold text-[#94A3B8]">No saved insights found</h3>
              <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto">
                {insights.length === 0
                  ? 'Click "Save Insight" on any AI Analyst response in the chat to bookmark findings here.'
                  : 'No insights match your search or filter.'}
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#0D111A] border border-white/[0.08] hover:border-white/[0.14] transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#6366F1]/10 text-[#6366F1] border border-[#6366F1]/20 font-bold">
                      {item.category || 'Insight'}
                    </span>
                    <span className="text-xs font-semibold text-[#F8FAFC]">{item.title}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopy(item.id, `${item.title}\n\n${item.insight}\n\nEvidence: ${item.evidence || 'N/A'}`)}
                      className="p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] rounded-md transition-colors cursor-pointer"
                      title="Copy insight"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {onDeleteInsight && (
                      <button
                        onClick={() => onDeleteInsight(item.id)}
                        className="p-1.5 text-[#94A3B8] hover:text-[#F43F5E] hover:bg-white/[0.06] rounded-md transition-colors cursor-pointer"
                        title="Delete insight"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#CBD5E1] whitespace-pre-wrap leading-relaxed">
                  {item.insight}
                </p>

                {item.evidence && (
                  <div className="p-2.5 rounded-lg bg-[#080B12] border border-white/[0.04] text-[11px] text-[#94A3B8]">
                    <span className="font-semibold text-[#6366F1] mr-1">Observed Evidence:</span>
                    {item.evidence}
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-[#64748B] pt-1">
                  <span>Confidence: {item.confidence || 'High'}</span>
                  <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] bg-[#0D111A] flex items-center justify-between text-xs text-[#94A3B8]">
          <span>{filtered.length} insights visible</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white/[0.08] hover:bg-white/[0.12] text-[#F8FAFC] rounded-lg transition-colors cursor-pointer font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
