import React, { useState, useEffect } from 'react';
import { Search, X, ArrowRight, Sparkles, Film } from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChannel: (handle: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectChannel,
}) => {
  const [query, setQuery] = useState('');

  const suggestions = [
    { handle: '@veritasium', name: 'Veritasium', category: 'Science & Education' },
    { handle: '@mkbhd', name: 'Marques Brownlee', category: 'Tech & Consumer Hardware' },
    { handle: '@aliabdaal', name: 'Ali Abdaal', category: 'Productivity & Creator Business' },
    { handle: '@mrbeast', name: 'MrBeast', category: 'Entertainment & Spectacle' },
    { handle: '@hubermanlab', name: 'Andrew Huberman', category: 'Health & Neuroscience' },
  ];

  const filtered = suggestions.filter(
    (s) =>
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.handle.toLowerCase().includes(query.toLowerCase()) ||
      s.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        // toggle handled by parent
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id="search-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="search-modal-container"
        className="w-full max-w-xl bg-[#141416] border border-white/[0.12] rounded-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3.5 border-b border-white/[0.08] bg-[#101012]">
          <Search className="w-4 h-4 text-[#8F8F98] mr-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels or paste handle..."
            autoFocus
            className="w-full bg-transparent text-sm text-[#FAFAFA] placeholder-[#8F8F98] focus:outline-none font-sans"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#8F8F98] hover:text-[#FAFAFA] hover:bg-white/[0.04] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Suggestions List */}
        <div className="p-3 max-h-80 overflow-y-auto space-y-1">
          <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#8F8F98]">
            Suggested Channels
          </div>

          {filtered.length > 0 ? (
            filtered.map((item) => (
              <button
                key={item.handle}
                onClick={() => {
                  onSelectChannel(item.handle);
                  onClose();
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[#1B1B1E] text-left transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#0A0A0B] border border-white/[0.06] group-hover:border-[#E03131]/40 transition-colors">
                    <YouTubePlayIcon size="sm" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#FAFAFA] group-hover:text-white">
                      {item.name}
                    </div>
                    <div className="text-xs font-mono text-[#8F8F98] flex items-center gap-1.5">
                      <span>{item.handle}</span>
                      <span>•</span>
                      <span className="text-[#A8A8B0]">{item.category}</span>
                    </div>
                  </div>
                </div>

                <ArrowRight className="w-3.5 h-3.5 text-[#8F8F98] group-hover:text-white group-hover:translate-x-1 transition-all" />
              </button>
            ))
          ) : (
            <div className="py-6 text-center text-xs text-[#8F8F98]">
              No channels match "{query}"
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#0A0A0B] border-t border-white/[0.06] flex items-center justify-between text-xs text-[#8F8F98]">
          <span>Press ESC to close</span>
          <span className="font-mono">ChannelDNA Index</span>
        </div>
      </div>
    </div>
  );
};
