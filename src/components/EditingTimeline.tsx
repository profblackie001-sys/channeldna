import React, { useState, useEffect } from 'react';
import {
  Play,
  Clock,
  Scissors,
  Info,
  Sparkles,
  Camera,
  Film,
  Eye,
  CheckCircle2,
  Code2,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  RefreshCw,
  Wrench,
  BookOpen,
  Link2,
  Cloud,
} from 'lucide-react';
import {
  VideoStructure,
  VideoTimelineSegment,
  EditingPatterns,
  ChannelAnalysisResult,
  VisualAnalysisResult,
  ProductionResearchResult,
} from '../types';
import { VisualEvidenceSection } from './VisualEvidenceSection';
import { useCloudSync } from '../context/CloudSyncContext';
import { toValidDocId } from '../firebase';
import { authFetch } from '../utils/authFetch';

interface EditingTimelineProps {
  videoStructures: VideoStructure[];
  editingPatterns: EditingPatterns;
  analysis?: ChannelAnalysisResult | null;
  channelHandle?: string;
  onVisualAnalysisUpdated?: (result: VisualAnalysisResult) => void;
}

const INSPECTION_BADGE_MAP: Record<string, { label: string; badgeClass: string }> = {
  'gemini-native-video': {
    label: 'Verified via Video Watch',
    badgeClass: 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/25',
  },
  'storyboard-frames-vision': {
    label: 'Verified via Frame Inspection',
    badgeClass: 'text-[#7DD3FC] bg-[#7DD3FC]/10 border-[#7DD3FC]/25',
  },
  'thumbnail-frames-vision': {
    label: 'Verified via Thumbnail Inspection',
    badgeClass: 'text-[#7DD3FC] bg-[#7DD3FC]/10 border-[#7DD3FC]/25',
  },
  'metadata-inferred': {
    label: 'Estimated from Transcript',
    badgeClass: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/25',
  },
};

const SLICE_BAR_COLORS = ['bg-[#5E6AD2]', 'bg-[#10B981]', 'bg-[#7DD3FC]', 'bg-[#F59E0B]', 'bg-[#EC4899]'];

export const EditingTimeline: React.FC<EditingTimelineProps> = ({
  videoStructures,
  editingPatterns,
  analysis,
  channelHandle,
  onVisualAnalysisUpdated,
}) => {
  const [activeStructureIndex, setActiveStructureIndex] = useState<number>(0);
  const [selectedSegment, setSelectedSegment] = useState<VideoTimelineSegment | null>(
    videoStructures[0]?.segments[0] || null
  );
  const [productionResearch, setProductionResearch] = useState<ProductionResearchResult | undefined>(
    analysis?.productionResearch
  );
  const [isResearching, setIsResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [copiedSkill, setCopiedSkill] = useState(false);
  const [savingSkillCloud, setSavingSkillCloud] = useState(false);

  const { user, cloudSkills, syncAnalysisToCloud, syncSkillToCloud, saveSharedChannelCache } = useCloudSync();

  const currentSkillId = analysis?.channel
    ? toValidDocId(analysis.channel.id || analysis.channel.handle, 'sk')
    : '';
  const isSkillSynced = Boolean(
    user &&
      productionResearch?.reusableSkillOrPromptTemplate &&
      cloudSkills.some((s) => s.id === currentSkillId)
  );

  useEffect(() => {
    setProductionResearch(analysis?.productionResearch);
    const existing = analysis?.productionResearch;
    const visualEvidence = `${editingPatterns.primaryVisualMedium || ''} ${(editingPatterns.visualMediumBreakdown || [])
      .map((s) => `${s.medium} ${s.evidence}`)
      .join(' ')}`;
    const isExplicitStickman = /\b(stick\s*man|stick\s*figure|stick\s*character|manim|remotion|programmatic\s+animation|svg\s+code)\b/i.test(
      visualEvidence
    );
    if (
      existing &&
      existing.status === 'style-fallback' &&
      !isExplicitStickman &&
      /\b(claude\s*code|remotion)\b/i.test(existing.creationMethodSummary || '')
    ) {
      void handleRunProductionResearch();
    }
  }, [analysis?.channel?.id]);

  const handleRunProductionResearch = async () => {
    if (!analysis?.channel?.name || isResearching) return;
    setIsResearching(true);
    setResearchError(null);
    try {
      const durations = (analysis.videos || [])
        .map((v) => v.durationSeconds || 0)
        .filter((s) => s > 0);
      const avgDuration =
        durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 300;
      const isShortsChannel = durations.length > 0 ? avgDuration <= 185 : undefined;
      const sampleVideoId = analysis.videos?.[0]?.id;

      const res = await authFetch('/api/channel/research-production', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: analysis.channel,
          editingPatterns,
          isShortsChannel,
          sampleVideoId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not complete tutorial research.');
      }
      setProductionResearch(data);
      if (analysis) {
        analysis.productionResearch = data;
        const enriched = { ...analysis, productionResearch: data };
        if (user) {
          void syncAnalysisToCloud(enriched);
        }
        void saveSharedChannelCache(enriched);
      }
    } catch (err: any) {
      setResearchError(err?.message || 'Failed to search breakdown tutorials.');
    } finally {
      setIsResearching(false);
    }
  };

  const handleSaveSkillToCloud = async () => {
    if (!user || !analysis || !productionResearch?.reusableSkillOrPromptTemplate) return;
    setSavingSkillCloud(true);
    try {
      await syncSkillToCloud({ ...analysis, productionResearch });
    } finally {
      setSavingSkillCloud(false);
    }
  };

  const handleCopySkill = () => {
    if (!productionResearch?.reusableSkillOrPromptTemplate) return;
    navigator.clipboard.writeText(productionResearch.reusableSkillOrPromptTemplate);
    setCopiedSkill(true);
    setTimeout(() => setCopiedSkill(false), 2200);
  };

  const currentStructure = videoStructures[activeStructureIndex] || videoStructures[0];
  const inspectionBadge =
    INSPECTION_BADGE_MAP[editingPatterns.inspectionMethod || 'metadata-inferred'] ||
    INSPECTION_BADGE_MAP['metadata-inferred'];
  const breakdownSlices = editingPatterns.visualMediumBreakdown || [];

  return (
    <div id="editing-timeline-root" className="space-y-8">
      {/* 1. VISUAL EVIDENCE V2 SECTION (Grounding Visual Style via Screenshots) */}
      <VisualEvidenceSection
        channelHandle={analysis?.channel?.handle || channelHandle || '@creator'}
        videoId={currentStructure?.videoId || analysis?.videos?.[activeStructureIndex]?.id || 'video_1'}
        videoTitle={analysis?.videos?.[activeStructureIndex]?.title || currentStructure?.titlePattern || 'Representative Video'}
        analysis={analysis}
        onVisualAnalysisUpdated={onVisualAnalysisUpdated}
      />

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold tracking-tight text-[#FAFAFA]">
              Video Architecture & Retention Timeline
            </h2>
            <span className="px-2 py-0.5 rounded text-xs font-mono bg-[#141416] text-[#A8A8B0] border border-white/[0.08]">
              Interactive Retention Arc
            </span>
          </div>
          <p className="text-xs text-[#A8A8B0] mt-0.5">
            Deconstructing chronological structure from 0:00 Hook to CTA and pacing shifts.
          </p>
        </div>
      </div>

      {/* Verified Visual Production Medium Card */}
      {(editingPatterns.primaryVisualMedium || breakdownSlices.length > 0) && (
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#9BA3E8]" />
                <span className="text-xs font-mono uppercase tracking-wider text-[#A8A8B0]">
                  Primary Production Medium
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#FAFAFA]">
                {editingPatterns.primaryVisualMedium || 'Hybrid Visual Storytelling'}
              </h3>
            </div>

            <div className={`inline-flex items-center gap-1.5 self-start sm:self-center px-3 py-1.5 rounded-lg border text-xs font-mono ${inspectionBadge.badgeClass}`}>
              {editingPatterns.inspectionMethod === 'gemini-native-video' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{inspectionBadge.label}</span>
            </div>
          </div>

          {editingPatterns.inspectionNotes && (
            <p className="text-xs text-[#D4D4D8] leading-relaxed bg-[#101012] border border-white/[0.06] rounded-xl px-4 py-3">
              {editingPatterns.inspectionNotes}
            </p>
          )}

          {breakdownSlices.length > 0 && (
            <div className="space-y-3 pt-1">
              <span className="text-xs font-mono uppercase tracking-wider text-[#8F8F98] block">
                Verified Visual Layer Breakdown
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {breakdownSlices.map((slice, idx) => (
                  <div
                    key={`${slice.medium}-${idx}`}
                    className="bg-[#101012] border border-white/[0.06] rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#FAFAFA]">
                        {slice.medium}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#9BA3E8] shrink-0">
                        {slice.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${SLICE_BAR_COLORS[idx % SLICE_BAR_COLORS.length]}`}
                        style={{ width: `${Math.max(4, Math.min(100, slice.percentage))}%` }}
                      />
                    </div>
                    {slice.evidence && (
                      <p className="text-xs text-[#A8A8B0] leading-relaxed">
                        {slice.evidence}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Behind-the-Scenes Build Workflow & Tutorial Research (Combined Hybrid: Stack + Skill + Real Tutorial Links) */}
      <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Wrench className="w-4 h-4 text-[#9BA3E8]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#A8A8B0]">
                How Videos Like This Might Be Built (guidance)
              </span>
              {productionResearch?.isCodeDrivenAnimation && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-white/[0.04] text-[#9BA3E8] border border-white/[0.1]">
                  <Code2 className="w-3 h-3" />
                  Code-Generated Video
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-[#FAFAFA]">
              {productionResearch
                ? productionResearch.creationMethodSummary
                : 'Discover Behind-the-Scenes Tools, AI Code & Breakdown Tutorials'}
            </h3>
          </div>

          <div className="flex items-center flex-wrap gap-2 self-start sm:self-center">
            {productionResearch && (
              <span
                className={`px-2.5 py-1 rounded-lg border text-xs font-mono ${
                  productionResearch.status === 'verified-from-tutorials'
                    ? 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/25'
                    : productionResearch.status === 'style-fallback'
                    ? 'text-[#7DD3FC] bg-[#7DD3FC]/10 border-[#7DD3FC]/25'
                    : 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/25'
                }`}
              >
                {productionResearch.status === 'verified-from-tutorials'
                  ? 'Tutorial Guidance (unverified stack)'
                  : productionResearch.status === 'style-fallback'
                  ? 'Style Tutorial Match'
                  : 'Frame-Derived Workflow'}
              </span>
            )}
            {user && productionResearch?.reusableSkillOrPromptTemplate && (
              <button
                type="button"
                onClick={handleSaveSkillToCloud}
                disabled={savingSkillCloud}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                  isSkillSynced
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/15'
                    : 'bg-white/[0.04] text-[#D4D4D8] border-white/[0.08] hover:bg-white/[0.08]'
                }`}
                title="Sync this extracted workflow skill to your cloud workspace"
              >
                {savingSkillCloud ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Cloud className="w-3 h-3" />
                )}
                <span>{isSkillSynced ? 'Skill Synced' : 'Save Skill'}</span>
              </button>
            )}
            {analysis?.channel?.name && (
              <button
                type="button"
                onClick={handleRunProductionResearch}
                disabled={isResearching}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-[#9BA3E8] border border-white/[0.1] transition-colors cursor-pointer disabled:opacity-60"
              >
                {isResearching ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Researching...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{productionResearch ? 'Refresh Research' : 'Research How It\'s Made'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {researchError && (
          <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-2.5">
            {researchError}
          </div>
        )}

        {productionResearch ? (
          <div className="space-y-5">
            {productionResearch.honestScopeNote && (
              <p className="text-xs text-[#D4D4D8] bg-[#101012] border border-white/[0.06] rounded-xl px-4 py-3 leading-relaxed">
                {productionResearch.honestScopeNote}
              </p>
            )}

            {/* Detected Software & AI Stack + Step-by-Step Workflow */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {productionResearch.detectedToolsAndStack.length > 0 && (
                <div className="lg:col-span-4 bg-[#101012] border border-white/[0.06] rounded-xl p-4 space-y-2.5">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#8F8F98] block">
                    Possible Tools (unverified)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {productionResearch.detectedToolsAndStack.map((tool, i) => (
                      <span
                        key={`${tool}-${i}`}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#1B1B1E] text-[#E4E4E7] border border-white/[0.08]"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {productionResearch.workflowSteps.length > 0 && (
                <div
                  className={`${
                    productionResearch.detectedToolsAndStack.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
                  } bg-[#101012] border border-white/[0.06] rounded-xl p-4 space-y-2.5`}
                >
                  <span className="text-xs font-mono uppercase tracking-wider text-[#8F8F98] block">
                    Extracted Production Workflow
                  </span>
                  <ol className="space-y-2">
                    {productionResearch.workflowSteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-[#D4D4D8] leading-relaxed">
                        <span className="shrink-0 w-5 h-5 rounded-md bg-white/[0.04] border border-white/[0.1] text-[#9BA3E8] font-mono text-xs font-bold flex items-center justify-center mt-0.5">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Reusable AI Build Skill / Claude Code Prompt Block */}
            {productionResearch.reusableSkillOrPromptTemplate && (
              <div className="bg-[#101012] border border-white/[0.1] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#9BA3E8]" />
                    <span className="text-xs font-mono uppercase tracking-wider text-[#9BA3E8] font-semibold">
                      Extracted AI Production Skill (Auto-Synced to Copy AI Prompt)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopySkill}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      copiedSkill
                        ? 'bg-emerald-500 text-black'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-[#E4E4E7]'
                    }`}
                  >
                    {copiedSkill ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSkill ? 'Copied Skill' : 'Copy Skill'}</span>
                  </button>
                </div>
                <pre className="text-xs text-[#D4D4D8] whitespace-pre-wrap font-mono leading-relaxed max-h-48 overflow-y-auto bg-[#0A0A0B] border border-white/[0.06] rounded-lg p-3">
                  {productionResearch.reusableSkillOrPromptTemplate}
                </pre>
              </div>
            )}

            {/* Public Links Found in Tutorial Descriptions */}
            {productionResearch.publicResourceLinks.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#8F8F98]">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Links Shared in Breakdown Descriptions</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {productionResearch.publicResourceLinks.slice(0, 8).map((link, idx) => (
                    <a
                      key={`${link.url}-${idx}`}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#101012] hover:bg-[#1B1B1E] text-[#7DD3FC] border border-white/[0.08] hover:border-[#7DD3FC]/40 transition-colors max-w-full"
                      title={link.url}
                    >
                      <span className="truncate max-w-[240px]">{link.label}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Option 2: Real YouTube Breakdown Tutorials to Watch Directly */}
            {productionResearch.tutorials.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#8F8F98]">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Watch Source Breakdown Tutorials Directly ({productionResearch.tutorials.length})</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {productionResearch.tutorials.map((tut) => (
                    <a
                      key={tut.videoId}
                      href={tut.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group bg-[#101012] hover:bg-[#1B1B1E] border border-white/[0.06] hover:border-white/[0.1] rounded-xl p-3 flex gap-3 transition-all"
                    >
                      <div className="relative w-28 sm:w-32 aspect-video rounded-lg overflow-hidden bg-black/50 shrink-0">
                        <img
                          src={tut.thumbnailUrl}
                          alt={tut.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-black/25 group-hover:bg-black/10 flex items-center justify-center transition-colors">
                          <div className="w-7 h-7 rounded-full bg-black/75 flex items-center justify-center text-white">
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                        <div>
                          <h4 className="text-xs font-semibold text-[#FAFAFA] group-hover:text-[#9BA3E8] line-clamp-2 leading-snug transition-colors">
                            {tut.title}
                          </h4>
                          <p className="text-xs text-[#A8A8B0] mt-1 truncate">
                            {tut.channelName} • {tut.viewsFormatted}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 text-xs font-mono text-[#9BA3E8]">
                          <span>Watch Breakdown</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#A8A8B0] leading-relaxed">
            Click <strong className="text-[#FAFAFA]">Research How It&apos;s Made</strong> above to automatically search YouTube for breakdown tutorials covering how <span className="text-[#9BA3E8] font-mono">{channelHandle || analysis?.channel?.handle}</span> builds its videos (tools, AI coding workflows, external links, and watchable tutorials).
          </p>
        )}
      </div>

      {/* Editing Cadence Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">
            CUT VELOCITY
          </span>
          <p className="text-xs font-semibold text-[#9BA3E8]">
            {editingPatterns.shotCutFrequency}
          </p>
        </div>

        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">
            AVG SHOT DURATION
          </span>
          <p className="text-xs font-semibold text-[#FAFAFA]">
            {editingPatterns.approxShotDuration}
          </p>
        </div>

        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">
            B-ROLL / SCREEN %
          </span>
          <p className="text-xs font-semibold text-[#10B981]">
            {editingPatterns.bRollPercent}% / {editingPatterns.screenRecordingsPercent}%
          </p>
        </div>

        <div className="bg-[#141416] border border-white/[0.08] rounded-xl p-3.5">
          <span className="text-xs font-mono uppercase text-[#8F8F98] block mb-1">
            AUDIO / DUCKING
          </span>
          <p
            className="text-xs font-semibold text-[#F59E0B] line-clamp-2 leading-snug"
            title={editingPatterns.inspectionMethod === 'gemini-native-video' ? editingPatterns.musicAndDucking : 'Audio not inspected (silent frames)'}
          >
            {editingPatterns.inspectionMethod !== 'gemini-native-video' || /not observable/i.test(editingPatterns.musicAndDucking || '')
              ? 'Visual-only scan (silent frames)'
              : editingPatterns.musicAndDucking}
          </p>
        </div>
      </div>

      {/* Main Interactive Visual Timeline Card */}
      {currentStructure && (
        <div className="bg-[#141416] border border-white/[0.08] rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
            <div>
              <span className="text-xs font-mono uppercase text-[#9BA3E8] font-bold">
                Observed Blueprint
              </span>
              <h3 className="text-base font-bold text-[#FAFAFA]">
                {currentStructure.titlePattern}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#A8A8B0]">
              <Clock className="w-3.5 h-3.5 text-[#8F8F98]" />
              <span>Target Duration: {currentStructure.totalDuration || '12:30'}</span>
            </div>
          </div>

          {/* Color-Coded Timeline Strip */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#8F8F98]">
              <span>00:00 (Start)</span>
              <span>50% (Midpoint Stakes)</span>
              <span>100% (Conclusion)</span>
            </div>

            {/* Horizontal Timeline Container */}
            <div className="relative h-14 bg-[#101012] rounded-xl border border-white/[0.08] overflow-hidden flex items-stretch p-1 gap-1">
              {currentStructure.segments.map((seg, idx) => {
                const widthPercent = seg.endPercent - seg.startPercent;
                const isSelected = selectedSegment?.name === seg.name;
                return (
                  <button
                    key={idx}
                    onClick={() => setSelectedSegment(seg)}
                    style={{ width: `${widthPercent}%`, backgroundColor: seg.color || '#5E6AD2' }}
                    className={`h-full rounded-lg transition-all flex flex-col justify-center items-center px-1 text-center cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? 'ring-2 ring-white scale-y-105 z-10'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                    title={`${seg.name}: ${seg.timeRange}`}
                  >
                    <span className="text-xs font-bold font-mono text-black uppercase truncate w-full px-0.5">
                      {seg.name}
                    </span>
                    <span className="text-xs font-mono text-black/70 truncate w-full">
                      {seg.timeRange.split('–')[0] || seg.timeRange}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Segment Inspector Detail Box */}
          {selectedSegment && (
            <div className="bg-[#101012] border border-white/[0.06] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: selectedSegment.color || '#5E6AD2' }}
                  />
                  <span className="text-xs font-mono font-bold uppercase text-[#FAFAFA]">
                    Segment: {selectedSegment.name}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-mono bg-white/[0.04] text-[#A8A8B0]">
                    {selectedSegment.timeRange} ({selectedSegment.endPercent - selectedSegment.startPercent}% of total)
                  </span>
                </div>
                <p className="text-xs text-[#A8A8B0] leading-relaxed pt-1">
                  {selectedSegment.description}
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-mono text-[#10B981] bg-[#10B981]/10 border border-[#10B981]/20">
                  High Retention Vector
                </span>
              </div>
            </div>
          )}

          {/* Legend Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-white/[0.04]">
            {currentStructure.segments.map((seg, i) => (
              <button
                key={i}
                onClick={() => setSelectedSegment(seg)}
                className={`p-2 rounded-lg text-left text-xs font-mono transition-all border cursor-pointer ${
                  selectedSegment?.name === seg.name
                    ? 'bg-[#1B1B1E] border-white/20 text-[#FAFAFA]'
                    : 'bg-[#101012] border-white/[0.04] text-[#8F8F98] hover:text-[#A8A8B0]'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                  <span className="font-bold truncate">{seg.name}</span>
                </div>
                <span className="text-xs text-[#8F8F98] block truncate">{seg.timeRange}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
