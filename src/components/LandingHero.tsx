import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  Loader2,
  Info,
  ExternalLink,
  Zap,
  Lock,
  LogIn,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { AnalysisSettings, VideoCountOption, AnalysisDepth } from '../types';
import { useSubscription } from '../context/SubscriptionContext';
import { useCloudSync } from '../context/CloudSyncContext';
import { validateChannelInput } from '../channelInput';

interface LandingHeroProps {
  onStartAnalysis: (url: string, settings: AnalysisSettings) => void;
  isLoading: boolean;
  loadingMessage: string;
  onOpenAuthPage?: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onStartAnalysis,
  isLoading,
  loadingMessage,
  onOpenAuthPage,
}) => {
  const { subscription, isPaid, isCreator, isPro, analysesLeft, openPricingModal } = useSubscription();
  const { user, signOutCloud } = useCloudSync();
  const [urlInput, setUrlInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AnalysisSettings>({
    videoCount: 25,
    depth: 'Standard',
  });

  const sampleChannels = [
    { name: 'Veritasium', handle: '@veritasium' },
    { name: 'MKBHD', handle: '@mkbhd' },
    { name: 'Ali Abdaal', handle: '@aliabdaal' },
    { name: 'MrBeast', handle: '@mrbeast' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const targetUrl = urlInput.trim();
    const validation = validateChannelInput(targetUrl);
    if (!validation.ok) {
      setInputError(
        targetUrl
          ? validation.error
          : 'Paste a YouTube channel URL or handle first — or pick a sample below.'
      );
      document.getElementById('channel-url-input')?.focus();
      return;
    }
    setInputError(null);
    onStartAnalysis(targetUrl, settings);
  };

  const handleSelectSample = (handle: string) => {
    const fullUrl = `https://youtube.com/${handle}`;
    setInputError(null);
    setUrlInput(fullUrl);
  };

  const handleSelectCount = (count: VideoCountOption) => {
    if (count > 100 && !isPro) {
      openPricingModal('pro');
      return;
    }
    if (count > 25 && !isPaid) {
      openPricingModal('creator');
      return;
    }
    setSettings({ ...settings, videoCount: count });
  };

  const handleSelectDepth = (depth: AnalysisDepth) => {
    if (!isPaid && depth === 'Deep') {
      openPricingModal('creator');
      return;
    }
    setSettings({ ...settings, depth });
  };

  return (
    <div id="landing-hero-container" className="w-full flex flex-col items-center text-center pt-8 sm:pt-14 pb-8">
      {/* Immersive UI Ambient Radial Glows */}
      <div className="glow-bg" />
      <div className="glow-bg-red" />

      {/* Platform Badge */}
      <div
        id="hero-platform-badge"
        className="relative z-10 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#111827] border border-white/[0.08] text-[#94A3B8] mb-6 shadow-sm"
      >
        <YouTubePlayIcon size="sm" />
        <span>Observable YouTube Channel Intelligence</span>
      </div>

      {/* Main Headline */}
      <h1
        id="hero-main-headline"
        className="relative z-10 text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#F8FAFC] max-w-4xl leading-[1.12]"
      >
        Reverse engineer any{' '}
        <span className="text-transparent bg-clip-text bg-gradient-to-b from-white to-[#94A3B8]">
          YouTube channel.
        </span>
      </h1>

      {/* Subtitle */}
      <p
        id="hero-subtitle"
        className="relative z-10 text-base sm:text-lg text-[#94A3B8] max-w-2xl mt-5 mb-10 leading-relaxed font-normal"
      >
        Discover its niche, content patterns, thumbnails, titles, editing style and video structure — all in one workspace.
      </p>

      {/* Main Input Card */}
      <div
        id="main-input-card"
        className="relative z-10 w-full max-w-3xl bg-[#111827] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] text-left transition-all overflow-hidden"
      >
        {/* Glow Accent Top Border */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#FF0000]/60 to-transparent" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#F8FAFC]">
              Analyze a YouTube channel
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Accepted: youtube.com/@handle, @handle, channel URL, or a video link
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isPro ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 rounded-full">
                <Zap className="w-3 h-3 fill-amber-400" />
                PRO • Unlimited Analyses
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openPricingModal('pro')}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#818CF8] bg-[#6366F1]/10 hover:bg-[#6366F1]/20 border border-[#6366F1]/25 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
              >
                <span>{user ? `${analysesLeft} free analyses left` : 'Free account · 3 analyses/mo · No card required'}</span>
                <span className="text-white underline">{user ? 'Upgrade' : 'See plans'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Account & Sign-In / Sign-Up Status Bar */}
        <div className="mb-4 p-3 rounded-xl bg-[#0D111A] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {user ? (
            <>
              <div className="flex items-center gap-2 text-xs text-[#CBD5E1] min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  Signed in as <strong className="text-white">{user.email || user.displayName}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await signOutCloud();
                    onOpenAuthPage?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-[#E2E8F0] border border-white/[0.08] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3 h-3 text-rose-400" />
                  <span>Sign Out / Switch Account</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                <LogIn className="w-4 h-4 text-[#818CF8] shrink-0" />
                <span>
                  A free account is required to run an analysis — no card required. Sign in or create one when you tap <strong className="text-white">Analyze Channel</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuthPage?.()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#6366F1] hover:bg-[#5558E3] text-white transition-colors shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Create Account</span>
              </button>
            </>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Input Field with YouTube Icon */}
            <div className="relative flex-1 group">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <YouTubePlayIcon size="sm" />
              </div>
              <input
                id="channel-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => { setUrlInput(e.target.value); if (inputError) setInputError(null); }}
                placeholder="youtube.com/@handle or @handle"
                disabled={isLoading}
                className="w-full pl-12 pr-4 py-3.5 bg-[#080B12] text-[#F8FAFC] placeholder-[#64748B] text-sm sm:text-base rounded-xl border border-white/[0.12] focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/20 focus:outline-none transition-all font-mono"
              />
            </div>

            {/* Analyze Channel Button */}
            <button
              id="btn-analyze-channel"
              type="submit"
              disabled={isLoading}
              className={`analyze-btn-glow px-6 py-3.5 rounded-xl font-bold text-sm tracking-wide text-white transition-all duration-300 flex items-center justify-center gap-2 shrink-0 cursor-pointer ${
                isLoading
                  ? 'bg-[#151C2A] border border-white/10 text-[#94A3B8] cursor-not-allowed'
                  : 'bg-[#FF0000] hover:bg-[#E60000] active:scale-[0.98]'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF0000]" />
                  <span>{loadingMessage || 'Preparing analysis...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Analyze Channel</span>
                </>
              )}
            </button>
          </div>

          {inputError && (
            <p role="alert" className="text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {inputError}
            </p>
          )}

          {/* Quick channel sample pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#64748B]">
            <span className="font-medium text-[#94A3B8]">Try sample:</span>
            {sampleChannels.map((ch) => (
              <button
                key={ch.handle}
                type="button"
                onClick={() => handleSelectSample(ch.handle)}
                className="px-2.5 py-1 rounded-md bg-[#0D111A] hover:bg-[#151C2A] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.06] hover:border-white/20 transition-all font-mono text-[11px] cursor-pointer"
              >
                {ch.handle}
              </button>
            ))}
          </div>

          {/* Subtext below input */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] pt-2 border-t border-white/[0.04]">
            <span className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
              Analyze public channel content and observable patterns.
            </span>

            {/* Expandable Analysis Settings Toggle */}
            <button
              id="btn-toggle-settings"
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] py-1 px-2 rounded-lg hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#6366F1]" />
              <span>Analysis Settings</span>
              {showSettings ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Analysis Settings Expandable Panel */}
          {showSettings && (
            <div
              id="analysis-settings-panel"
              className="mt-4 pt-4 pb-2 border-t border-white/[0.08] bg-[#0D111A] -mx-6 sm:-mx-8 px-6 sm:px-8 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Videos to analyze */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider">
                      Videos to analyze
                    </label>
                    {!isPaid ? (
                      <span className="text-[10px] text-amber-400 font-medium">50-100: Creator • 200: Pro</span>
                    ) : !isPro ? (
                      <span className="text-[10px] text-amber-400 font-medium">200 requires Pro</span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {([10, 25, 50, 100, 200] as VideoCountOption[]).map((count) => {
                      const isLocked = count > 100 ? !isPro : count > 25 ? !isPaid : false;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleSelectCount(count)}
                          className={`relative py-2 px-2 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            settings.videoCount === count
                              ? 'bg-[#6366F1] text-white shadow-sm border border-[#6366F1]'
                              : isLocked
                              ? 'bg-[#111827]/70 text-[#64748B] border border-white/[0.04] hover:border-amber-400/30'
                              : 'bg-[#111827] text-[#94A3B8] hover:text-white border border-white/[0.08] hover:bg-[#151C2A]'
                          }`}
                        >
                          <span>{count}</span>
                          {isLocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Analysis depth */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-[#F8FAFC] uppercase tracking-wider">
                      Analysis depth
                    </label>
                    {!isPaid && (
                      <span className="text-[10px] text-amber-400 font-medium">Deep requires Creator</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Quick', 'Standard', 'Deep'] as AnalysisDepth[]).map((depth) => {
                      const isLocked = !isPaid && depth === 'Deep';
                      return (
                        <button
                          key={depth}
                          type="button"
                          onClick={() => handleSelectDepth(depth)}
                          className={`relative py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            settings.depth === depth
                              ? 'bg-[#6366F1] text-white shadow-sm border border-[#6366F1]'
                              : isLocked
                              ? 'bg-[#111827]/70 text-[#64748B] border border-white/[0.04] hover:border-amber-400/30'
                              : 'bg-[#111827] text-[#94A3B8] hover:text-white border border-white/[0.08] hover:bg-[#151C2A]'
                          }`}
                        >
                          <span>{depth}</span>
                          {isLocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Helper text */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] pt-1">
                <span className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <Zap className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                  Higher sample count & deep reasoning unlocks multi-vector pattern synthesis.
                </span>
                {!isPro && (
                  <button
                    type="button"
                    onClick={() => openPricingModal('pro')}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 transition-colors"
                  >
                    Unlock All Pro Depths ⚡
                  </button>
                )}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

