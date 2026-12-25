import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Sparkles,
  Calendar,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Receipt,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { authFetch } from '../utils/authFetch';

interface BillingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BillingModal: React.FC<BillingModalProps> = ({ isOpen, onClose }) => {
  const {
    subscription,
    creditPacks,
    openPricingModal,
    cancelSubscription,
    resumeSubscription,
    addCredits,
    openCustomerPortal,
    verifyLicense,
    isLoading,
    isVerifyingLicense,
  } = useSubscription();

  const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'topup'>('overview');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [receiptHtml, setReceiptHtml] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  if (!isOpen || !subscription) return null;

  const currentTier = subscription.tier;
  const credits = subscription.credits;
  const invoices = subscription.invoices || [];

  const handleConfirmCancel = async () => {
    setErrorMessage(null);
    setConfirmingCancel(false);
    const ok = await cancelSubscription();
    if (ok) {
      setStatusMessage('Your subscription will cancel at the end of the billing period.');
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setErrorMessage('Could not update renewal status right now.');
    }
  };

  const handleResume = async () => {
    setErrorMessage(null);
    const ok = await resumeSubscription();
    if (ok) {
      setStatusMessage('Your subscription auto-renewal has been resumed.');
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setErrorMessage('Could not resume subscription right now.');
    }
  };

  const handleAddCredits = async (packId: string) => {
    setErrorMessage(null);
    setCheckoutUrl(null);
    const result = await addCredits(packId);
    if (result.success && result.checkoutUrl) {
      setCheckoutUrl(result.checkoutUrl);
      setStatusMessage('Whop checkout ready. Redirecting...');
      try {
        window.location.assign(result.checkoutUrl);
      } catch {
        // Fallback link rendered in status banner
      }
      return;
    }
    if (result.success) {
      setStatusMessage(result.message || 'Credit pack added successfully!');
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setErrorMessage(
        result.message || 'Credit pack checkout requires Whop plan configuration.'
      );
    }
  };

  const handleOpenPortal = async () => {
    setErrorMessage(null);
    setCheckoutUrl(null);
    const result = await openCustomerPortal();
    if (result.success && result.checkoutUrl) {
      setCheckoutUrl(result.checkoutUrl);
      setStatusMessage('Opening Whop membership hub...');
      try {
        window.location.assign(result.checkoutUrl);
      } catch {
        // Fallback link displayed below
      }
    } else {
      setErrorMessage(result.message || 'Whop billing management is unavailable for this account yet.');
    }
  };

  const handleRefreshSubscription = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const verified = await verifyLicense();
    if (verified.valid) {
      setStatusMessage(verified.message);
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setErrorMessage(verified.message);
    }
  };

  const handleViewReceipt = async (invoiceId: string) => {
    setErrorMessage(null);
    setLoadingReceiptId(invoiceId);
    try {
      const res = await authFetch(`/api/billing/invoice/${encodeURIComponent(invoiceId)}/receipt`);
      if (!res.ok) {
        throw new Error(`Failed to load receipt (${res.status})`);
      }
      const html = await res.text();
      setReceiptHtml(html);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to load printable receipt.');
    } finally {
      setLoadingReceiptId(null);
    }
  };

  const formattedPeriodEnd = new Date(subscription.currentPeriodEnd).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const paymentMethodTitle = subscription.paymentMethod
    ? `${subscription.paymentMethod.brand} ending in ${subscription.paymentMethod.last4}`
    : subscription.paymentProvider === 'vip'
    ? 'VIP Complimentary Account'
    : subscription.paymentProvider === 'gift'
    ? 'Complimentary Gift Access Pass'
    : subscription.paymentProvider === 'whop'
    ? 'Managed via Whop'
    : 'Free Plan — No card on file';

  const paymentMethodSubtitle = subscription.paymentMethod
    ? `Expires ${subscription.paymentMethod.expMonth}/${subscription.paymentMethod.expYear}`
    : subscription.paymentProvider === 'gift'
    ? 'Complimentary access granted by ChannelDNA owner — no billing or card required'
    : subscription.paymentProvider === 'whop'
    ? 'Global billing, receipts & card updates handled securely by Whop'
    : 'Upgrade anytime with Whop global checkout';

  return (
    <div
      id="billing-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        id="billing-modal-container"
        className="relative w-full max-w-3xl bg-[#080B12] border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-8 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/20 text-[#818CF8]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#F8FAFC]">Billing &amp; Subscriptions</h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Manage your ChannelDNA plan, credits, and Whop billing history.
              </p>
            </div>
          </div>

          <button
            id="btn-close-billing-modal"
            type="button"
            onClick={onClose}
            aria-label="Close billing modal"
            className="p-2 text-[#94A3B8] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 sm:px-8 pt-4 flex items-center gap-2 border-b border-white/[0.06] overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            Subscription &amp; Credits
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('topup')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'topup'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            Credit Top-Ups
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'invoices'
                ? 'border-[#6366F1] text-white'
                : 'border-transparent text-[#94A3B8] hover:text-white'
            }`}
          >
            <span>Invoices &amp; Receipts</span>
            {invoices.length > 0 && (
              <span className="text-[11px] text-[#94A3B8] tabular-nums">({invoices.length})</span>
            )}
          </button>
        </div>

        {/* Status & Error Messages */}
        {statusMessage && (
          <div className="mx-6 sm:mx-8 mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
            {checkoutUrl && (
              <a
                href={checkoutUrl}
                target="_top"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold"
              >
                <span>Open Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
        {errorMessage && (
          <div className="mx-6 sm:mx-8 mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="p-6 sm:p-8 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Current Plan Card */}
              <div className="p-5 rounded-2xl bg-[#0D111A] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-[#94A3B8]">
                    Current Plan · {currentTier.toUpperCase()}
                  </span>

                  <h3 className="text-xl font-bold text-white">
                    {currentTier === 'pro'
                      ? 'Pro Plan ($14.99/mo)'
                      : currentTier === 'creator'
                      ? 'Creator Plan ($7.99/mo)'
                      : 'Free Plan ($0/mo)'}
                  </h3>

                  <p className="text-xs text-[#94A3B8] flex items-center gap-1.5 pt-1">
                    <Calendar className="w-3.5 h-3.5 text-[#6366F1]" />
                    {subscription.cancelAtPeriodEnd ? (
                      <span className="text-amber-400 font-semibold">
                        Cancels on {formattedPeriodEnd}
                      </span>
                    ) : (
                      <span>Current cycle through {formattedPeriodEnd}</span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isVerifyingLicense || isLoading}
                    onClick={handleRefreshSubscription}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6366F1]/15 hover:bg-[#6366F1]/25 text-[#A5B4FC] border border-[#6366F1]/30 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isVerifyingLicense ? 'animate-spin' : ''}`} />
                    <span>Refresh Subscription</span>
                  </button>

                  {currentTier === 'free' ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openPricingModal('creator');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#4F46E5] hover:to-[#7C3AED] text-white shadow-md transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Upgrade Plan</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          openPricingModal();
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-white transition-all cursor-pointer whitespace-nowrap"
                      >
                        Change Plan
                      </button>

                      {subscription.cancelAtPeriodEnd ? (
                        <button
                          type="button"
                          onClick={handleResume}
                          disabled={isLoading}
                          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 transition-all cursor-pointer whitespace-nowrap"
                        >
                          Resume Renewal
                        </button>
                      ) : confirmingCancel ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleConfirmCancel}
                            disabled={isLoading}
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30 transition-all cursor-pointer whitespace-nowrap"
                          >
                            Confirm Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingCancel(false)}
                            className="px-2.5 py-2 rounded-xl text-xs font-medium text-[#94A3B8] hover:text-white transition-all cursor-pointer whitespace-nowrap"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingCancel(true)}
                          disabled={isLoading}
                          className="px-3 py-2 rounded-xl text-xs font-medium text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Usage & Limits Breakdown */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-[#F8FAFC] uppercase tracking-wider">
                  Usage &amp; Credit Balances
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Channel Analyses */}
                  <div className="p-4 rounded-xl bg-[#0D111A] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">Channel Analyses</span>
                      <span className="font-bold text-white tabular-nums">
                        {`${credits.analysesRemaining} / ${credits.analysesTotal}`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#6366F1] rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(5, (credits.analysesRemaining / Math.max(1, credits.analysesTotal)) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] text-[#64748B] block">
                      {currentTier === 'free'
                        ? '3 analyses / mo'
                        : currentTier === 'creator'
                        ? '30 analyses / mo'
                        : '100 analyses / mo'}
                    </span>
                  </div>

                  {/* AI Analyst Messages */}
                  <div className="p-4 rounded-xl bg-[#0D111A] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">AI Analyst Chat</span>
                      <span className="font-bold text-white tabular-nums">
                        {currentTier === 'free'
                          ? `${Math.max(0, (credits.chatTurnsLimit || 10) - credits.chatTurnsToday)} / {credits.chatTurnsLimit || 10} daily`
                          : `${credits.chatTurnsThisMonth || 0} / ${credits.chatTurnsLimitMonth || (currentTier === 'pro' ? 2000 : 500)}`}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full"
                        style={{
                          width:
                            currentTier === 'free'
                              ? `${Math.max(5, (((credits.chatTurnsLimit || 10) - credits.chatTurnsToday) / (credits.chatTurnsLimit || 10)) * 100)}%`
                              : `${Math.min(100, Math.max(5, 100 - ((credits.chatTurnsThisMonth || 0) / (credits.chatTurnsLimitMonth || 500)) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] text-[#64748B] block">
                      {currentTier === 'free'
                        ? '10 messages / day (100/mo)'
                        : currentTier === 'creator'
                        ? '500 messages / mo'
                        : '2,000 messages / mo'}
                    </span>
                  </div>

                  {/* Video Sampling & Exports */}
                  <div className="p-4 rounded-xl bg-[#0D111A] border border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#94A3B8]">Sampling &amp; Exports</span>
                      <span className="font-bold text-white tabular-nums">
                        {currentTier === 'pro' ? '200-video' : currentTier === 'creator' ? '100-video' : '25-video'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: currentTier === 'pro' ? '100%' : currentTier === 'creator' ? '50%' : '20%' }}
                      />
                    </div>
                    <span className="text-[11px] text-[#64748B] block">
                      {currentTier === 'pro' ? 'Full exports + API' : currentTier === 'creator' ? 'Standard exports' : 'Basic exports'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Method */}
              <div className="p-4 rounded-xl bg-[#0D111A] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-white/[0.04] text-white shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-white">{paymentMethodTitle}</div>
                    <span className="text-[11px] text-[#64748B]">{paymentMethodSubtitle}</span>
                  </div>
                </div>
                {(subscription.customerId || subscription.subscriptionId || subscription.paymentProvider === 'whop') && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleOpenPortal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Manage on Whop</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </>
          )}

          {activeTab === 'topup' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white">Credit Top-Up Packs</h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Need extra analyses or chat credits without changing your monthly plan? Add one-time packs anytime via Whop Checkout.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {creditPacks.map((pack, index) => (
                  <div
                    key={pack.id}
                    className={`p-5 rounded-xl bg-[#0D111A] border flex flex-col justify-between ${
                      index === 1 ? 'border-[#6366F1]/50 shadow-lg' : 'border-white/[0.08]'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-semibold text-[#818CF8]">
                        {pack.badge}
                      </span>
                      <h5 className="text-lg font-extrabold text-white mt-1">{pack.title}</h5>
                      <p className="text-xs text-[#94A3B8] mt-1">{pack.description}</p>
                      <div className="text-2xl font-black text-white mt-4 tabular-nums">
                        ${pack.priceUsd.toFixed(2)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleAddCredits(pack.id)}
                      className={`mt-5 w-full py-2 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        index === 1
                          ? 'bg-[#6366F1] hover:bg-[#4F46E5] text-white'
                          : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                      }`}
                    >
                      Buy Pack (${pack.priceUsd.toFixed(2)})
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white">Billing History &amp; Receipts</h4>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  View and print receipts for memberships and top-up packs processed by Whop.
                </p>
              </div>

              {invoices.length === 0 ? (
                <div className="p-8 text-center bg-[#0D111A] rounded-xl border border-white/[0.06]">
                  <Receipt className="w-8 h-8 text-[#64748B] mx-auto mb-2 opacity-50" />
                  <p className="text-xs text-[#94A3B8]">No invoices generated yet.</p>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    Receipts appear here after upgrading or purchasing add-on credit packs.
                  </p>
                </div>
              ) : (
                <div className="border border-white/[0.08] rounded-xl overflow-hidden overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0D111A] text-[#94A3B8] border-b border-white/[0.08]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Invoice #</th>
                        <th className="py-3 px-4 font-semibold">Date</th>
                        <th className="py-3 px-4 font-semibold">Plan / Item</th>
                        <th className="py-3 px-4 font-semibold">Amount</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-white tabular-nums">{inv.number}</td>
                          <td className="py-3 px-4 text-[#94A3B8] tabular-nums">
                            {new Date(inv.date).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 text-[#CBD5E1] font-medium">{inv.planName}</td>
                          <td className="py-3 px-4 font-bold text-white tabular-nums">${inv.amount.toFixed(2)}</td>
                          <td className="py-3 px-4 text-emerald-400 font-semibold uppercase text-[11px]">
                            {inv.status}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              disabled={loadingReceiptId === inv.id}
                              onClick={() => handleViewReceipt(inv.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#818CF8] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <span>{loadingReceiptId === inv.id ? 'Loading...' : 'View Receipt'}</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Authenticated Printable Receipt Preview */}
      {receiptHtml && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setReceiptHtml(null)}
        >
          <div
            className="w-full max-w-2xl bg-[#0D111A] border border-white/15 rounded-2xl p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Invoice Receipt Preview</span>
              <button
                type="button"
                onClick={() => setReceiptHtml(null)}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#CBD5E1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              title="Invoice Receipt"
              srcDoc={receiptHtml}
              sandbox="allow-same-origin"
              className="w-full h-[65vh] bg-white rounded-xl border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
