import React, { useState } from 'react';
import {
  History,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Cloud,
  LogIn,
  Loader2,
  Trash2,
  Copy,
  Check,
  Code2,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { ChannelAnalysisResult } from '../types';
import { useCloudSync } from '../context/CloudSyncContext';
import { toValidDocId } from '../firebase';

interface HistoryViewProps {
  onAnalyzeNew: () => void;
  savedAnalyses?: ChannelAnalysisResult[];
  onSelectAnalysis?: (analysis: ChannelAnalysisResult) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  onAnalyzeNew,
  savedAnalyses = [],
  onSelectAnalysis,
}) => {
  const {
    user,
    isSigningIn,
    isSyncing,
    cloudAnalyses,
    cloudSkills,
    signInWithGoogle,
    deleteCloudAnalysis,
    deleteCloudSkill,
  } = useCloudSync();

  const [copiedSkillId, setCopiedSkillId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const cloudChannelIds = new Set(
    cloudAnalyses.map((item) => toValidDocId(item.channel.id || item.channel.handle, 'ch'))
  );

  const handleCopySkill = (skillId: string, prompt: string) => {
    navigator.clipboard.writeText(prompt);
    setCopiedSkillId(skillId);
    setTimeout(() => setCopiedSkillId(null), 2000);
  };

  const handleDeleteCloudAnalysis = async (e: React.MouseEvent, channelId: string) => {
    e.stopPropagation();
    setDeletingId(channelId);
    try {
      await deleteCloudAnalysis(channelId);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteSkill = async (skillId: string) => {
    setDeletingId(skillId);
    try {
      await deleteCloudSkill(skillId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div id="history-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Analysis History & Cloud Library
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Audit logs, synced channel reverse-engineering snapshots, and saved production skills.
          </p>
        </div>
      </div>

      {/* Cross-Device Cloud Sync Banner */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div
            className={`p-2.5 rounded-xl border shrink-0 ${
              user
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                : 'bg-[#6366F1]/10 border-[#6366F1]/25 text-[#818CF8]'
            }`}
          >
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-[#F8FAFC]">
                {user ? 'Cross-Device Cloud Sync Active' : 'Sync Across Phone & Computer'}
              </h2>
              {isSyncing && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#818CF8]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Syncing...
                </span>
              )}
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {user
                ? `Signed in as ${user.email} — ${cloudAnalyses.length} channels, ${cloudSkills.length} build skills synced in real time.`
                : 'Sign in with Google once to back up analyzed channels, blueprints, and extracted Claude Code workflows across all your devices.'}
            </p>
          </div>
        </div>

        {!user && (
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isSigningIn}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#6366F1] hover:bg-[#5558E3] transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          >
            {isSigningIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
            <span>Sign in with Google</span>
          </button>
        )}
      </div>

      {/* Synced Build Skills & Code Workflows Section */}
      {user && cloudSkills.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#A78BFA]" />
                <span>Synced Build Skills & Code Workflows</span>
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Copy any extracted Claude Code / production skill directly on desktop or mobile.
              </p>
            </div>
            <span className="text-xs font-mono text-[#64748B]">{cloudSkills.length} saved</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cloudSkills.map((skill) => (
              <div
                key={skill.id}
                className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-[#F8FAFC] truncate">
                          {skill.channelName}
                        </h3>
                        {skill.isCodeDriven && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/30">
                            <Code2 className="w-2.5 h-2.5" />
                            Code-Driven
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono text-[#64748B]">{skill.channelHandle}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteSkill(skill.id)}
                      disabled={deletingId === skill.id}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete saved skill from cloud"
                    >
                      {deletingId === skill.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed line-clamp-2">
                    {skill.creationMethodSummary}
                  </p>

                  {skill.detectedStack.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {skill.detectedStack.slice(0, 6).map((tech, idx) => (
                        <span
                          key={`${tech}-${idx}`}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#0D111A] text-[#CBD5E1] border border-white/[0.06]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#64748B]">
                    {skill.tutorialsCount} source tutorials
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopySkill(skill.id, skill.skillPrompt)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      copiedSkillId === skill.id
                        ? 'bg-emerald-500 text-black'
                        : 'bg-[#6366F1]/15 hover:bg-[#6366F1]/25 text-[#818CF8] border border-[#6366F1]/30'
                    }`}
                  >
                    {copiedSkillId === skill.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied Skill</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Skill Prompt</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analyzed Channels List */}
      {savedAnalyses.length === 0 ? (
        /* Empty State */
        <div className="bg-[#111827] border border-white/[0.08] border-dashed rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="p-4 rounded-2xl bg-[#0D111A] border border-white/[0.08] mb-4">
            <History className="w-8 h-8 text-[#94A3B8]" />
          </div>
          <h3 className="text-lg font-bold text-[#F8FAFC] mb-1">
            No analysis runs recorded
          </h3>
          <p className="text-sm text-[#94A3B8] max-w-sm mb-6">
            Every channel you inspect will be timestamped with versioned pattern snapshots.
          </p>
          <button
            onClick={onAnalyzeNew}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#151C2A] hover:bg-[#1E293B] border border-white/10 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Start an Analysis</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8]" />
          </button>
        </div>
      ) : (
        /* Saved List */
        <div className="space-y-4">
          <h2 className="text-base font-bold text-[#F8FAFC]">
            Analyzed Channels ({savedAnalyses.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedAnalyses.map((item) => {
              const docId = toValidDocId(item.channel.id || item.channel.handle, 'ch');
              const isCloudItem = Boolean(user && cloudChannelIds.has(docId));
              return (
                <div
                  key={item.channel.id}
                  onClick={() => onSelectAnalysis?.(item)}
                  className="bg-[#111827] border border-white/[0.08] hover:border-white/20 rounded-2xl p-5 cursor-pointer transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <YouTubePlayIcon size="sm" />
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#6366F1] transition-colors truncate">
                            {item.channel.name}
                          </h4>
                          <span className="text-xs font-mono text-[#64748B] truncate block">
                            {item.channel.handle}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20">
                          {item.niche.confidence}%
                        </span>
                        {isCloudItem && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCloudAnalysis(e, item.channel.id || item.channel.handle)}
                            disabled={deletingId === (item.channel.id || item.channel.handle)}
                            className="p-1 rounded-md text-[#64748B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Remove from cloud sync"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-3 bg-[#0D111A] rounded-xl border border-white/[0.04] space-y-1 my-3 text-xs">
                      <div className="text-[10px] font-mono text-[#64748B] uppercase">PRIMARY NICHE</div>
                      <div className="font-semibold text-[#F8FAFC] truncate">{item.niche.primaryNiche}</div>
                      <div className="text-[11px] text-[#94A3B8] truncate">{item.niche.subNiche}</div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                    <span>{item.channel.videoCount} videos analyzed</span>
                    <span className="text-[#6366F1] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      Open Workspace <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

