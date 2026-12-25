import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Zap,
  Sparkles,
  Shield,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { useCloudSync } from '../context/CloudSyncContext';
import { SubscriptionTier } from '../types';
import { LegalTab } from './LegalModal';

const WHOP_CREATOR_CHECKOUT_URL = 'https://whop.com/checkout/plan_5DoNjac2aYnun';
const WHOP_PRO_CHECKOUT_URL = 'https://whop.com/checkout/plan_x4jXFG2ZCnxPr';

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTier?: SubscriptionTier | null;
  onOpenLegal?: (tab: LegalTab) => void;
  onRequireAuth?: () => void;
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  onOpenLegal,
  onRequireAuth,
}) => {
  const {
    subscription,
    plans,
    upgradePlan,
    verifyLicense,
    isLoading,
    isVerifyingLicense,
  } = useSubscription();
  const { user } = useCloudSync();
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [upgradeSuccessMessage, setUpgradeSuccessMessage] = useState<string | null>(null);
  const [upgradeErrorMessage, setUpgradeErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentTier = subscription?.tier || 'free';
  const creatorPrice = plans?.find((pl) => pl.id === 'creator')?.price?.month ?? 7.99;
  const proPrice = plans?.find((pl) => pl.id === 'pro')?.price?.month ?? 14.99;
  const fmt = (n: number) => `$${n.toFixed(2)}`;
  const isSignedInVerified = Boolean(user && user.emailVerified);
  const userEmailParam = user?.email ? `?email=${encodeURIComponent(user.email)}` : '';
  const creatorCheckoutHref = `${WHOP_CREATOR_CHECKOUT_URL}${userEmailParam}`;
  const proCheckoutHref = `${WHOP_PRO_CHECKOUT_URL}${userEmailParam}`;

  const handleSwitchToFree = async () => {
    if (currentTier === 'free') return;
    setUpgradeErrorMessage(null);
    setUpgradeSuccessMessage(null);

    if (!isSignedInVerified) {
      onClose();
      onRequireAuth?.();
      return;
    }

    const result = await upgradePlan('free', 'month');
    if (result.success) {
      setUpgradeSuccessMessage('Plan switched to Free.');
      setTimeout(() => {
        setUpgradeSuccessMessage(null);
        onClose();
      }, 1200);
    } else {
      setUpgradeErrorMessage(result.message || 'Unable to switch plan right now.');
    }
  };

  const handleVerifyCodeOrLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpgradeErrorMessage(null);
    setUpgradeSuccessMessage(null);
    const trimmed = promoCode.trim();
    if (!trimmed) return;

    if (!isSignedInVerified) {
      onClose();
      onRequireAuth?.();
      return;
    }

    const verified = await verifyLicense(trimmed);
    if (verified.valid) {
      setPromoCode('');
      setUpgradeSuccessMessage(verified.message);
      setTimeout(() => {
        setUpgradeSuccessMessage(null);
        onClose();
      }, 1500);
    } else {
      setUpgradeErrorMessage(verified.message);
    }
  };

  const handleRefreshSubscription = async () => {
    setUpgradeErrorMessage(null);
    setUpgradeSuccessMessage(null);

    if (!isSignedInVerified) {
      onClose();
      onRequireAuth?.();
      return;
    }

    const verified = await verifyLicense();
    if (verified.valid) {
      setUpgradeSuccessMessage(verified.message);
    } else {
      setUpgradeErrorMessage(verified.message);
    }
  };

  const faqs = [
    {
      q: 'How do channel analysis credits work?',
      a: 'Free includes 3 channel analyses/month plus unlimited 24-hour cached channel lookups. Creator includes 30 analyses/month, and Pro includes 100 analyses/month.',
    },
    {
      q: 'What are the AI analyst chat limits?',
      a: 'Free users receive 10 AI analyst messages/day (100/month). Creator subscribers get 500 messages/month, and Pro subscribers get 2,000 messages/month with priority response compute.',
    },
    {
      q: 'How does my plan unlock after paying on Whop?',
      a: 'Use the same email as your Google account during Whop checkout. Your plan unlocks automatically when you sign in, or click "Refresh Subscription" below — you can also paste your Whop membership ID into the license box.',
    },
    {
      q: 'Can I export blueprints and channel data?',
      a: 'Yes. Creator includes standard Markdown and JSON blueprint exports. Pro unlocks full exports including print-ready PDF presentation decks and Notion-ready structures.',
    },
    {
      q: 'Can I cancel or request a refund?',
      a: 'Yes. You can cancel anytime from Billing settings or your Whop Hub. First-time purchases with fewer than 3 fresh channel analyses within 7 days are eligible for a full refund under our Refund Policy.',
    },
  ];

  return (
    <div
      id="pricing-modal-overlay"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        id="pricing-modal-container"
        className="relative w-full max-w-5xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain bg-[#0A0A0B] border border-white/10 rounded-2xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="sticky top-0 z-20 bg-[#0A0A0B]/95 backdrop-blur px-6 sm:px-8 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-white/[0.06]">
          <div>
            <p className="text-xs font-semibold text-[#9BA3E8] mb-1">
              ChannelDNA Plans &amp; Pricing
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#FAFAFA] tracking-tight">
              Scale your YouTube reverse engineering.
            </h2>
            <p className="text-sm text-[#A8A8B0] mt-1">
              Choose the right tier for channel research, production blueprints, and AI tool integrations.
            </p>
          </div>

          <button
            id="btn-close-pricing-modal"
            type="button"
            onClick={onClose}
            aria-label="Close pricing modal"
            className="shrink-0 p-2 text-[#A8A8B0] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success & Notice Alert Banners */}
        {upgradeSuccessMessage && (
          <div className="mx-6 sm:mx-8 mt-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-3 text-emerald-400 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{upgradeSuccessMessage}</span>
          </div>
        )}
        {upgradeErrorMessage && (
          <div className="mx-6 sm:mx-8 mt-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center gap-3 text-amber-300 text-sm font-medium">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{upgradeErrorMessage}</span>
          </div>
        )}

        {/* Pricing Meta Strip */}
        <div className="px-6 sm:px-8 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#A8A8B0]">
          <span>
            Secure global checkout &amp; memberships powered by <strong className="text-[#E4E4E7]">Whop</strong>
          </span>
          <span>
            {user?.email
              ? `Checkout pre-fills ${user.email} for automatic activation`
              : 'Use your Google account email at checkout for instant activation'}
          </span>
        </div>

        {/* Pricing Cards Grid */}
        <div className="p-6 sm:px-8 sm:pb-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* 1. FREE */}
          <div
            id="plan-card-free"
            className={`relative flex flex-col justify-between p-6 rounded-2xl bg-[#101012] border transition-all ${
              currentTier === 'free'
                ? 'border-white/20 ring-1 ring-white/10'
                : 'border-white/[0.06] hover:border-white/10'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-[#FAFAFA]">Free</h3>
                {user && currentTier === 'free' && (
                  <span className="text-xs font-semibold text-white">Current Plan</span>
                )}
              </div>
              <p className="text-xs text-[#A8A8B0] min-h-[36px]">
                Essential channel reverse engineering for individual creators.
              </p>

              <div className="mt-5 mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-semibold text-[#FAFAFA] tabular-nums">$0</span>
                  <span className="text-xs text-[#8F8F98] font-medium">/ month</span>
                </div>
                <span className="text-xs text-[#8F8F98] block mt-1 min-h-[32px]">Free account · No card required</span>
              </div>

              <div className="space-y-2.5 border-t border-white/[0.06] pt-5 text-xs text-[#A8A8B0]">
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>3 channel analyses</strong> per month</span>
                </div>
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>10 AI analyst messages</strong> per day (100/month)</span>
                </div>
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Up to 25 sample videos per channel</span>
                </div>
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Unlimited 24h cached channel lookups</span>
                </div>
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Basic JSON Blueprint preview</span>
                </div>
                <div className="flex items-start gap-2 text-[#D4D4D8]">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Track 1 channel with outlier alerts</span>
                </div>
                <div className="flex items-start gap-2 text-[#8F8F98] opacity-60">
                  <X className="w-4 h-4 text-[#8F8F98] shrink-0 mt-0.5" />
                  <span>100-video sampling &amp; Deep Reasoning</span>
                </div>
                <div className="flex items-start gap-2 text-[#8F8F98] opacity-60">
                  <X className="w-4 h-4 text-[#8F8F98] shrink-0 mt-0.5" />
                  <span>Next-10-Videos pack &amp; MCP / REST API</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(user) && (currentTier === 'free' || isLoading)}
              onClick={() => {
                if (!user) {
                  onClose();
                  onRequireAuth?.();
                  return;
                }
                void handleSwitchToFree();
              }}
              className={`mt-6 w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                user && currentTier === 'free'
                  ? 'bg-white/[0.04] text-[#8F8F98] cursor-default border border-white/[0.04]'
                  : 'bg-white/[0.08] hover:bg-white/[0.12] text-white cursor-pointer'
              }`}
            >
              {!user ? 'Sign Up Free — No Card Required' : currentTier === 'free' ? 'Active Plan' : 'Switch to Free'}
            </button>
          </div>

          {/* 2. CREATOR */}
          <div
            id="plan-card-creator"
            className={`relative flex flex-col justify-between p-6 rounded-2xl bg-[#141416] border transition-all ${
              currentTier === 'creator'
                ? 'border-[#5E6AD2]'
                : 'border-white/[0.1] hover:border-[#5E6AD2] shadow-[0_10px_30px_rgba(0,0,0,0.5)]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white flex items-center gap-1.5">
                  <span>Creator</span>
                  
                </h3>
                <span className="text-xs font-semibold text-[#9BA3E8]">
                  {currentTier === 'creator' ? 'Current Plan' : 'Most Popular'}
                </span>
              </div>
              <p className="text-xs text-[#A8A8B0] min-h-[36px]">
                Affordable channel research and deep insights for growing creators.
              </p>

              <div className="mt-5 mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-semibold text-white tabular-nums">{fmt(creatorPrice)}</span>
                  <span className="text-xs text-[#A8A8B0] font-medium">/ month</span>
                </div>
                <span className="text-xs text-[#9BA3E8] font-semibold block mt-1 tabular-nums min-h-[32px]">
                  Billed monthly via Whop · Cancel anytime · No annual plan currently offered
                </span>
              </div>

              <div className="space-y-2.5 border-t border-white/[0.08] pt-5 text-xs text-[#D4D4D8]">
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>30 channel analyses</strong> per month</span>
                </div>
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>100-video sampling</strong></span>
                </div>
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>500 AI analyst messages</strong> per month</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Advanced channel insights &amp; Deep Reasoning</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Standard exports (Markdown, JSON &amp; Blueprint)</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>5-Frame Visual Evidence Vision breakdown</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Track 5 channels · Next-10 pack 5/day</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Model Context Protocol (MCP) &amp; REST API</span>
                </div>
              </div>
            </div>

            {currentTier === 'creator' ? (
              <button
                id="btn-upgrade-creator"
                type="button"
                disabled
                className="mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold bg-white/[0.08] text-[#A8A8B0] border border-white/10 cursor-default whitespace-nowrap"
              >
                Active Plan
              </button>
            ) : (
              <a
                id="btn-upgrade-creator"
                href={creatorCheckoutHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-[#5E6AD2] hover:bg-[#4C58B8] text-white whitespace-nowrap"
              >
                <span>Get Creator ({fmt(creatorPrice)}/mo)</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>

          {/* 3. PRO */}
          <div
            id="plan-card-pro"
            className={`relative flex flex-col justify-between p-6 rounded-2xl bg-[#101012] border transition-all ${
              currentTier === 'pro'
                ? 'border-[#5E6AD2] ring-1 ring-[#5E6AD2]/50'
                : 'border-white/[0.06] hover:border-white/[0.1]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-[#FAFAFA] flex items-center gap-1.5">
                  <span>Pro</span>
                  <Sparkles className="w-4 h-4 text-[#9BA3E8]" />
                </h3>
                {currentTier === 'pro' && (
                  <span className="text-xs font-semibold text-[#9BA3E8]">Current Plan</span>
                )}
              </div>
              <p className="text-xs text-[#A8A8B0] min-h-[36px]">
                Maximum data depth, 200-video sweeps, and high-volume automation.
              </p>

              <div className="mt-5 mb-6">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl sm:text-4xl font-semibold text-[#FAFAFA] tabular-nums">{fmt(proPrice)}</span>
                  <span className="text-xs text-[#8F8F98] font-medium">/ month</span>
                </div>
                <span className="text-xs text-[#9BA3E8] font-semibold block mt-1 tabular-nums min-h-[32px]">
                  Billed monthly via Whop · Cancel anytime · No annual plan currently offered
                </span>
              </div>

              <div className="space-y-2.5 border-t border-white/[0.06] pt-5 text-xs text-[#D4D4D8]">
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>100 channel analyses</strong> per month</span>
                </div>
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>200-video sampling</strong></span>
                </div>
                <div className="flex items-start gap-2 font-semibold text-white">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>2,000 AI analyst messages</strong> per month</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Advanced insights &amp; Multi-Vector Reasoning</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Full exports (Markdown, PDF, Notion, JSON)</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Higher API/automation limits (10k req/mo)</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>10-Frame Visual Evidence Vision analysis</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Track 20 channels · Next-10 pack 20/day</span>
                </div>
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Priority AI compute queue &amp; Webhook alerts</span>
                </div>
              </div>
            </div>

            {currentTier === 'pro' ? (
              <button
                id="btn-upgrade-pro"
                type="button"
                disabled
                className="mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold bg-white/[0.08] text-[#A8A8B0] border border-white/10 cursor-default whitespace-nowrap"
              >
                Active Plan
              </button>
            ) : (
              <a
                id="btn-upgrade-pro"
                href={proCheckoutHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.14] text-white whitespace-nowrap"
              >
                <span>Get Pro ({fmt(proPrice)}/mo)</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            )}
          </div>
        </div>

        {/* Whop License / VIP Code Verification + Refresh Subscription Footer */}
        <div className="px-6 sm:px-8 pb-6 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 border-t border-white/[0.06] pt-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <form onSubmit={handleVerifyCodeOrLicense} className="flex items-center gap-2 flex-1 sm:flex-initial">
              <input
                id="input-whop-license-code"
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="License key or gift pass"
                className="flex-1 sm:w-80 px-3.5 py-2.5 bg-[#141416] text-xs text-white placeholder:text-[#8F8F98] rounded-lg border border-white/[0.14] focus:border-[#5E6AD2] focus:outline-none font-mono"
              />
              <button
                id="btn-verify-license-code"
                type="submit"
                disabled={isVerifyingLicense || isLoading}
                className="px-3.5 py-2 text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
              >
                {isVerifyingLicense ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <span>Verify</span>
                )}
              </button>
            </form>

            <button
              id="btn-refresh-subscription"
              type="button"
              disabled={isVerifyingLicense || isLoading}
              onClick={handleRefreshSubscription}
              className="px-3.5 py-2 text-xs font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-[#A5B4FC] border border-white/[0.1] rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isVerifyingLicense ? 'animate-spin' : ''}`} />
              <span>Refresh Subscription</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A8A8B0]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal?.('refund');
              }}
              className="flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>7-day refund policy</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal?.('terms');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <span>Cancel anytime</span>
          </div>
        </div>

        {/* FAQ Accordion */}
        <div className="px-6 sm:px-8 pb-8 border-t border-white/[0.06] pt-6 bg-[#0E0E10]">
          <h4 className="text-sm font-bold text-[#FAFAFA] mb-4 flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#9BA3E8]" />
            Frequently Asked Questions
          </h4>
          <div className="space-y-2">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="border border-white/[0.06] rounded-xl bg-[#101012] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-semibold text-[#FAFAFA] hover:bg-white/[0.02] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {activeFaq === idx ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[#A8A8B0]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[#A8A8B0]" />
                  )}
                </button>
                {activeFaq === idx && (
                  <div className="px-4 pb-3 text-xs text-[#A8A8B0] leading-relaxed border-t border-white/[0.04] pt-2">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
