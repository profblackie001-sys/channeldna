/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { BrandMark } from './components/YouTubePlayIcon';
import { LandingView } from './components/LandingView';
import { OutlierRadarView } from './components/OutlierRadarView';
import { AnalysisWorkspace } from './components/AnalysisWorkspace';
import { ChannelsView } from './components/ChannelsView';
import { TrackingView } from './components/TrackingView';
import { HistoryView } from './components/HistoryView';
import { McpApiView } from './components/McpApiView';
import { SearchModal } from './components/SearchModal';
import { SettingsModal } from './components/SettingsModal';
import { PricingModal } from './components/PricingModal';
import { BillingModal } from './components/BillingModal';
import { AdminGiftModal } from './components/AdminGiftModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import { SubscriptionProvider, useSubscription } from './context/SubscriptionContext';
import { CloudSyncProvider, useCloudSync } from './context/CloudSyncContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGateView, PendingAnalysisRequest } from './components/AuthGateView';
import { auth } from './firebase';
import { authFetch } from './utils/authFetch';
import { validateChannelInput } from './channelInput';
import { hasCachedAnalysisForInput, isCurrentAnalysis } from './analysisVersion';
import {
  AUTH_GATED_VIEWS,
  analysisKey,
  loadHistory,
  loadUiState,
  mergeAnalyses,
  persistHistory,
  persistUiState,
} from './historyStorage';
import {
  NavView,
  AnalysisSettings,
  ChannelAnalysisResult,
  AnalysisProgressStep,
} from './types';

const DEFAULT_STEPS: AnalysisProgressStep[] = [
  { id: '1', label: 'Validating & Normalizing Channel URL', status: 'pending' },
  { id: '2', label: 'Discovering Public YouTube Metadata & Feed', status: 'pending' },
  { id: '3', label: 'Collecting Representative Video Sample', status: 'pending' },
  { id: '4', label: 'Classifying Niche, Content Pillars & Formats', status: 'pending' },
  { id: '5', label: 'Deconstructing Title Formulas & Thumbnail Systems', status: 'pending' },
  { id: '6', label: 'Inspecting Video Frames (Vision Evidence)', status: 'pending' },
  { id: '7', label: 'Synthesizing Channel DNA & Strategy Playbook', status: 'pending' },
];

// Restore last view + analysis on reload instead of always landing fresh.
// Computed once at module load; localStorage access is guarded for safety.
const INITIAL_STATE = (() => {
  try {
    const history = loadHistory(localStorage);
    const ui = loadUiState(localStorage);
    const analysis =
      (ui?.analysisKey
        ? history.find((item) => analysisKey(item) === ui.analysisKey)
        : undefined) || (ui?.view === 'analysis' ? history[0] : undefined) || null;
    let view: NavView = ui?.view || 'landing';
    if (view === 'analysis' && !analysis) view = 'landing';
    return { history, analysis, view };
  } catch {
    return { history: [] as ChannelAnalysisResult[], analysis: null, view: 'landing' as NavView };
  }
})();

function AppContent() {
  const [currentView, setCurrentView] = useState<NavView>(INITIAL_STATE.view);
  const [channelUrl, setChannelUrl] = useState(
    INITIAL_STATE.analysis?.channel.url || ''
  );
  const [channelHandle, setChannelHandle] = useState(
    INITIAL_STATE.analysis?.channel.handle || ''
  );
  const [channelName, setChannelName] = useState(
    INITIAL_STATE.analysis?.channel.name || ''
  );
  const [settings, setSettings] = useState<AnalysisSettings>({
    videoCount: 25,
    depth: 'Standard',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [progressSteps, setProgressSteps] = useState<AnalysisProgressStep[]>(DEFAULT_STEPS);
  const [analysisStartedAt, setAnalysisStartedAt] = useState<number | null>(null);
  const [analysisCompleting, setAnalysisCompleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [analysisResult, setAnalysisResult] = useState<ChannelAnalysisResult | null>(
    INITIAL_STATE.analysis
  );
  const [savedAnalyses, setSavedAnalyses] = useState<ChannelAnalysisResult[]>(
    INITIAL_STATE.history
  );
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [pendingAnalysis, setPendingAnalysis] = useState<PendingAnalysisRequest | null>(null);
  const [pendingNavView, setPendingNavView] = useState<NavView | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAdminGiftOpen, setIsAdminGiftOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);

  const {
    isPricingModalOpen,
    closePricingModal,
    isBillingModalOpen,
    closeBillingModal,
    openPricingModal,
    selectedPlanForCheckout,
    subscription,
    refreshSubscription,
    verifyWhopCheckout,
    canAnalyze,
    recordFreshAnalysisUsage,
  } = useSubscription();

  const {
    user,
    authReady,
    cloudAnalyses,
    syncAnalysisToCloud,
    getSharedChannelCache,
    saveSharedChannelCache,
    syncError,
    clearSyncError,
  } = useCloudSync();

  // Newest copy per channel wins; an empty cloud snapshot never wipes local.
  const mergedAnalyses = React.useMemo(
    () => mergeAnalyses(cloudAnalyses, savedAnalyses),
    [cloudAnalyses, savedAnalyses]
  );

  // Persist last view + viewed analysis so a refresh restores where you were
  // (auth/pricing are excluded inside persistUiState).
  useEffect(() => {
    persistUiState(localStorage, {
      view: currentView,
      analysisKey: analysisResult ? analysisKey(analysisResult) : null,
    });
  }, [currentView, analysisResult]);

  // A restored account-only view must re-gate if the session is signed out.
  useEffect(() => {
    if (!authReady || user || auth.currentUser) return;
    if (AUTH_GATED_VIEWS.includes(currentView)) {
      setPendingNavView(currentView);
      try {
        sessionStorage.setItem('channeldna_pending_nav_view', currentView);
      } catch {
        // ignore storage errors
      }
      setCurrentView('auth');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user]);

  // Automatically resume pending analysis or route after same-tab mobile Google redirect completes
  useEffect(() => {
    if (!authReady || !user) return;

    let restoredPendingAnalysis: PendingAnalysisRequest | null = null;
    let restoredPendingView: NavView | null = null;
    try {
      const rawAnalysis = sessionStorage.getItem('channeldna_pending_analysis');
      if (rawAnalysis) {
        sessionStorage.removeItem('channeldna_pending_analysis');
        const parsed = JSON.parse(rawAnalysis);
        if (parsed?.url && parsed?.settings) {
          restoredPendingAnalysis = parsed as PendingAnalysisRequest;
        }
      }
      const rawView = sessionStorage.getItem('channeldna_pending_nav_view');
      if (rawView) {
        sessionStorage.removeItem('channeldna_pending_nav_view');
        if (rawView !== 'auth') {
          restoredPendingView = rawView as NavView;
        }
      }
    } catch {
      // ignore sessionStorage parse/access issues
    }

    if (restoredPendingAnalysis) {
      setPendingAnalysis(null);
      void executeAnalysis(restoredPendingAnalysis.url, restoredPendingAnalysis.settings, restoredPendingAnalysis.forceReanalyze);
      return;
    }
    if (restoredPendingView) {
      setPendingNavView(null);
      setCurrentView(restoredPendingView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (currentView === 'auth') {
      setCurrentView('landing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [authReady, user]);

  // Verify Whop return query params once auth is ready
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get('whop_checkout');
    const membershipId = params.get('membership_id') || undefined;
    const paymentId = params.get('payment_id') || undefined;
    const receiptId = params.get('receipt_id') || undefined;
    const kind = params.get('kind') || undefined;
    const packType = params.get('pack') || undefined;

    if (!checkoutState && !membershipId && !paymentId && !receiptId) return;

    if (checkoutState === 'cancelled') {
      setCheckoutBanner({
        type: 'info',
        text: 'Checkout cancelled. No charges were made.',
      });
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (user && user.emailVerified) {
      void (async () => {
        const res = await verifyWhopCheckout({
          membershipId,
          paymentId,
          receiptId,
          kind,
          packType,
        });
        setCheckoutBanner({
          type: res.verified ? 'success' : 'info',
          text: res.message,
        });
        window.history.replaceState({}, document.title, window.location.pathname);
      })();
    }
  }, [authReady, user, verifyWhopCheckout]);

  const saveAnalysisToHistory = (result: ChannelAnalysisResult) => {
    setSavedAnalyses((prev) => {
      const filtered = prev.filter((item) => item.channel.id !== result.channel.id && item.channel.handle !== result.channel.handle);
      const updated = [result, ...filtered].slice(0, 20);
      // Quota-safe: shrinks payload until it fits, newest analysis first.
      // Surface it if storage still can't hold it — never fail silently.
      const persisted = persistHistory(localStorage, updated);
      if (!persisted) {
        setHistoryWarning(
          'This analysis could not be saved in your browser (storage full). It will disappear on refresh unless cloud sync saves it.'
        );
      } else if (persisted.reduced) {
        setHistoryWarning(
          `Browser storage is nearly full: only your ${persisted.savedCount} most recent ${persisted.savedCount === 1 ? 'analysis was' : 'analyses were'} kept locally. Older ones remain in cloud sync if enabled.`
        );
      } else {
        setHistoryWarning(null);
      }
      return updated;
    });
  };

  // Helper to extract handle or name from a validated channel input.
  // Invalid input never reaches here (handleStartAnalysis rejects it), and
  // the fallback is a neutral placeholder — never a fabricated @domain.
  const parseChannelInfo = (url: string) => {
    const result = validateChannelInput(url);
    if (!result.ok) return { handle: '@channel', name: 'Channel' };
    if (result.type === 'handle' || result.type === 'custom') {
      const raw = result.value.replace(/^@/, '');
      const name = raw.replace(/[-_]/g, ' ');
      return {
        handle: `@${raw}`,
        name: name.charAt(0).toUpperCase() + name.slice(1),
      };
    }
    if (result.type === 'channelId') {
      return { handle: '@channel', name: `Channel ${result.value.substring(2, 8)}` };
    }
    // Video link: channel identity is only known after server resolution.
    return { handle: '@channel', name: 'Channel' };
  };

  const executeAnalysis = async (
    url: string,
    newSettings: AnalysisSettings,
    forceReanalyze = false
  ) => {
    setIsLoading(true);
    setAnalysisCompleting(false);
    setErrorMessage(null);
    setLoadingMessage('Initializing analysis pipeline...');
    setSettings(newSettings);
    setChannelUrl(url);

    const { handle, name } = parseChannelInfo(url);
    setChannelHandle(handle);
    setChannelName(name);

    // Switch to workspace immediately to display progress bar
    setCurrentView('analysis');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Reset steps
    const steps = DEFAULT_STEPS.map((s) => ({ ...s, status: 'pending' as const }));
    setProgressSteps(steps);
    // Progress is elapsed-time based (asymptotic, capped <100%) in
    // AnalysisProgressBar; no fake step timer racing to the last step.
    setAnalysisStartedAt(Date.now());

    try {
      // 1. Check 24h shared Firestore channel cache first (skip for explicit
      // Deep mode and for force re-analyze: Analyze clicked on a channel
      // that already has a cached result means the user wants a fresh run,
      // not the cache served back — that is how pre-fix analyses survived
      // deploys). Cache hits are also schema-gated inside
      // getSharedChannelCache; the isCurrentAnalysis check is defence in depth.
      if (newSettings.depth !== 'Deep' && !forceReanalyze) {
        const cacheHit = await getSharedChannelCache(url, newSettings.videoCount);
        if (cacheHit?.analysis && isCurrentAnalysis(cacheHit.analysis)) {
          setAnalysisResult(cacheHit.analysis);
          saveAnalysisToHistory(cacheHit.analysis);
          void syncAnalysisToCloud(cacheHit.analysis);
          setAnalysisCompleting(true);
          setTimeout(() => {
            setIsLoading(false);
            setAnalysisCompleting(false);
            setLoadingMessage('');
          }, 650);
          return;
        }
      }

      // 2. Enforce monthly analysis allowance before hitting live backend
      if (!canAnalyze) {
        setIsLoading(false);
        setLoadingMessage('');
        setErrorMessage('Monthly channel analysis limit reached.');
        openPricingModal('creator');
        return;
      }

      const response = await authFetch('/api/channel/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          videoCount: newSettings.videoCount,
          depth: newSettings.depth,
          forceReanalyze,
          persistedRemaining: subscription?.credits?.analysesRemaining,
        }),
      });

      if (response.status === 401) {
        setIsLoading(false);
        setLoadingMessage('');
        setCurrentView('auth');
        return;
      }

      if (response.status === 402) {
        const errData = await response.json().catch(() => ({}));
        setIsLoading(false);
        setLoadingMessage('');
        setErrorMessage(errData.error || 'Monthly analysis credit limit reached.');
        openPricingModal(errData.requiredTier || 'creator');
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with ${response.status}`);
      }

      const data: ChannelAnalysisResult = await response.json();
      setAnalysisResult(data);
      saveAnalysisToHistory(data);
      void syncAnalysisToCloud(data);
      void saveSharedChannelCache(data);
      await recordFreshAnalysisUsage();
      void refreshSubscription();

      // Animate progress to 100% (600ms) before revealing the result,
      // instead of jumping straight from ~90% to the workspace.
      setAnalysisCompleting(true);
      setTimeout(() => {
        setIsLoading(false);
        setAnalysisCompleting(false);
        setLoadingMessage('');
      }, 650);
    } catch (err: any) {
      console.error("Analysis execution error:", err);
      setErrorMessage(err.message || 'Failed to complete channel reverse-engineering.');
      setIsLoading(false);
    }
  };

  const handleStartAnalysis = (
    url: string,
    newSettings: AnalysisSettings,
    options?: { forceReanalyze?: boolean }
  ) => {
    const validation = validateChannelInput(url);
    if (!validation.ok) {
      setErrorMessage(validation.error);
      setCurrentView('landing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErrorMessage(null);
    const { handle, name } = parseChannelInfo(url);
    // Explicit re-analyze, or Analyze clicked on a channel we already have
    // a cached result for (current view, local history, or cloud restore):
    // user intent is a fresh run, so bypass shared + server caches.
    const forceReanalyze =
      Boolean(options?.forceReanalyze) ||
      hasCachedAnalysisForInput(
        [analysisResult, ...mergedAnalyses].filter(Boolean),
        validation
      );
    if (!user && !auth.currentUser) {
      const queued: PendingAnalysisRequest = {
        url,
        handle,
        name,
        settings: newSettings,
        forceReanalyze,
      };
      setPendingAnalysis(queued);
      try {
        sessionStorage.setItem('channeldna_pending_analysis', JSON.stringify(queued));
      } catch {
        // ignore storage errors
      }
      setCurrentView('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    void executeAnalysis(url, newSettings, forceReanalyze);
  };

  const handleAuthGateCompleted = () => {
    try {
      sessionStorage.removeItem('channeldna_pending_analysis');
      sessionStorage.removeItem('channeldna_pending_nav_view');
    } catch {
      // ignore storage errors
    }
    if (pendingAnalysis) {
      const target = pendingAnalysis;
      setPendingAnalysis(null);
      void executeAnalysis(target.url, target.settings, target.forceReanalyze);
    } else if (pendingNavView && pendingNavView !== 'auth') {
      const dest = pendingNavView;
      setPendingNavView(null);
      setCurrentView(dest);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setCurrentView('landing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLoadSavedAnalysis = (saved: ChannelAnalysisResult) => {
    setAnalysisResult(saved);
    setChannelUrl(saved.channel.url);
    setChannelHandle(saved.channel.handle);
    setChannelName(saved.channel.name);
    setCurrentView('analysis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFromSearch = (handle: string) => {
    const fullUrl = `https://youtube.com/${handle}`;
    handleStartAnalysis(fullUrl, settings);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavigate = (view: NavView) => {
    if (view === 'landing') {
      setPendingNavView(null);
      try { sessionStorage.removeItem('channeldna_pending_nav_view'); } catch { /* ignore */ }
    }
    if (!user && !auth.currentUser && view !== 'landing' && view !== 'auth' && view !== 'pricing') {
      setPendingNavView(view);
      try {
        sessionStorage.setItem('channeldna_pending_nav_view', view);
      } catch {
        // ignore storage errors
      }
      setCurrentView('auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFocusInput = () => {
    setCurrentView('landing');
    setTimeout(() => {
      const input = document.getElementById('channel-url-input');
      input?.focus();
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  return (
    <div id="channeldna-app" className="min-h-screen overflow-x-clip bg-[#0A0A0B] text-[#FAFAFA] flex flex-col font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Navigation */}
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenAdminGift={() => setIsAdminGiftOpen(true)}
      />

      {/* Main View Switcher */}
      <div className="flex-1 flex flex-col">
        {currentView === 'landing' && errorMessage && (
          <div className="max-w-3xl mx-auto w-full px-4 pt-4">
            <p role="alert" className="text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {errorMessage}
            </p>
          </div>
        )}

        {currentView === 'landing' && (
          <LandingView
            onStartAnalysis={handleStartAnalysis}
            isLoading={isLoading}
            loadingMessage={loadingMessage}
            onFocusInput={handleFocusInput}
            onOpenAuthPage={() => {
              setCurrentView('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentView === 'auth' && (
          <AuthGateView
            pendingAnalysis={pendingAnalysis}
            pendingDestinationLabel={
              pendingNavView
                ? { outliers: 'Outlier Radar', channels: 'Channels', tracking: 'Tracking', history: 'History', mcp: 'API & MCP', analysis: 'Analysis', landing: 'Analyze', auth: 'Sign In', pricing: 'Pricing' }[pendingNavView]
                : null
            }
            onAuthenticated={handleAuthGateCompleted}
            onBack={() => {
              setPendingAnalysis(null);
              setPendingNavView(null);
              try {
                sessionStorage.removeItem('channeldna_pending_analysis');
                sessionStorage.removeItem('channeldna_pending_nav_view');
              } catch {
                // ignore storage errors
              }
              setCurrentView('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {currentView === 'outliers' && (
          <OutlierRadarView
            onReverseEngineerChannel={(url) => handleStartAnalysis(url, settings)}
            onUpgrade={() => openPricingModal('creator')}
          />
        )}

        {currentView === 'analysis' && (
          <AnalysisWorkspace
            channelUrl={channelUrl}
            channelHandle={channelHandle}
            channelName={channelName}
            settings={settings}
            analysis={analysisResult}
            isAnalyzing={isLoading}
            progressSteps={progressSteps}
            analysisStartedAt={analysisStartedAt}
            analysisCompleting={analysisCompleting}
            errorMessage={errorMessage}
            onBackToDashboard={() => setCurrentView('landing')}
            onReanalyze={() => handleStartAnalysis(channelUrl, settings, { forceReanalyze: true })}
          />
        )}

        {historyWarning && (
          <div className="max-w-7xl mx-auto w-full px-4 pt-3">
            <div className="bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="break-words">{historyWarning}</span>
              <button
                type="button"
                onClick={() => setHistoryWarning(null)}
                className="text-amber-300 hover:text-white font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <div className="max-w-7xl mx-auto w-full px-4 pt-3">
            <div className="bg-amber-950/60 border border-amber-500/30 text-amber-200 text-xs rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="break-words">{syncError}</span>
              <button
                type="button"
                onClick={clearSyncError}
                className="text-amber-300 hover:text-white font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {currentView === 'channels' && (
          <ChannelsView
            onAnalyzeNew={handleFocusInput}
            savedAnalyses={mergedAnalyses}
            onSelectChannel={handleLoadSavedAnalysis}
          />
        )}

        {currentView === 'tracking' && (
          <TrackingView
            onAnalyzeNew={handleFocusInput}
            savedAnalyses={mergedAnalyses}
          />
        )}

        {currentView === 'history' && (
          <HistoryView
            onAnalyzeNew={handleFocusInput}
            savedAnalyses={mergedAnalyses}
            onSelectAnalysis={handleLoadSavedAnalysis}
          />
        )}

        {currentView === 'mcp' && (
          <McpApiView />
        )}
      </div>

      {/* Whop Checkout Return Banner */}
      {checkoutBanner && (
        <div className="max-w-7xl mx-auto w-full px-4 pt-3">
          <div
            className={`text-xs rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 border ${
              checkoutBanner.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200'
                : 'bg-slate-900 border-white/10 text-slate-200'
            }`}
          >
            <span>{checkoutBanner.text}</span>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              className="font-semibold hover:text-white shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Footer (for non-workspace views) */}
      {currentView !== 'analysis' && (
        <footer className="border-t border-white/[0.08] bg-[#0A0A0B] text-xs text-[#8F8F98]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <BrandMark size="sm" />
                <span className="text-sm font-bold text-[#FAFAFA]">ChannelDNA</span>
              </div>
              <p className="leading-relaxed max-w-xs">
                Reverse-engineer any YouTube channel: outliers, title formulas, thumbnail
                systems and a production blueprint.
              </p>
            </div>
            <nav aria-label="Product" className="flex flex-col items-start gap-2.5">
              <span className="font-semibold text-[#E4E4E7]">Product</span>
              <button type="button" onClick={() => openPricingModal()} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Pricing</button>
              <button type="button" onClick={() => handleNavigate('outliers')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Outlier Radar</button>
              <button type="button" onClick={() => handleNavigate('tracking')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Tracking</button>
              <button type="button" onClick={() => handleNavigate('mcp')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">API &amp; MCP</button>
            </nav>
            <nav aria-label="Legal" className="flex flex-col items-start gap-2.5">
              <span className="font-semibold text-[#E4E4E7]">Legal</span>
              <button type="button" onClick={() => setLegalModalTab('terms')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Terms of Service</button>
              <button type="button" onClick={() => setLegalModalTab('privacy')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Privacy Policy</button>
              <button type="button" onClick={() => setLegalModalTab('refund')} className="hover:text-white transition-colors cursor-pointer py-2 -my-0.5 text-left">Refund Policy</button>
            </nav>
          </div>
          <div className="border-t border-white/[0.06]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
              <span>© {new Date().getFullYear()} ChannelDNA. All rights reserved.</span>
              <span>Not affiliated with YouTube or Google. Analysis uses public channel data only.</span>
            </div>
          </div>
        </footer>
      )}

      {/* Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectChannel={handleSelectFromSearch}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Pricing & Upgrade Modal */}
      <PricingModal
        isOpen={isPricingModalOpen}
        onClose={closePricingModal}
        initialTier={selectedPlanForCheckout}
        onOpenLegal={(tab) => setLegalModalTab(tab)}
        onRequireAuth={() => {
          setCurrentView('auth');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Billing & Invoices Modal */}
      <BillingModal
        isOpen={isBillingModalOpen}
        onClose={closeBillingModal}
      />

      {/* Owner-Only Gift Access Panel */}
      <AdminGiftModal
        isOpen={isAdminGiftOpen}
        onClose={() => setIsAdminGiftOpen(false)}
      />

      {/* Legal & Refund Policy Modal */}
      <LegalModal
        isOpen={legalModalTab !== null}
        initialTab={legalModalTab || 'terms'}
        onClose={() => setLegalModalTab(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CloudSyncProvider>
        <SubscriptionProvider>
          <AppContent />
        </SubscriptionProvider>
      </CloudSyncProvider>
    </ErrorBoundary>
  );
}

