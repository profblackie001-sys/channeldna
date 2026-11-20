import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Gift,
  ShieldCheck,
  Sparkles,
  Crown,
  Clock,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  StickyNote,
  RefreshCw,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useCloudSync } from '../context/CloudSyncContext';
import { authFetch } from '../utils/authFetch';
import {
  GiftDuration,
  GiftTier,
  SignedGiftPass,
  formatGiftExpiryLabel,
  isGiftPassExpired,
  isSuperAdminEmail,
} from '../utils/giftPass';

interface AdminGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface StoredGiftPassRow extends SignedGiftPass {
  grantedByUid: string;
  updatedAtMs: number;
}

const DURATION_OPTIONS: Array<{ value: GiftDuration; label: string; hint: string }> = [
  { value: '7d', label: '7 Days', hint: '1-week trial pass' },
  { value: '30d', label: '30 Days', hint: 'Full month access' },
  { value: 'lifetime', label: 'Lifetime', hint: 'Never expires' },
];

export const AdminGiftModal: React.FC<AdminGiftModalProps> = ({ isOpen, onClose }) => {
  const { user } = useCloudSync();
  const isOwner = Boolean(user?.emailVerified && isSuperAdminEmail(user?.email));

  const [recipientEmail, setRecipientEmail] = useState('');
  const [tier, setTier] = useState<GiftTier>('pro');
  const [duration, setDuration] = useState<GiftDuration>('30d');
  const [note, setNote] = useState('');

  const [passes, setPasses] = useState<StoredGiftPassRow[]>([]);
  const [isLoadingPasses, setIsLoadingPasses] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [revokingKey, setRevokingKey] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !isOwner || !user?.uid) return;

    setIsLoadingPasses(true);
    setErrorBanner(null);

    const q = query(
      collection(db, 'giftPasses'),
      where('grantedByUid', '==', user.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const rows: StoredGiftPassRow[] = snapshot.docs.map((snap) => {
          const d = snap.data();
          const updatedAtMs =
            typeof d?.updatedAt?.toMillis === 'function'
              ? d.updatedAt.toMillis()
              : Date.now();
          return {
            passKey: String(d.passKey || snap.id),
            passId: String(d.passId || ''),
            recipientEmail: String(d.recipientEmail || ''),
            tier: d.tier === 'pro' ? 'pro' : 'creator',
            duration:
              d.duration === '7d' || d.duration === '30d' || d.duration === 'lifetime'
                ? d.duration
                : '30d',
            expiresAtIso: typeof d.expiresAtIso === 'string' ? d.expiresAtIso : '',
            signature: String(d.signature || ''),
            note: typeof d.note === 'string' ? d.note : '',
            grantedByUid: String(d.grantedByUid || user.uid),
            updatedAtMs,
          };
        });
        rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setPasses(rows);
        setIsLoadingPasses(false);
      },
      (err) => {
        console.warn('[AdminGiftModal] Firestore listener error:', err);
        setErrorBanner(err?.message || 'Unable to load gifted passes from cloud storage.');
        setIsLoadingPasses(false);
      }
    );

    return () => unsubscribe();
  }, [isOpen, isOwner, user?.uid]);

  const activeCount = useMemo(
    () => passes.filter((p) => !isGiftPassExpired(p)).length,
    [passes]
  );

  if (!isOpen || !isOwner || !user) return null;

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setStatusBanner(null);

    const cleanEmail = recipientEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorBanner('Enter a valid Google email address for the recipient.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Ask server to mint an HMAC-SHA256 signed pass & immediately hydrate server memory
      const res = await authFetch('/api/admin/gift-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          tier,
          duration,
          note: note.trim().slice(0, 200),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.pass) {
        throw new Error(data?.error || 'Could not issue gift access pass.');
      }

      const signedPass: SignedGiftPass = data.pass;
      const cleanNote = (signedPass.note || '').slice(0, 200);

      // 2. Persist signed pass in Firestore so it survives Render cold restarts/sleeps
      const passRef = doc(db, 'giftPasses', signedPass.passKey);
      const existingSnap = await getDoc(passRef);
      if (existingSnap.exists()) {
        await updateDoc(passRef, {
          passId: signedPass.passId,
          tier: signedPass.tier,
          duration: signedPass.duration,
          expiresAtIso: signedPass.expiresAtIso,
          signature: signedPass.signature,
          note: cleanNote,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(passRef, {
          passKey: signedPass.passKey,
          passId: signedPass.passId,
          recipientEmail: signedPass.recipientEmail,
          tier: signedPass.tier,
          duration: signedPass.duration,
          expiresAtIso: signedPass.expiresAtIso,
          signature: signedPass.signature,
          note: cleanNote,
          grantedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setRecipientEmail('');
      setNote('');
      setStatusBanner(
        `Granted ${signedPass.tier.toUpperCase()} (${
          duration === 'lifetime' ? 'Lifetime' : duration === '7d' ? '7 Days' : '30 Days'
        }) to ${signedPass.recipientEmail}. They can sign in with Google right away.`
      );
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to grant complimentary access.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async (pass: StoredGiftPassRow) => {
    setErrorBanner(null);
    setStatusBanner(null);
    setRevokingKey(pass.passKey);
    try {
      // 1. Revoke on server immediately
      await authFetch('/api/admin/gift-access', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: pass.recipientEmail,
          passId: pass.passId,
        }),
      });

      // 2. Delete Firestore record so it can never be re-activated after a server restart
      await deleteDoc(doc(db, 'giftPasses', pass.passKey));

      setStatusBanner(`Revoked free access for ${pass.recipientEmail}.`);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not revoke gift pass right now.');
    } finally {
      setRevokingKey(null);
    }
  };

  return (
    <div
      id="admin-gift-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
      onClick={onClose}
    >
      <div
        id="admin-gift-modal-container"
        className="relative w-full max-w-2xl bg-[#080B12] border border-white/10 rounded-2xl shadow-2xl overflow-hidden my-8 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 flex items-center justify-between border-b border-white/[0.08] bg-[#0D111A]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#F8FAFC]">Owner Gift Access</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" />
                  Owner Only
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Grant or revoke free Creator &amp; Pro access by Google email. Persists across server restarts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gift Access panel"
            className="p-2 text-[#94A3B8] hover:text-white bg-white/[0.04] hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Status / Error Feedback */}
          {statusBanner && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusBanner}</span>
            </div>
          )}
          {errorBanner && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorBanner}</span>
            </div>
          )}

          {/* Grant Form */}
          <form onSubmit={handleGrant} className="space-y-4 bg-[#0D111A] border border-white/[0.08] rounded-xl p-4 sm:p-5">
            <div>
              <label htmlFor="gift-recipient-email" className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                Recipient Google Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="gift-recipient-email"
                  type="email"
                  required
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="friend@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-[#080B12] border border-white/[0.12] focus:border-[#6366F1] rounded-xl text-sm text-white placeholder-[#475569] outline-none transition-colors"
                />
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                They must sign in with this exact Google email — no Whop checkout or credit card needed.
              </p>
            </div>

            {/* Tier Selector */}
            <div>
              <span className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                Plan Tier
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTier('creator')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    tier === 'creator'
                      ? 'bg-[#6366F1]/15 border-[#6366F1] text-white'
                      : 'bg-[#080B12] border-white/[0.08] text-[#94A3B8] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#818CF8]" />
                      Creator
                    </span>
                    <span className="text-[10px] font-mono text-[#94A3B8]">$7.99 value</span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1">
                    30 analyses/mo • 100 videos • Deep AI
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTier('pro')}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    tier === 'pro'
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#080B12] border-white/[0.08] text-[#94A3B8] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      Pro
                    </span>
                    <span className="text-[10px] font-mono text-[#94A3B8]">$14.99 value</span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1">
                    100 analyses/mo • 200 videos • Full export
                  </p>
                </button>
              </div>
            </div>

            {/* Duration Selector */}
            <div>
              <span className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                Access Duration
              </span>
              <div className="grid grid-cols-3 gap-2">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDuration(opt.value)}
                    className={`px-3 py-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      duration === opt.value
                        ? 'bg-[#151C2A] border-[#6366F1] text-white'
                        : 'bg-[#080B12] border-white/[0.08] text-[#94A3B8] hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[10px] text-[#64748B] mt-0.5">{opt.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Note */}
            <div>
              <label htmlFor="gift-note" className="block text-xs font-semibold text-[#E2E8F0] mb-1.5">
                Private Note <span className="text-[#64748B] font-normal">(optional)</span>
              </label>
              <div className="relative">
                <StickyNote className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="gift-note"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Beta tester, YouTube creator friend, promo partner"
                  className="w-full pl-10 pr-3.5 py-2 bg-[#080B12] border border-white/[0.12] focus:border-[#6366F1] rounded-xl text-xs text-white placeholder-[#475569] outline-none transition-colors"
                />
              </div>
            </div>

            <button
              id="btn-grant-gift-access"
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#4F46E5] hover:to-[#7C3AED] disabled:opacity-60 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-indigo-500/20"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Granting Access...</span>
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4" />
                  <span>
                    Grant Free {tier === 'pro' ? 'Pro' : 'Creator'} Access
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Granted Passes List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
                Active &amp; Granted Passes ({activeCount} active / {passes.length} total)
              </h3>
              {isLoadingPasses && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Syncing...
                </span>
              )}
            </div>

            {passes.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#0D111A]/60 border border-dashed border-white/[0.1]">
                <Gift className="w-6 h-6 text-[#475569] mx-auto mb-2" />
                <p className="text-xs font-medium text-[#94A3B8]">No gift passes granted yet.</p>
                <p className="text-[11px] text-[#64748B] mt-1">
                  Enter someone&apos;s Google email above to unlock Creator or Pro for them instantly.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {passes.map((pass) => {
                  const expired = isGiftPassExpired(pass);
                  const isRevoking = revokingKey === pass.passKey;
                  return (
                    <div
                      key={pass.passKey}
                      className="p-3.5 rounded-xl bg-[#0D111A] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#F8FAFC] truncate">
                            {pass.recipientEmail}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                              pass.tier === 'pro'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-[#6366F1]/20 text-[#A5B4FC] border border-[#6366F1]/30'
                            }`}
                          >
                            {pass.tier}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              expired
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {expired ? 'Expired' : 'Active'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#64748B]" />
                            {formatGiftExpiryLabel(pass.expiresAtIso, pass.duration)}
                          </span>
                          {pass.note && (
                            <span className="text-[#64748B] truncate max-w-[260px]">
                              • {pass.note}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isRevoking}
                        onClick={() => void handleRevoke(pass)}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isRevoking ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isRevoking ? 'Revoking...' : 'Revoke'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
