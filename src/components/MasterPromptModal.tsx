import React, { useState, useMemo } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Wand2,
  Terminal,
} from 'lucide-react';
import { ChannelAnalysisResult } from '../types';
import {
  generateMasterAIPrompt,
  MasterPromptMode,
  TargetVideoLength,
} from '../utils/masterPromptGenerator';

interface MasterPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: ChannelAnalysisResult;
}

export const MasterPromptModal: React.FC<MasterPromptModalProps> = ({
  isOpen,
  onClose,
  analysis,
}) => {
  const [mode, setMode] = useState<MasterPromptMode>('full');
  const [targetLength, setTargetLength] = useState<TargetVideoLength>('mid');
  const [topic, setTopic] = useState('');
  const [copied, setCopied] = useState(false);

  const generatedPrompt = useMemo(
    () =>
      generateMasterAIPrompt(analysis, {
        mode,
        topic,
        targetLength,
      }),
    [analysis, mode, topic, targetLength, isOpen]
  );

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const blob = new Blob([generatedPrompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.channel.handle.replace('@', '')}-${mode}-chatgpt-prompt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      id="master-prompt-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
    >
      <div className="bg-[#111827] border border-white/[0.12] rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#0D111A]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6366F1]/30 to-emerald-500/20 border border-[#6366F1]/40 flex items-center justify-center text-[#818CF8] shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                ChatGPT / Claude Master AI Prompt
              </h2>
              <p className="text-[11px] sm:text-xs text-[#94A3B8] truncate">
                Paste into ChatGPT or Claude Code to build scripts, thumbnails & workflows like{' '}
                <span className="text-[#818CF8] font-mono">{analysis.channel.handle}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-500 text-black'
                  : 'bg-[#6366F1] hover:bg-[#4F46E5] text-white shadow-lg shadow-[#6366F1]/25'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied for AI!' : 'Copy Prompt'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-xl transition-colors cursor-pointer"
              title="Download as .txt"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">.txt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#94A3B8] hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
              aria-label="Close Master Prompt Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Prompt Customization Bar */}
        <div className="p-3.5 sm:p-4 bg-[#0B0F19] border-b border-white/[0.08] space-y-3">
          {/* Output Mode Tabs + Target Length */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0">
              <button
                type="button"
                onClick={() => setMode('full')}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'full'
                    ? 'bg-[#6366F1]/20 text-[#818CF8] border border-[#6366F1]/40'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Full Package</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('script')}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'script'
                    ? 'bg-[#6366F1]/20 text-[#818CF8] border border-[#6366F1]/40'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Scriptwriter</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('skill')}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'skill'
                    ? 'bg-[#6366F1]/20 text-[#818CF8] border border-[#6366F1]/40'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Build Skill / Code</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('thumbnail')}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'thumbnail'
                    ? 'bg-[#6366F1]/20 text-[#818CF8] border border-[#6366F1]/40'
                    : 'bg-white/[0.04] text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Thumbnails Only</span>
              </button>
            </div>

            {mode !== 'thumbnail' && (
              <div className="flex items-center gap-1.5 bg-[#080B12] p-0.5 rounded-lg border border-white/[0.08] self-start sm:self-auto">
                {[
                  { id: 'short' as const, label: 'Short (<60s)' },
                  { id: 'mid' as const, label: '8–12m' },
                  { id: 'deep' as const, label: '15–22m' },
                ].map((len) => (
                  <button
                    key={len.id}
                    type="button"
                    onClick={() => setTargetLength(len.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      targetLength === len.id
                        ? 'bg-[#1E293B] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {len.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Custom Video Topic Input */}
          <div>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Optional: Type your new video topic here (e.g. 'What if Earth stopped spinning for 5 seconds?')..."
              className="w-full px-3.5 py-2 bg-[#080B12] border border-white/[0.1] focus:border-[#6366F1] rounded-xl text-xs text-white placeholder-[#64748B] outline-none transition-colors"
            />
          </div>
        </div>

        {/* Prompt Code Viewer */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#080B12] font-mono text-[11px] sm:text-xs text-[#CBD5E1]">
          <pre className="whitespace-pre-wrap leading-relaxed">{generatedPrompt}</pre>
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 border-t border-white/[0.08] bg-[#0D111A] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
          <span>
            Includes Vision thumbnail DNA, title formulas & transcript retention pacing ({generatedPrompt.length.toLocaleString()} chars)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-white/[0.06] hover:bg-white/[0.1] text-[#F8FAFC] rounded-lg transition-colors cursor-pointer font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
