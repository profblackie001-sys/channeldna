import React, { useEffect, useState } from 'react';
import { X, FileText, ShieldCheck, RefreshCw, Mail } from 'lucide-react';

export type LegalTab = 'terms' | 'privacy' | 'refund';

interface LegalModalProps {
  isOpen: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  initialTab = 'terms',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      id="legal-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        id="legal-modal-container"
        className="relative w-full max-w-3xl bg-[#080B12] border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-8 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between border-b border-white/[0.08]">
          <div>
            <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tight">
              ChannelDNA Legal &amp; Billing Policies
            </h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Last updated December 2026 · Support contact: profblackie001@gmail.com
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal policies modal"
            className="p-2 text-[#94A3B8] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 sm:px-8 pt-3 flex items-center gap-2 border-b border-white/[0.08] overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'terms'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Terms of Service</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'privacy'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('refund')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'refund'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refund Policy</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 max-h-[68vh] overflow-y-auto space-y-5 text-sm leading-relaxed text-[#CBD5E1]">
          {activeTab === 'terms' && (
            <>
              <div>
                <h3 className="text-base font-bold text-white mb-2">1. Service Description</h3>
                <p className="text-[#94A3B8]">
                  ChannelDNA provides digital software-as-a-service (SaaS) analytics tools for creators,
                  strategists, and media teams to research public YouTube channels, identify content patterns,
                  generate production blueprints, and connect via REST or Model Context Protocol (MCP) endpoints.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">2. Accounts &amp; Plans</h3>
                <p className="text-[#94A3B8]">
                  Users sign in with a verified email or Google account. Free accounts receive 3 fresh channel
                  analyses per month, 10 AI analyst messages per day (100 per month), and unlimited lookups of
                  24-hour cached analyses. Paid subscriptions are billed monthly through Whop (Creator at
                  $7.99/month; Pro at $14.99/month; no annual plan is currently offered). On-demand credit
                  top-up packs expand monthly quotas, sampling depth, and API access.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">3. Billing &amp; Checkout Processing</h3>
                <p className="text-[#94A3B8]">
                  Online payments, memberships, invoicing, and applicable sales taxes are processed securely
                  through Whop. Subscriptions automatically renew at the end of each monthly billing
                  period unless cancelled before the renewal date from ChannelDNA Billing settings or your Whop Hub.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">4. Acceptable Use</h3>
                <p className="text-[#94A3B8]">
                  You agree not to abuse API rate limits, circumvent usage quotas, redistribute raw scraped datasets,
                  or use ChannelDNA outputs for unlawful activity. Output blueprints and AI research summaries are
                  advisory tools for creating your own original content.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">5. No Affiliation</h3>
                <p className="text-[#94A3B8]">
                  ChannelDNA is an independent tool and is not affiliated with, endorsed by, or sponsored by
                  YouTube or Google. YouTube is a trademark of Google LLC.
                </p>
              </div>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <div>
                <h3 className="text-base font-bold text-white mb-2">1. Information We Collect</h3>
                <p className="text-[#94A3B8]">
                  When you sign in via Firebase Authentication, we store your account UID, verified email address,
                  and display profile solely to manage workspace authentication, subscription entitlements, and
                  saved channel analyses or blueprints.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">2. Public Channel Metadata &amp; AI Processing</h3>
                <p className="text-[#94A3B8]">
                  ChannelDNA queries publicly available YouTube metadata (including through the YouTube Data API)
                  and user-submitted screenshots strictly to compute requested reports. Account and workspace
                  data are stored using Firebase Authentication and Cloud Firestore. To generate reports and chat
                  responses, relevant channel metadata, prompts, and screenshots may be processed by AI providers
                  including Google Gemini, OpenRouter, and xKiro. Shared channel reports (containing public
                  channel metadata only, with zero personal user data) may be cached for up to 24 hours to
                  improve speed for all users.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">3. Payment Security</h3>
                <p className="text-[#94A3B8]">
                  All card, wallet, and local payment details are collected directly on Whop hosted
                  checkout pages. ChannelDNA never touches, processes, or stores raw credit card numbers or
                  banking credentials on its servers.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">4. Data Retention &amp; Deletion</h3>
                <p className="text-[#94A3B8]">
                  You may delete individual saved analyses, blueprints, and research skills from your workspace at
                  any time, or request full account deletion by emailing profblackie001@gmail.com. We never sell
                  user personal data to third parties.
                </p>
              </div>
            </>
          )}

          {activeTab === 'refund' && (
            <>
              <div>
                <h3 className="text-base font-bold text-white mb-2">1. Subscription Cancellation</h3>
                <p className="text-[#94A3B8]">
                  You can cancel any Creator or Pro subscription at any time from the Billing modal or your Whop
                  Hub. Cancellation stops future renewals immediately while keeping your paid features active
                  through the end of your current paid billing cycle.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">2. 7-Day Eligibility for Full Refunds</h3>
                <p className="text-[#94A3B8]">
                  First-time Creator or Pro subscribers are eligible for a full refund within 7 calendar days of
                  their initial purchase provided fewer than 3 fresh channel analyses have been executed during
                  that billing period.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">3. One-Time Credit Top-Ups &amp; Service Errors</h3>
                <p className="text-[#94A3B8]">
                  Unused on-demand credit packs (+10 analyses, +30 analyses, +500 chat messages) may be refunded
                  within 7 days of purchase if no credits from the pack have been consumed. Duplicate charges or
                  verified platform outages preventing service delivery are always refunded in full regardless of
                  usage window.
                </p>
              </div>

              <div>
                <h3 className="text-base font-bold text-white mb-2">4. How to Request a Refund</h3>
                <p className="text-[#94A3B8]">
                  Send your account email and receipt number or Whop payment ID to profblackie001@gmail.com.
                  Approved refunds are issued back to the original payment method through Whop within
                  5–10 business days depending on your bank or card issuer.
                </p>
              </div>
            </>
          )}

          <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#94A3B8]">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#818CF8]" />
              <span>Support contact for billing and privacy inquiries: profblackie001@gmail.com</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
