import React, { useState } from 'react';
import { WorkspaceSidebar } from './WorkspaceSidebar';
import { WorkspaceHeader } from './WorkspaceHeader';
import { WorkspaceOverview } from './WorkspaceOverview';
import { WorkspaceVideoGrid } from './WorkspaceVideoGrid';
import { WorkspaceInsightsPanel } from './WorkspaceInsightsPanel';
import { VectorDetailView } from './VectorDetailView';
import { ChannelDNAViewer } from './ChannelDNAViewer';
import { VideoComparisonModal } from './VideoComparisonModal';
import { AnalysisProgressBar } from './AnalysisProgressBar';
import { ChatView } from './ChatView';
import { BlueprintDashboard } from './BlueprintDashboard';
import { MasterPromptModal } from './MasterPromptModal';
import {
  WorkspaceTab,
  AnalysisSettings,
  ChannelAnalysisResult,
  AnalysisProgressStep,
} from '../types';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { isStaleAnalysis } from '../analysisVersion';

interface AnalysisWorkspaceProps {
  channelUrl: string;
  channelHandle: string;
  channelName: string;
  settings: AnalysisSettings;
  analysis: ChannelAnalysisResult | null;
  isAnalyzing: boolean;
  progressSteps: AnalysisProgressStep[];
  analysisStartedAt: number | null;
  analysisCompleting?: boolean;
  errorMessage: string | null;
  onBackToDashboard: () => void;
  onReanalyze: () => void;
}

export const AnalysisWorkspace: React.FC<AnalysisWorkspaceProps> = ({
  channelUrl,
  channelHandle,
  channelName,
  settings,
  analysis,
  isAnalyzing,
  progressSteps,
  analysisStartedAt,
  analysisCompleting = false,
  errorMessage,
  onBackToDashboard,
  onReanalyze,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isMasterPromptOpen, setIsMasterPromptOpen] = useState(false);

  const handleToggleSelectVideo = (videoId: string) => {
    setSelectedVideoIds((prev) =>
      prev.includes(videoId) ? prev.filter((id) => id !== videoId) : [...prev, videoId].slice(-3)
    );
  };

  return (
    <div id="analysis-workspace-root" className="min-h-[calc(100vh-4rem)] flex flex-col bg-[#0A0A0B]">
      {/* 3-Column Layout: Left Sidebar, Center Main Content, Right Insights Panel */}
      <div className="flex-1 flex flex-col md:flex-row w-full max-w-[1600px] mx-auto">
        {/* Left Sidebar */}
        <WorkspaceSidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onBackToDashboard={onBackToDashboard}
          channelHandle={analysis?.channel?.handle || channelHandle}
        />

        {/* Center Content Workspace */}
        {activeTab === 'chat' && analysis ? (
          <ChatView
            analysis={analysis}
            onNavigateToTab={setActiveTab}
            onOpenMasterPrompt={() => setIsMasterPromptOpen(true)}
          />
        ) : activeTab === 'blueprint' && analysis ? (
          <BlueprintDashboard
            analysis={analysis}
            onSelectTab={setActiveTab}
            onOpenMasterPrompt={() => setIsMasterPromptOpen(true)}
            onReanalyze={onReanalyze}
          />
        ) : (
          <>
            <main
              id="workspace-center-content"
              className="flex-1 min-w-0 flex flex-col overflow-y-auto bg-[#0A0A0B]"
            >
              {/* Header at the top of the workspace */}
              <WorkspaceHeader
                channelName={analysis?.channel?.name || channelName}
                channelHandle={analysis?.channel?.handle || channelHandle}
                channelUrl={analysis?.channel?.url || channelUrl}
                avatarUrl={analysis?.channel?.avatarUrl}
                onReanalyze={onReanalyze}
                isAnalyzing={isAnalyzing}
                onOpenMasterPrompt={analysis ? () => setIsMasterPromptOpen(true) : undefined}
              />

              {/* Error Banner if analysis failed */}
              {errorMessage && (
                <div className="mx-4 sm:mx-8 mt-6 p-4 rounded-xl bg-red-950/40 border border-red-500/30 flex items-center justify-between text-red-200 text-xs">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  <button
                    onClick={onReanalyze}
                    className="px-3 py-1 bg-red-900/60 hover:bg-red-800 rounded-lg text-white font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </div>
              )}

              {/* Stale pre-fix analysis restored from history/cloud */}
              {!isAnalyzing && analysis && isStaleAnalysis(analysis) && (
                <div className="mx-4 sm:mx-8 mt-6 p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-3">
                  <span>
                    This saved analysis predates the latest accuracy update.
                    Re-analyze to refresh it — the fresh run bypasses all caches.
                  </span>
                  <button
                    onClick={onReanalyze}
                    className="px-3 py-1 bg-amber-900/60 hover:bg-amber-800 rounded-lg text-white font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-analyze
                  </button>
                </div>
              )}

              {/* Heuristic-fallback disclosure */}
              {!isAnalyzing && analysis?.dataQuality && analysis.dataQuality.heuristicFallbackSections.length > 0 && (
                <div className="mx-4 sm:mx-8 mt-6 p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-3">
                  <span>
                    Heads up: AI analysis was unavailable or incomplete for{' '}
                    {analysis.dataQuality.heuristicFallbackSections.join(', ')}. Those sections use
                    keyword heuristics, not AI analysis. Re-analyze for full quality.
                  </span>
                  <button
                    onClick={onReanalyze}
                    className="px-3 py-1 bg-amber-900/60 hover:bg-amber-800 rounded-lg text-white font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-analyze
                  </button>
                </div>
              )}

              {/* Main Area: Loading state vs Active Tab Content */}
              <div className="p-4 sm:p-6 lg:p-8 space-y-8 flex-1">
                {isAnalyzing ? (
                  <div className="py-12">
                    <AnalysisProgressBar
                      steps={progressSteps}
                      startedAt={analysisStartedAt}
                      completing={analysisCompleting}
                      channelInput={channelHandle}
                    />
                  </div>
                ) : analysis ? (
                  <>
                    {/* 1. OVERVIEW */}
                    {activeTab === 'overview' && (
                      <>
                        <WorkspaceOverview
                          analysis={analysis}
                          onSelectTab={setActiveTab}
                          onOpenMasterPrompt={() => setIsMasterPromptOpen(true)}
                        />
                        <WorkspaceVideoGrid
                          videos={analysis.videos.slice(0, 8)}
                          selectedVideoIds={selectedVideoIds}
                          onToggleSelect={handleToggleSelectVideo}
                          onOpenComparison={() => setIsComparisonOpen(true)}
                        />
                      </>
                    )}

                    {/* 2. CHANNEL DNA MASTER */}
                    {activeTab === 'dna' && (
                      <ChannelDNAViewer
                        channelDNA={analysis.channelDNA}
                        evidenceEngine={analysis.evidenceEngine}
                        channelHandle={analysis.channel.handle}
                      />
                    )}

                    {/* 3. VIDEOS LIBRARY */}
                    {activeTab === 'videos' && (
                      <WorkspaceVideoGrid
                        videos={analysis.videos}
                        selectedVideoIds={selectedVideoIds}
                        onToggleSelect={handleToggleSelectVideo}
                        onOpenComparison={() => setIsComparisonOpen(true)}
                      />
                    )}

                    {/* 4. COMPARISON TAB */}
                    {activeTab === 'comparison' && (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <h2 className="text-lg font-bold tracking-tight text-[#FAFAFA]">
                              Video Pattern Comparison Matrix
                            </h2>
                            <p className="text-xs text-[#A8A8B0]">
                              Select 2 or 3 videos from the grid below to inspect side-by-side.
                            </p>
                          </div>
                          {selectedVideoIds.length >= 2 && (
                            <button
                              onClick={() => setIsComparisonOpen(true)}
                              className="px-4 py-2 bg-[#5E6AD2] hover:bg-[#4C58B8] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                            >
                              Launch Modal Comparison ({selectedVideoIds.length})
                            </button>
                          )}
                        </div>
                        <WorkspaceVideoGrid
                          videos={analysis.videos}
                          selectedVideoIds={selectedVideoIds}
                          onToggleSelect={handleToggleSelectVideo}
                          onOpenComparison={() => setIsComparisonOpen(true)}
                        />
                      </div>
                    )}

                    {/* 5. INDIVIDUAL VECTOR TABS */}
                    {activeTab !== 'overview' &&
                      activeTab !== 'dna' &&
                      activeTab !== 'videos' &&
                      activeTab !== 'comparison' &&
                      activeTab !== 'chat' && (
                        <VectorDetailView
                          tab={activeTab}
                          analysis={analysis}
                          onTriggerAnalyze={onReanalyze}
                        />
                      )}
                  </>
                ) : (
                  /* Fallback if not loaded yet */
                  <div className="text-center py-16 space-y-4">
                    <p className="text-xs text-[#A8A8B0]">
                      Ready to reverse-engineer {channelHandle}.
                    </p>
                    <button
                      onClick={onReanalyze}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#E03131] hover:bg-[#C92A2A] transition-all cursor-pointer"
                    >
                      Start Channel Analysis
                    </button>
                  </div>
                )}
              </div>
            </main>

            {/* Right Insights Panel */}
            <WorkspaceInsightsPanel
              channelHandle={analysis?.channel?.handle || channelHandle}
              analysis={analysis}
              onSelectTab={setActiveTab}
            />
          </>
        )}
      </div>

      {/* Video Comparison Modal */}
      {isComparisonOpen && analysis && (
        <VideoComparisonModal
          videos={analysis.videos}
          selectedVideoIds={selectedVideoIds}
          onToggleSelect={handleToggleSelectVideo}
          onClose={() => setIsComparisonOpen(false)}
        />
      )}

      {/* Master AI Prompt Modal (ChatGPT / Claude Ready) */}
      {analysis && (
        <MasterPromptModal
          isOpen={isMasterPromptOpen}
          onClose={() => setIsMasterPromptOpen(false)}
          analysis={analysis}
        />
      )}
    </div>
  );
};
