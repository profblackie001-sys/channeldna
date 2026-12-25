import React, { useState, useEffect } from 'react';
import {
  ChannelAnalysisResult,
  ChannelBlueprint,
  SavedInsight,
  VideoItem,
} from '../types';
import { formatConfidencePercent, normalizeConfidence } from '../formatProfile';
import {
  Sparkles,
  FileText,
  Copy,
  Download,
  Check,
  RefreshCw,
  Edit3,
  Save,
  MessageSquare,
  ShieldAlert,
  Database,
  Layers,
  Zap,
  Sliders,
  Eye,
  Film,
  Target,
  ArrowRight,
  TrendingUp,
  HelpCircle,
  Clock,
  Compass,
  Layout,
  Scissors,
  BarChart3,
  Bookmark,
  Share2,
  ChevronRight,
  RotateCcw,
  Loader2,
  Wand2,
} from 'lucide-react';
import { TopicMapViewer } from './TopicMapViewer';
import { TitleFormulaBuilder } from './TitleFormulaBuilder';
import { ThumbnailTemplateComparison } from './ThumbnailTemplateComparison';
import { EvidenceDrawer } from './EvidenceDrawer';
import { BlueprintChatDrawer } from './BlueprintChatDrawer';
import { useCloudSync } from '../context/CloudSyncContext';
import { toValidDocId } from '../firebase';
import { authFetch } from '../utils/authFetch';
import { isCurrentBlueprint } from '../analysisVersion';

interface BlueprintDashboardProps {
  analysis: ChannelAnalysisResult;
  savedInsights?: SavedInsight[];
  onSelectTab?: (tab: any) => void;
  onOpenMasterPrompt?: () => void;
}

export const BlueprintDashboard: React.FC<BlueprintDashboardProps> = ({
  analysis,
  savedInsights = [],
  onSelectTab,
  onOpenMasterPrompt,
}) => {
  const [blueprint, setBlueprint] = useState<ChannelBlueprint | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationStep, setGenerationStep] = useState<string>('Collecting Channel DNA...');
  const [generationPercent, setGenerationPercent] = useState<number>(0);
  const [activeSectionId, setActiveSectionId] = useState<string>('overview');

  // UI Modals & Drawers
  const [isEvidenceOpen, setIsEvidenceOpen] = useState<boolean>(false);
  const [selectedEvidenceFinding, setSelectedEvidenceFinding] = useState<string | undefined>(undefined);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // In-place section editing state
  const [editingSectionKey, setEditingSectionKey] = useState<string | null>(null);
  const [customSectionDraft, setCustomSectionDraft] = useState<string>('');
  const [isRegeneratingSection, setIsRegeneratingSection] = useState<boolean>(false);
  const [sectionRegenPrompt, setSectionRegenPrompt] = useState<string>('');

  const channelId = analysis.channel.id || analysis.channel.handle.replace('@', '');
  const { user, cloudBlueprints, syncBlueprintToCloud } = useCloudSync();
  const validBpId = toValidDocId(channelId);

  // Load existing blueprint from Cloud Sync first, then server endpoint
  useEffect(() => {
    let isMounted = true;
    const syncedBp = cloudBlueprints[validBpId];
    if (syncedBp && isCurrentBlueprint(syncedBp)) {
      // Never let a cloud snapshot overwrite a newer locally generated blueprint.
      setBlueprint((prev) => {
        if (prev && isCurrentBlueprint(prev)) {
          const prevTs = Date.parse(prev.updatedAt || prev.createdAt || '') || 0;
          const syncedTs = Date.parse(syncedBp.updatedAt || syncedBp.createdAt || '') || 0;
          if (prevTs >= syncedTs) return prev;
        }
        return syncedBp;
      });
      return;
    }
    // Stale (pre-fix) cloud blueprint: ignore it; user regenerates from analysis.

    const fetchBlueprint = async () => {
      try {
        const res = await authFetch(`/api/blueprint/${channelId}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && isCurrentBlueprint(data)) setBlueprint(data);
        }
      } catch (e) {
        console.warn('No cached blueprint found, awaiting manual or auto generation.');
      }
    };
    fetchBlueprint();
    return () => {
      isMounted = false;
    };
  }, [channelId, validBpId, cloudBlueprints]);

  // Master Generator Handler with SSE streaming
  const handleGenerateBlueprint = async () => {
    setIsGenerating(true);
    setGenerationPercent(5);
    setGenerationStep('Collecting Channel DNA & Evidence vectors...');

    try {
      const res = await authFetch('/api/blueprint/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis,
          analysisId: channelId,
          stream: true,
        }),
      });

      if (!res.body) {
        throw new Error('No streaming response body received');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === 'progress') {
                setGenerationStep(data.step);
                setGenerationPercent(data.percent);
              } else if (data.type === 'complete') {
                setBlueprint(data.blueprint);
                if (user && data.blueprint) {
                  void syncBlueprintToCloud(
                    {
                      id: analysis.channel.id || analysis.channel.handle,
                      handle: analysis.channel.handle,
                      name: analysis.channel.name,
                    },
                    data.blueprint
                  );
                }
                setIsGenerating(false);
              } else if (data.type === 'error') {
                throw new Error(data.error);
              }
            } catch (pErr) {
              console.warn('SSE chunk parsing note:', pErr);
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Blueprint generation error:', err);
      // Fallback to fast synchronous endpoint if SSE fails
      try {
        const fallbackRes = await authFetch('/api/blueprint/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ analysis, analysisId: channelId, stream: false }),
        });
        if (fallbackRes.ok) {
          const fbData = await fallbackRes.json();
          setBlueprint(fbData.blueprint);
          if (user && fbData.blueprint) {
            void syncBlueprintToCloud(
              {
                id: analysis.channel.id || analysis.channel.handle,
                handle: analysis.channel.handle,
                name: analysis.channel.name,
              },
              fbData.blueprint
            );
          }
        }
      } catch (fbErr) {
        console.error('Fallback generation also failed:', fbErr);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Copy Blueprint to Clipboard
  const handleCopyBlueprint = async () => {
    if (!blueprint) return;
    try {
      const res = await authFetch(`/api/blueprint/${blueprint.id}/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blueprint }),
      });
      const data = await res.json();
      await navigator.clipboard.writeText(data.text || '');
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2500);
    } catch (e) {
      console.error('Failed to copy blueprint:', e);
    }
  };

  // Download Export via authenticated Blob download
  const handleExport = async (format: 'markdown' | 'txt' | 'json' | 'pdf') => {
    if (!blueprint) return;
    if (format === 'pdf') {
      window.print();
      return;
    }
    try {
      const res = await authFetch(`/api/blueprint/${blueprint.id}/export?format=${format}`);
      if (!res.ok) {
        throw new Error(`Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      const ext = format === 'markdown' ? 'md' : format;
      const safeSlug = (blueprint.channelHandle || blueprint.channelName || 'channel')
        .replace(/[^a-z0-9_-]/gi, '-')
        .toLowerCase();
      a.download = `${safeSlug}-blueprint.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error('Failed to export blueprint:', err);
    }
  };

  // In-place section edit save
  const handleSaveSectionEdit = async (sectionKey: string) => {
    if (!blueprint) return;
    const updated = {
      ...blueprint,
      customSections: {
        ...(blueprint.customSections || {}),
        [sectionKey]: customSectionDraft,
      },
    };
    setBlueprint(updated);
    setEditingSectionKey(null);

    try {
      await authFetch(`/api/blueprint/${blueprint.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (user) {
        await syncBlueprintToCloud(
          {
            id: analysis.channel.id || analysis.channel.handle,
            handle: analysis.channel.handle,
            name: analysis.channel.name,
          },
          updated
        );
      }
      setSaveStatus(user ? 'Saved & synced to cloud.' : 'Section updated and saved.');
      setTimeout(() => setSaveStatus(null), 2500);
    } catch (e) {
      console.error('Failed to save updated section:', e);
    }
  };

  // Regenerate specific blueprint section with custom prompt
  const handleRegenerateSection = async (sectionKey: string, customPrompt?: string) => {
    if (!blueprint) return;
    setIsRegeneratingSection(true);

    try {
      const res = await authFetch(`/api/blueprint/${blueprint.id}/regenerate-section`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionKey,
          customPrompt: customPrompt || sectionRegenPrompt,
          analysis,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.blueprint) {
          setBlueprint(data.blueprint);
          if (user) {
            await syncBlueprintToCloud(
              {
                id: analysis.channel.id || analysis.channel.handle,
                handle: analysis.channel.handle,
                name: analysis.channel.name,
              },
              data.blueprint
            );
          }
          setSaveStatus(`Regenerated ${sectionKey} section.`);
          setTimeout(() => setSaveStatus(null), 2500);
        }
      }
    } catch (e) {
      console.error('Failed to regenerate section:', e);
    } finally {
      setIsRegeneratingSection(false);
      setSectionRegenPrompt('');
    }
  };

  const openEvidenceFor = (finding?: string) => {
    setSelectedEvidenceFinding(finding);
    setIsEvidenceOpen(true);
  };

  const sectionsNav = [
    { id: 'overview', label: '1. Overview & Scorecard', icon: Target },
    { id: 'niche', label: '2. Niche & Audience', icon: Compass },
    { id: 'pillars', label: '3. Content Pillars', icon: Layers },
    { id: 'topicmap', label: '4. Topic Taxonomy Map', icon: Layout },
    { id: 'formats', label: '5. Video Formats', icon: Film },
    { id: 'titles', label: '6. Title System', icon: FileText },
    { id: 'titlebuilder', label: '7. Title Formula Builder', icon: Sliders },
    { id: 'thumbnails', label: '8. Thumbnail System', icon: Eye },
    { id: 'editing', label: '9. Editing DNA & Recipe', icon: Scissors },
    { id: 'structure', label: '10. Video Structure & Hooks', icon: Clock },
    { id: 'pacing', label: '11. Visual Pacing Map', icon: Zap },
    { id: 'production', label: '12. Production Patterns', icon: Film },
    { id: 'performance', label: '13. Performance Correlations', icon: TrendingUp },
    { id: 'formula', label: '14. Master Channel Formula', icon: Sparkles },
    { id: 'framework', label: '15. 8-Step Production Framework', icon: Check },
    { id: 'adaptation', label: '16. Original Adaptation Guide', icon: Bookmark },
    { id: 'evidence', label: '17. Evidence Citations', icon: Database },
    { id: 'unknowns', label: '18. Unknown & Non-Observable', icon: ShieldAlert },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#080B12] text-[#F8FAFC]">
      {/* Top Action Header Bar */}
      <div className="md:sticky md:top-16 z-20 bg-[#0B0F19]/95 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-8 py-3.5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-[#6366F1]">
            <Sparkles className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">
                Channel Reverse-Engineering Blueprint
              </h2>
            </div>
            <p className="text-xs text-[#94A3B8]">
              {analysis.channel.name} ({analysis.channel.handle}) • {analysis.videos.length} videos analyzed
            </p>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenMasterPrompt && (
            <button
              type="button"
              onClick={onOpenMasterPrompt}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>AI Master Prompt</span>
            </button>
          )}
          {blueprint ? (
            <>
              {/* Copy Blueprint */}
              <button
                onClick={handleCopyBlueprint}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copyFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-bold">Blueprint copied.</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Blueprint</span>
                  </>
                )}
              </button>

              {/* Export Dropdown / Menu */}
              <div className="relative group">
                <button className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer">
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-[#0F172A] border border-white/[0.1] shadow-2xl p-1.5 hidden group-hover:block z-40 space-y-1">
                  <button
                    onClick={() => handleExport('markdown')}
                    className="w-full text-left px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                  >
                    Markdown (.md)
                  </button>
                  <button
                    onClick={() => handleExport('txt')}
                    className="w-full text-left px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                  >
                    Plain Text (.txt)
                  </button>
                  <button
                    onClick={() => handleExport('json')}
                    className="w-full text-left px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                  >
                    Structured JSON (.json)
                  </button>
                  <button
                    onClick={() => handleExport('pdf')}
                    className="w-full text-left px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                  >
                    Print / PDF Preview
                  </button>
                </div>
              </div>

              {/* Ask Blueprint Chat */}
              <button
                onClick={() => setIsChatOpen(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1]/20 hover:bg-[#6366F1]/30 text-[#6366F1] border border-[#6366F1]/40 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Blueprint Chat</span>
              </button>

              {/* Regenerate Master Blueprint */}
              <button
                onClick={handleGenerateBlueprint}
                disabled={isGenerating}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#6366F1] hover:bg-[#4F46E5] flex items-center gap-2 transition-all cursor-pointer shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Regenerate Blueprint</span>
              </button>
            </>
          ) : (
            <button
              onClick={handleGenerateBlueprint}
              disabled={isGenerating}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#6366F1] to-[#4F46E5] hover:opacity-90 flex items-center gap-2 transition-all cursor-pointer shadow-[0_0_24px_rgba(99,102,241,0.4)] disabled:opacity-50"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              <span>Generate Channel Blueprint</span>
            </button>
          )}
        </div>
      </div>

      {/* Save Notification Toast */}
      {saveStatus && (
        <div className="mx-6 sm:mx-8 mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{saveStatus}</span>
          </div>
        </div>
      )}

      {/* Streaming Progress Bar during Generation */}
      {isGenerating && (
        <div className="mx-4 sm:mx-8 mt-6 p-6 rounded-2xl bg-[#0B0F19] border border-[#6366F1]/30 shadow-2xl space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-mono text-[#CBD5E1]">
              <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
              <span>{generationStep}</span>
            </div>
            <span className="font-mono text-[#6366F1] font-bold">
              {generationPercent}%
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#6366F1] to-[#4F46E5] transition-all duration-300 rounded-full"
              style={{ width: `${generationPercent}%` }}
            />
          </div>

          <p className="text-[11px] text-[#94A3B8] text-center font-mono">
            Grounding Title Syntax, Thumbnail Systems, Editing DNA, and Production Framework...
          </p>
        </div>
      )}

      {/* Main Workspace Layout: Navigation Sidebar + Master Content */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Table of Contents Navigation Sidebar */}
        <div className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0B0F19]/60 p-3 sm:p-4 lg:p-6 space-y-2 shrink-0 lg:sticky lg:top-[136px] lg:h-[calc(100vh-136px)] lg:overflow-y-auto">
          <div className="text-[11px] font-mono uppercase text-[#94A3B8] pb-1.5 lg:pb-2 border-b border-white/[0.06] flex items-center justify-between">
            <span>Blueprint Table of Contents</span>
            <span className="lg:hidden text-[10px] text-[#64748B]">Swipe →</span>
          </div>
          <div className="flex lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0 scrollbar-none">
            {sectionsNav.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  onClick={() => {
                    setActiveSectionId(sec.id);
                    document.getElementById(`bp_sec_${sec.id}`)?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`shrink-0 lg:shrink lg:w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#6366F1]/15 text-white font-semibold border border-[#6366F1]/30 shadow-sm'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03] bg-white/[0.02] lg:bg-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 lg:gap-2.5 lg:truncate">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#6366F1]' : 'text-[#64748B]'}`} />
                    <span className="whitespace-nowrap lg:truncate">{sec.label}</span>
                  </div>
                  {isActive && <ChevronRight className="hidden lg:block w-3.5 h-3.5 text-[#6366F1] shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/[0.06] space-y-2">
            <button
              onClick={() => setIsEvidenceOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[#CBD5E1] bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-[#6366F1]" />
                <span>Evidence Engine</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
            </button>
          </div>
        </div>

        {/* Center Content Stream (21+ Sections) */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-10 max-w-5xl">
          {blueprint ? (
            <>
              {/* SECTION 1: OVERVIEW & SCORECARD */}
              <section id="bp_sec_overview" className="space-y-6">
                <div className="p-6 rounded-2xl bg-gradient-to-b from-[#111827] to-[#0B0F19] border border-white/[0.08] space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
                    <div>
                      <span className="text-[10px] font-mono text-[#6366F1] font-bold uppercase tracking-wider">
                        Master Reverse-Engineering Overview
                      </span>
                      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
                        {blueprint.overview.name}
                      </h1>
                      <p className="text-xs text-[#94A3B8] mt-1">
                        {blueprint.overview.url} • Analyzed on {blueprint.overview.analysisDate}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-auto">
                      <div className="px-4 py-2 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/30 text-center">
                        <div className="text-[10px] font-mono text-[#94A3B8]">Analyzed Videos</div>
                        <div className="text-base font-mono font-bold text-white">
                          {blueprint.overview.videosAnalyzed}
                        </div>
                      </div>
                      <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
                        <div className="text-[10px] font-mono text-emerald-400">Sample Confidence</div>
                        <div className="text-base font-mono font-bold text-emerald-300">
                          {formatConfidencePercent(blueprint.confidence.overall)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Channel DNA Consistency Scorecard */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-[#CBD5E1] font-bold">
                        Channel DNA Structural Consistency Scorecard
                      </h3>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        Observed across public sample (Not YouTube algorithm performance)
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        { label: 'Niche Clarity', score: normalizeConfidence(blueprint.confidence.nicheClarity) },
                        { label: 'Content Consistency', score: normalizeConfidence(blueprint.confidence.contentConsistency) },
                        { label: 'Thumbnail System', score: normalizeConfidence(blueprint.confidence.thumbnailConsistency) },
                        { label: 'Editing Cadence', score: normalizeConfidence(blueprint.confidence.editingConsistency) },
                        { label: 'Format Rigor', score: normalizeConfidence(blueprint.confidence.formatConsistency) },
                      ].map((item, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1.5"
                        >
                          <div className="text-[10px] font-mono text-[#94A3B8] truncate">
                            {item.label}
                          </div>
                          <div className="text-sm font-mono font-bold text-white">
                            {item.score}%
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full bg-[#6366F1] rounded-full"
                              style={{ width: `${item.score}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* SECTION 2: NICHE & AUDIENCE BLUEPRINT */}
              <section id="bp_sec_niche" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Compass className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      2. Niche, Audience & Positioning Blueprint
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRegenerateSection('niche', 'Make niche positioning deeper')}
                      className="px-2.5 py-1 text-[11px] font-semibold text-[#94A3B8] hover:text-white bg-white/[0.04] rounded-lg border border-white/[0.06] transition-colors cursor-pointer"
                    >
                      Regenerate
                    </button>
                    <button
                      onClick={() => openEvidenceFor('Niche')}
                      className="px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] bg-[#6366F1]/10 rounded-lg border border-[#6366F1]/20 transition-colors cursor-pointer"
                    >
                      Evidence ({formatConfidencePercent(blueprint.niche.confidence)})
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Primary Niche</span>
                    <h4 className="text-sm font-bold text-white">{blueprint.niche.primaryNiche}</h4>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase block pt-2">Sub-Niche</span>
                    <p className="text-xs text-[#CBD5E1] font-semibold">{blueprint.niche.subNiche}</p>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase block pt-2">Micro-Niche</span>
                    <p className="text-xs text-amber-300 font-mono">{blueprint.niche.microNiche}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Target Audience Profile</span>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">
                      {blueprint.niche.targetAudience}
                    </p>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase block pt-2">Adjacent Niches</span>
                    <div className="flex flex-wrap gap-1.5">
                      {blueprint.niche.adjacentNiches.map((adj, i) => (
                        <span key={i} className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.04] text-[#94A3B8]">
                          {adj}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Core Audience Problems Solved</span>
                    <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                      {blueprint.niche.audienceProblems.map((prob, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-400 font-bold">•</span>
                          <span>{prob}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] space-y-2">
                  <span className="text-[10px] font-mono text-[#6366F1] uppercase font-bold">
                    Observable Channel Positioning
                  </span>
                  <p className="text-xs text-[#F8FAFC] leading-relaxed">
                    {blueprint.niche.channelPositioning}
                  </p>
                </div>
              </section>

              {/* SECTION 3: CONTENT PILLAR SYSTEM */}
              <section id="bp_sec_pillars" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Layers className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      3. Content Pillar System
                    </h2>
                  </div>
                  <button
                    onClick={() => openEvidenceFor('Content Pillar')}
                    className="px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] bg-[#6366F1]/10 rounded-lg border border-[#6366F1]/20 transition-colors cursor-pointer"
                  >
                    View Citations
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {blueprint.contentPillars.map((cp) => (
                    <div
                      key={cp.id}
                      className="p-5 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white">{cp.name}</h4>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-[#6366F1]/15 text-[#6366F1] border border-[#6366F1]/30">
                            {cp.frequency || `${cp.percentage}%`}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8] leading-relaxed">{cp.description}</p>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-white/[0.06] text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B] font-mono text-[10px]">Typical Format:</span>
                          <span className="text-[#CBD5E1] font-medium">{cp.typicalFormat}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B] font-mono text-[10px]">Observed Title Pattern:</span>
                          <span className="text-amber-300 font-mono text-[11px] truncate max-w-[220px]">
                            {cp.typicalTitlePattern}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#64748B] font-mono text-[10px]">Observed Thumbnail:</span>
                          <span className="text-[#CBD5E1] font-medium">{cp.typicalThumbnailPattern}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 4: INTERACTIVE TOPIC TAXONOMY MAP */}
              <section id="bp_sec_topicmap" className="space-y-4">
                <TopicMapViewer
                  topicMap={blueprint.topicMap}
                  videos={analysis.videos}
                />
              </section>

              {/* SECTION 5: VIDEO FORMAT SYSTEM */}
              <section id="bp_sec_formats" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Film className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      5. Video Format Architecture
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {blueprint.videoFormats.map((vf) => (
                    <div
                      key={vf.id}
                      className="p-5 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white">{vf.formatName}</h4>
                          <span className="text-xs font-mono text-[#94A3B8]">
                            ~{vf.typicalDuration}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">{vf.purpose}</p>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-white/[0.06] text-xs">
                        <div>
                          <span className="text-[#64748B] font-mono text-[10px] uppercase block">Typical Structure:</span>
                          <span className="text-[#CBD5E1] text-[11px]">{vf.typicalStructure}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] font-mono text-[10px] uppercase block">Hook Strategy:</span>
                          <span className="text-[#CBD5E1] text-[11px]">{vf.typicalHook}</span>
                        </div>
                        <div>
                          <span className="text-[#64748B] font-mono text-[10px] uppercase block">CTA Approach:</span>
                          <span className="text-[#CBD5E1] text-[11px]">{vf.typicalCTA}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 6: TITLE SYSTEM & FORMULAS */}
              <section id="bp_sec_titles" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      6. Title Engineering System & Observed Formulas
                    </h2>
                  </div>
                  <button
                    onClick={() => openEvidenceFor('Title')}
                    className="px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] bg-[#6366F1]/10 rounded-lg border border-[#6366F1]/20 transition-colors cursor-pointer"
                  >
                    Evidence ({formatConfidencePercent(blueprint.titleSystem.confidence)})
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Average Title Length</span>
                    <div className="text-sm font-bold text-white font-mono">{blueprint.titleSystem.avgLength} Characters</div>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Numbers in Titles</span>
                    <div className="text-sm font-bold text-emerald-400 font-mono">{blueprint.titleSystem.numberPercent}% of sample</div>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Question Titles</span>
                    <div className="text-sm font-bold text-[#94A3B8] font-mono">{blueprint.titleSystem.questionPercent}% of sample</div>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Capitalization Style</span>
                    <div className="text-sm font-bold text-white">{blueprint.titleSystem.capitalizationStyle}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {blueprint.titleSystem.formulas.map((form) => (
                    <div
                      key={form.id}
                      className="p-5 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold text-white bg-white/[0.06]">
                          {form.name}
                        </span>
                        <span className="text-xs font-mono text-[#6366F1] font-bold">
                          Used in {form.observedCount} / {blueprint.overview.videosAnalyzed} videos
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#080B12] border border-white/[0.08] font-mono text-xs text-amber-300">
                        {form.formula}
                      </div>

                      <p className="text-xs text-[#94A3B8]">
                        <strong>Psychological Trigger:</strong> {form.curiosityPattern}
                      </p>

                      <div className="space-y-1 text-xs pt-1">
                        <span className="text-[10px] font-mono uppercase text-[#64748B]">
                          Observed Sample Titles:
                        </span>
                        {form.examples.map((ex, i) => (
                          <div key={i} className="text-[#CBD5E1] bg-white/[0.02] p-2 rounded-lg text-[11px]">
                            "{ex}"
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 7: INTERACTIVE TITLE FORMULA BUILDER */}
              <section id="bp_sec_titlebuilder" className="space-y-4">
                <TitleFormulaBuilder
                  formulas={blueprint.titleSystem.formulas}
                  pillars={blueprint.contentPillars}
                  formats={blueprint.videoFormats}
                  channelName={blueprint.channelName}
                />
              </section>

              {/* SECTION 8: THUMBNAIL SYSTEM & COMPARISON */}
              <section id="bp_sec_thumbnails" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Eye className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      8. Thumbnail Visual Systems & Template Cards
                    </h2>
                  </div>
                  <button
                    onClick={() => openEvidenceFor('Thumbnail')}
                    className="px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] bg-[#6366F1]/10 rounded-lg border border-[#6366F1]/20 transition-colors cursor-pointer"
                  >
                    Evidence ({formatConfidencePercent(blueprint.thumbnailSystem.confidence)})
                  </button>
                </div>

                <ThumbnailTemplateComparison
                  templates={blueprint.thumbnailSystem.templates}
                  videos={analysis.videos}
                  onOpenEvidence={openEvidenceFor}
                />
              </section>

              {/* SECTION 9: EDITING DNA & RECIPE */}
              <section id="bp_sec_editing" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Scissors className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      9. Editing DNA System & Master Timeline Recipe
                    </h2>
                  </div>
                  <button
                    onClick={() => openEvidenceFor('Editing')}
                    className="px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] bg-[#6366F1]/10 rounded-lg border border-[#6366F1]/20 transition-colors cursor-pointer"
                  >
                    Evidence ({formatConfidencePercent(blueprint.editingSystem.confidence)})
                  </button>
                </div>

                {/* Metrics row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-1">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Cut Cadence</span>
                    <div className="text-sm font-bold text-white font-mono">{blueprint.editingSystem.cutFrequency}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-1">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Avg Shot Duration</span>
                    <div className="text-sm font-bold text-white font-mono">{blueprint.editingSystem.approxShotDuration}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-1">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Screen Rec vs B-Roll</span>
                    <div className="text-sm font-bold text-emerald-400 font-mono">
                      {blueprint.editingSystem.screenRecordingPercent}% / {blueprint.editingSystem.bRollPercent}%
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-1">
                    <span className="text-[10px] font-mono text-[#64748B] uppercase">Zooms & Punches</span>
                    <div className="text-xs text-[#CBD5E1] truncate">{blueprint.editingSystem.zooms}</div>
                  </div>
                </div>

                {/* 5-Step Editing Recipe */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>5-Phase Observable Editing Recipe</span>
                    </h3>
                    <span className="text-[10px] font-mono text-[#94A3B8]">
                      Abstract observable workflow (Not creator private software)
                    </span>
                  </div>

                  <div className="space-y-3">
                    {blueprint.editingSystem.recipeSteps.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="font-bold text-[#F8FAFC] flex items-center gap-2">
                            <span className="w-5 h-5 rounded bg-[#6366F1]/20 text-[#6366F1] font-mono text-[10px] flex items-center justify-center font-bold">
                              {idx + 1}
                            </span>
                            <span>{step.phase}</span>
                            <span className="text-[10px] font-mono text-amber-400">({step.timing})</span>
                          </div>
                          <p className="text-[#94A3B8]">{step.technique}</p>
                        </div>
                        <div className="text-[11px] font-mono text-[#6366F1] bg-[#6366F1]/10 px-3 py-1.5 rounded-lg shrink-0">
                          {step.visualEmphasis}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* SECTION 10: VIDEO STRUCTURE & HOOKS */}
              <section id="bp_sec_structure" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      10. Video Structure Arcs & Hook Mechanics
                    </h2>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] text-xs font-mono text-amber-300">
                  <strong>Master Arc:</strong> {blueprint.videoStructure.masterArc}
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-mono uppercase text-[#94A3B8]">Observed Hook Patterns (First 0:00 - 0:30):</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {blueprint.hookPatterns.map((h) => (
                      <div key={h.id} className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="text-xs font-bold text-white">{h.name}</h5>
                          <span className="text-[10px] font-mono text-[#6366F1] font-bold">{h.frequency}</span>
                        </div>
                        <p className="text-xs text-[#94A3B8] leading-relaxed">{h.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* SECTION 11: PACING MAP */}
              <section id="bp_sec_pacing" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Zap className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      11. Visual Pacing Velocity Map
                    </h2>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-4">
                  <div className="text-xs text-[#94A3B8]">
                    Cadence changes across typical video timeline:
                  </div>

                  <div className="space-y-2.5">
                    {blueprint.pacing.pacingMap.map((pt, i) => (
                      <div
                        key={i}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] gap-2 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] text-amber-300 font-bold w-24 shrink-0">
                            {pt.timeCode}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              pt.speed === 'FAST'
                                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                : pt.speed === 'MODERATE'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            }`}
                          >
                            {pt.speed}
                          </span>
                          <span className="text-[#CBD5E1]">{pt.description}</span>
                        </div>

                        <div className="w-24 h-2 bg-white/[0.06] rounded-full overflow-hidden self-end sm:self-center">
                          <div
                            className={`h-full rounded-full ${
                              pt.speed === 'FAST' ? 'bg-red-400' : pt.speed === 'MODERATE' ? 'bg-amber-400' : 'bg-blue-400'
                            }`}
                            style={{ width: `${(pt.relativeVelocity || 5) * 10}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* SECTION 12: PRODUCTION PATTERNS */}
              <section id="bp_sec_production" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Film className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      12. Recurring Production Patterns
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {blueprint.productionPatterns.map((prod) => (
                    <div key={prod.id} className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-white">{prod.name}</h4>
                        <span className="text-[10px] font-mono text-[#6366F1] font-bold">{prod.frequency}</span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">{prod.description}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 13: PERFORMANCE PATTERNS */}
              <section id="bp_sec_performance" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <TrendingUp className="w-5 h-5 text-emerald-400" />
                    <h2 className="text-base font-bold text-white">
                      13. Observable Performance Correlations
                    </h2>
                  </div>
                  <span className="text-[10px] font-mono text-[#94A3B8]">
                    Within analyzed sample (No causation claim)
                  </span>
                </div>

                <div className="space-y-3">
                  {blueprint.performanceObservations.map((po, idx) => (
                    <div key={idx} className="p-5 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-white">{po.category}</h4>
                        <span className="text-[10px] font-mono text-emerald-400 font-bold">
                          Confidence: {formatConfidencePercent(po.confidence)}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">
                        {po.observation}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                          <span className="text-[10px] font-mono text-emerald-400 uppercase font-bold">
                            Higher-View Pattern in Sample:
                          </span>
                          <p className="text-[#CBD5E1]">{po.higherViewPattern}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 space-y-1">
                          <span className="text-[10px] font-mono text-red-400 uppercase font-bold">
                            Lower-View Pattern in Sample:
                          </span>
                          <p className="text-[#CBD5E1]">{po.lowerViewPattern}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 14: MASTER CHANNEL CONTENT FORMULA */}
              <section id="bp_sec_formula" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                    <h2 className="text-base font-bold text-white">
                      14. Master Channel Content Formula
                    </h2>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-gradient-to-r from-[#6366F1]/10 via-[#111827] to-[#0B0F19] border border-[#6366F1]/30 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 justify-center">
                    {blueprint.channelFormula.masterSequence.map((step, i) => (
                      <React.Fragment key={i}>
                        <div className="px-3.5 py-2 rounded-xl bg-[#080B12] border border-[#6366F1]/40 text-xs font-mono font-bold text-white shadow-md">
                          {step}
                        </div>
                        {i < blueprint.channelFormula.masterSequence.length - 1 && (
                          <ArrowRight className="w-4 h-4 text-[#6366F1] shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>

                  <p className="text-xs text-[#CBD5E1] text-center max-w-2xl mx-auto leading-relaxed pt-2">
                    {blueprint.channelFormula.explanation}
                  </p>
                </div>
              </section>

              {/* SECTION 15: 8-STEP CONTENT PRODUCTION FRAMEWORK */}
              <section id="bp_sec_framework" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Check className="w-5 h-5 text-emerald-400" />
                    <h2 className="text-base font-bold text-white">
                      15. Repeatable 8-Step Content Production Framework
                    </h2>
                  </div>
                </div>

                <div className="space-y-3">
                  {blueprint.productionFramework.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="p-4 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-[#6366F1] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {step.stepNumber}
                        </span>
                        <h4 className="text-sm font-bold text-white">{step.title}</h4>
                      </div>

                      <p className="text-[#CBD5E1] pl-9 leading-relaxed">{step.action}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-9 pt-2">
                        <div className="text-[11px] text-[#94A3B8]">
                          <strong className="text-[#6366F1]">Observed Insight:</strong> {step.channelInsightApplied}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          <strong className="text-amber-300">Original Adaptation Tip:</strong> {step.originalAdaptationTip}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* SECTION 16: ORIGINAL CONTENT ADAPTATION GUIDE */}
              <section id="bp_sec_adaptation" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Bookmark className="w-5 h-5 text-amber-300" />
                    <h2 className="text-base font-bold text-white">
                      16. Original Content Adaptation Guide (How to Apply Without Copying)
                    </h2>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-[#0B0F19] border border-white/[0.08] space-y-6">
                  {/* Principles */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-mono uppercase text-emerald-400 font-bold">
                      Guiding Principles:
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                      {blueprint.originalAdaptationGuide.principles.map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Do Nots */}
                  <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                    <h4 className="text-xs font-mono uppercase text-red-400 font-bold">
                      Strict Prohibitions (Zero Impersonation / Zero Plagiarism):
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                      {blueprint.originalAdaptationGuide.doNots.map((d, i) => (
                        <li key={i} className="flex items-start gap-2 text-red-200">
                          <span className="text-red-400 font-bold shrink-0">•</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Walkthrough */}
                  <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                    <h4 className="text-xs font-mono uppercase text-[#6366F1] font-bold">
                      5-Step Original Adaptation Walkthrough:
                    </h4>
                    <ol className="space-y-2 text-xs text-[#CBD5E1]">
                      {blueprint.originalAdaptationGuide.adaptationWalkthrough.map((w, i) => (
                        <li key={i} className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                          {w}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </section>

              {/* SECTION 17: EVIDENCE ENGINE CITATIONS */}
              <section id="bp_sec_evidence" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <Database className="w-5 h-5 text-[#6366F1]" />
                    <h2 className="text-base font-bold text-white">
                      17. Grounded Evidence Citations
                    </h2>
                  </div>
                  <button
                    onClick={() => setIsEvidenceOpen(true)}
                    className="px-3 py-1.5 bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Open Evidence Drawer ({blueprint.evidence.length})
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] space-y-2 text-xs text-[#94A3B8]">
                  Every conclusion in this blueprint is tied back to verifiable timestamps, titles, and public video frames in the analyzed sample. Click any citation to inspect source videos.
                </div>
              </section>

              {/* SECTION 18: UNKNOWNS & NON-OBSERVABLE */}
              <section id="bp_sec_unknowns" className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-400" />
                    <h2 className="text-base font-bold text-white">
                      18. Unknown & Non-Observable Data (Anti-Hallucination Guard)
                    </h2>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-3">
                  <p className="text-xs text-amber-200 leading-relaxed font-medium">
                    The following metrics and internal decisions belong strictly to the creator's private domain and cannot be observed from public YouTube feeds:
                  </p>

                  <ul className="space-y-2 text-xs text-[#CBD5E1]">
                    {blueprint.unknowns.map((unk, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-amber-400 font-bold shrink-0">⚠️</span>
                        <span>{unk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </>
          ) : (
            /* Empty State: Prompt to generate blueprint */
            <div className="py-20 text-center space-y-6 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-[#6366F1]/10 border border-[#6366F1]/30 flex items-center justify-center text-[#6366F1] mx-auto">
                <Sparkles className="w-8 h-8 text-amber-300" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Channel Reverse-Engineering Blueprint
                </h3>
                <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">
                  Synthesize {analysis.channel.name}'s niche positioning, content pillars, title syntax, thumbnail rules, editing recipe, and production framework into a comprehensive 21-section blueprint.
                </p>
              </div>

              <button
                onClick={handleGenerateBlueprint}
                disabled={isGenerating}
                className="px-6 py-3 bg-gradient-to-r from-[#6366F1] to-[#4F46E5] hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-[0_0_24px_rgba(99,102,241,0.4)] disabled:opacity-50 inline-flex items-center gap-2"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-300" />
                )}
                <span>Generate Master Channel Blueprint</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Slide-over Evidence Drawer */}
      {blueprint && (
        <EvidenceDrawer
          isOpen={isEvidenceOpen}
          onClose={() => setIsEvidenceOpen(false)}
          evidenceItems={blueprint.evidence}
          selectedFinding={selectedEvidenceFinding}
          channelName={blueprint.channelName}
        />
      )}

      {/* Dedicated Blueprint AI Chat Drawer */}
      {blueprint && (
        <BlueprintChatDrawer
          blueprint={blueprint}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          onNavigateToSection={(secKey) => {
            setIsChatOpen(false);
            setActiveSectionId(secKey);
            document.getElementById(`bp_sec_${secKey}`)?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      )}
    </div>
  );
};
