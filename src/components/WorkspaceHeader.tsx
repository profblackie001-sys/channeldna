import React, { useState } from 'react';
import {
  Sparkles,
  Share2,
  ExternalLink,
  Check,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';

interface WorkspaceHeaderProps {
  channelName?: string;
  channelHandle?: string;
  channelUrl?: string;
  avatarUrl?: string;
  onReanalyze?: () => void;
  isAnalyzing?: boolean;
  onOpenMasterPrompt?: () => void;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  channelName = 'Channel Name',
  channelHandle = '@channel',
  channelUrl,
  avatarUrl,
  onReanalyze,
  isAnalyzing = false,
  onOpenMasterPrompt,
}) => {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleShare = () => {
    navigator.clipboard?.writeText(channelUrl || `https://www.youtube.com/${channelHandle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const youtubeHref = channelUrl || `https://www.youtube.com/${channelHandle}`;

  return (
    <div
      id="workspace-header"
      className="w-full bg-[#141416] border-b border-white/[0.08] p-5 sm:p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        {/* Channel Identity */}
        <div className="flex items-center gap-4">
          {/* YouTube thumbnail/avatar with fallback */}
          <div
            id="channel-avatar-placeholder"
            className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#101012] border border-white/[0.12] flex items-center justify-center shrink-0 shadow-inner overflow-hidden group"
          >
            {avatarUrl && !imgError ? (
              <img
                src={avatarUrl}
                alt={channelName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <YouTubePlayIcon size="sm" />
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[#FAFAFA] truncate">
                {channelName}
              </h1>
              <span className="px-2 py-0.5 rounded text-xs font-medium bg-[#E03131]/10 text-[#FF4D4D] border border-[#E03131]/20 flex items-center gap-1 shrink-0">
                <YouTubePlayIcon size="sm" className="scale-75 origin-left" />
                YouTube Channel
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-[#A8A8B0]">
              <span className="font-mono text-[#FAFAFA]/80">{channelHandle}</span>
              <span className="hidden sm:inline">•</span>
              <span className="text-[#8F8F98] hidden sm:inline">Verified Public Channel Data</span>
              <span>•</span>
              <a
                href={youtubeHref}
                target="_blank"
                rel="noreferrer"
                className="text-[#8F8F98] flex items-center gap-1 hover:text-[#A8A8B0] transition-colors cursor-pointer"
              >
                View on YouTube <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div id="workspace-header-actions" className="flex items-center flex-wrap gap-2.5">
          {/* Analyze Button */}
          <button
            id="workspace-btn-analyze"
            onClick={onReanalyze}
            disabled={isAnalyzing}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#E03131] hover:bg-[#C92A2A] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isAnalyzing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Analyze</span>
          </button>

          {/* Share Button */}
          <button
            id="workspace-btn-share"
            onClick={handleShare}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-[#FAFAFA] bg-[#1B1B1E] hover:bg-[#26262A] border border-white/[0.08] hover:border-white/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#10B981]" />
                <span className="text-[#10B981]">Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-[#A8A8B0]" />
                <span>Share</span>
              </>
            )}
          </button>

          {/* Master AI Prompt Button (For ChatGPT / Claude) */}
          {onOpenMasterPrompt && (
            <button
              id="workspace-btn-master-prompt"
              type="button"
              onClick={onOpenMasterPrompt}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#5E6AD2] hover:bg-[#4C58B8] transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Wand2 className="w-4 h-4" />
              <span>AI Master Prompt</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
