import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  UserSubscriptionState,
  SubscriptionPlan,
  SubscriptionTier,
  BillingInterval,
  CreditPackOption,
} from '../types';
import { db, toValidDocId } from '../firebase';
import { useCloudSync } from './CloudSyncContext';
import { authFetch } from '../utils/authFetch';

interface CheckoutActionResult {
  success: boolean;
  message?: string;
  checkoutUrl?: string;
}

export interface VerifyLicenseActionResult {
  valid: boolean;
  plan?: 'creator' | 'pro';
  status?: string;
  message: string;
}

interface SubscriptionContextType {
  subscription: UserSubscriptionState | null;
  plans: SubscriptionPlan[];
  creditPacks: CreditPackOption[];
  whopConfigured: boolean;
  isLoading: boolean;
  isVerifyingLicense: boolean;
  isPricingModalOpen: boolean;
  isBillingModalOpen: boolean;
  selectedPlanForCheckout: SubscriptionTier | null;
  openPricingModal: (tier?: SubscriptionTier) => void;
  closePricingModal: () => void;
  openBillingModal: () => void;
  closeBillingModal: () => void;
  upgradePlan: (
    tier: SubscriptionTier,
    interval: BillingInterval,
    paymentMethod?: any
  ) => Promise<{ success: boolean; message?: string }>;
  checkoutWhop: (tier: SubscriptionTier, interval: BillingInterval) => Promise<CheckoutActionResult>;
  checkoutCreditPack: (packType: CreditPackOption['id']) => Promise<CheckoutActionResult>;
  verifyLicense: (licenseKey?: string) => Promise<VerifyLicenseActionResult>;
  verifyWhopCheckout: (params: {
    membershipId?: string;
    subscriptionId?: string;
    paymentId?: string;
    receiptId?: string;
    kind?: string;
    packType?: string;
  }) => Promise<{ verified: boolean; message: string }>;
  openCustomerPortal: () => Promise<CheckoutActionResult>;
  cancelSubscription: () => Promise<boolean>;
  resumeSubscription: () => Promise<boolean>;
  addCredits: (packType: string) => Promise<CheckoutActionResult>;
  refreshSubscription: () => Promise<void>;
  recordFreshAnalysisUsage: () => Promise<void>;
  recordChatTurnUsage: () => Promise<void>;
  isPaid: boolean;
  isCreator: boolean;
  isPro: boolean;
  isAgency: boolean;
  analysesLeft: number;
  canAnalyze: boolean;
  canUseDeep: boolean;
  canExportFullBlueprint: boolean;
  canUseMcpApi: boolean;
  maxVideoCount: number;
}

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

const VIP_EMAILS = new Set(['profblackie001@gmail.com', 'boyhome126@gmail.com']);

const DEFAULT_CREDIT_PACKS: CreditPackOption[] = [
  {
    id: 'analyses_10',
    badge: 'Analysis Boost',
    title: '+10 Channel Analyses',
    description: 'Add 10 full channel analyses with no expiration date.',
    priceUsd: 3.99,
    analysesAdded: 10,
    chatAdded: 0,
  },
  {
    id: 'analyses_30',
    badge: 'Power Creator',
    title: '+30 Channel Analyses',
    description: 'Best value for multi-channel research and competitor deep-dives.',
    priceUsd: 8.99,
    analysesAdded: 30,
    chatAdded: 0,
  },
  {
    id: 'chat_500',
    badge: 'Chat Pack',
    title: '+500 Chat Messages',
    description: 'Extend your AI Analyst chat capacity for deep reverse engineering.',
    priceUsd: 2.99,
    analysesAdded: 0,
    chatAdded: 500,
  },
];

function isVipAccount(email?: string | null): boolean {
  return Boolean(email && VIP_EMAILS.has(email.toLowerCase().trim()));
}

function getTodayUtcDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getTierQuotas(tier: SubscriptionTier, vip: boolean) {
  if (vip) {
    return {
      analysesTotal: 500,
      chatTurnsLimit: 1000,
      chatTurnsLimitMonth: 5000,
      apiCallsLimit: 50000,
      visualEvidenceSlots: 10,
    };
  }
  if (tier === 'pro') {
    return {
      analysesTotal: 100,
      chatTurnsLimit: 200,
      chatTurnsLimitMonth: 2000,
      apiCallsLimit: 10000,
      visualEvidenceSlots: 10,
    };
  }
  if (tier === 'creator') {
    return {
      analysesTotal: 30,
      chatTurnsLimit: 50,
      chatTurnsLimitMonth: 500,
      apiCallsLimit: 1000,
      visualEvidenceSlots: 5,
    };
  }
  return {
    analysesTotal: 3,
    chatTurnsLimit: 25,
    chatTurnsLimitMonth: 750,
    apiCallsLimit: 0,
    visualEvidenceSlots: 2,
  };
}

function createFreeDefaultState(email = ''): UserSubscriptionState {
  return {
    tier: 'free',
    status: 'active',
    billingInterval: 'month',
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    cancelAtPeriodEnd: false,
    email,
    paymentProvider: 'free',
    credits: {
      analysesRemaining: 3,
      analysesTotal: 3,
      chatTurnsToday: 0,
      chatTurnsLimit: 25,
      chatTurnsThisMonth: 0,
      chatTurnsLimitMonth: 750,
      apiCallsThisMonth: 0,
      apiCallsLimit: 0,
      visualEvidenceSlots: 2,
    },
    invoices: [],
  };
}

function buildSubscriptionStateForTier(
  base: UserSubscriptionState | null,
  email: string,
  tier: SubscriptionTier,
  opts?: {
    status?: string;
    membershipId?: string;
    currentPeriodEnd?: string;
    manageUrl?: string;
    paymentProvider?: 'whop' | 'vip' | 'free';
    analysesRemaining?: number;
    chatTurnsToday?: number;
  }
): UserSubscriptionState {
  const vip = isVipAccount(email);
  const quotas = getTierQuotas(tier, vip);
  const current = base || createFreeDefaultState(email);
  const nextRemaining =
    typeof opts?.analysesRemaining === 'number'
      ? Math.max(0, Math.min(quotas.analysesTotal, Math.round(opts.analysesRemaining)))
      : current.tier === tier
      ? Math.max(0, Math.min(quotas.analysesTotal, current.credits.analysesRemaining))
      : quotas.analysesTotal;

  const nextChatToday =
    typeof opts?.chatTurnsToday === 'number'
      ? Math.max(0, Math.min(quotas.chatTurnsLimit, Math.round(opts.chatTurnsToday)))
      : Math.max(0, Math.min(quotas.chatTurnsLimit, current.credits.chatTurnsToday || 0));

  const normalizedStatus: UserSubscriptionState['status'] =
    opts?.status === 'trialing' ? 'trialing' : 'active';

  return {
    ...current,
    tier,
    status: normalizedStatus,
    billingInterval: 'month',
    currentPeriodEnd:
      opts?.currentPeriodEnd ||
      current.currentPeriodEnd ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    email,
    subscriptionId: opts?.membershipId || current.subscriptionId,
    manageUrl: opts?.manageUrl || current.manageUrl,
    paymentProvider:
      opts?.paymentProvider || (tier === 'free' ? 'free' : vip ? 'vip' : 'whop'),
    credits: {
      ...current.credits,
      analysesRemaining: nextRemaining,
      analysesTotal: quotas.analysesTotal,
      chatTurnsToday: nextChatToday,
      chatTurnsLimit: quotas.chatTurnsLimit,
      chatTurnsLimitMonth: quotas.chatTurnsLimitMonth,
      apiCallsLimit: quotas.apiCallsLimit,
      visualEvidenceSlots: quotas.visualEvidenceSlots,
    },
  };
}

function normalizeWhopStatus(status?: string): 'active' | 'trialing' | 'completed' {
  const lower = (status || '').toLowerCase().trim();
  if (lower === 'trialing' || lower === 'completed' || lower === 'active') {
    return lower;
  }
  return 'active';
}

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, workspaceReadyUid } = useCloudSync();

  const [subscription, setSubscription] = useState<UserSubscriptionState>(() =>
    createFreeDefaultState()
  );
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [creditPacks, setCreditPacks] = useState<CreditPackOption[]>(DEFAULT_CREDIT_PACKS);
  const [whopConfigured, setWhopConfigured] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifyingLicense, setIsVerifyingLicense] = useState(false);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [isBillingModalOpen, setIsBillingModalOpen] = useState(false);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionTier | null>(null);

  const subRef = useRef(subscription);
  subRef.current = subscription;

  const persistVerifiedPlanToFirestore = useCallback(
    async (
      currentUid: string,
      userEmail: string,
      plan: 'creator' | 'pro',
      status: string = 'active',
      membershipId?: string
    ): Promise<{ analysesRemaining: number; chatTurnsToday: number } | null> => {
      const billingRef = doc(db, 'users', currentUid, 'billing', 'state');
      const todayDate = getTodayUtcDateString();
      const vip = isVipAccount(userEmail);
      const quotas = getTierQuotas(plan, vip);
      const validWhopStatus = normalizeWhopStatus(status);
      const safeMembershipId =
        membershipId && membershipId.trim().length > 0
          ? toValidDocId(membershipId.trim(), 'mem')
          : undefined;

      try {
        const snap = await getDoc(billingRef);
        if (!snap.exists()) {
          const payload: Record<string, unknown> = {
            uid: currentUid,
            tier: plan,
            analysesRemaining: quotas.analysesTotal,
            analysesTotal: quotas.analysesTotal,
            chatTurnsToday: 0,
            chatTurnsLimit: quotas.chatTurnsLimit,
            chatResetDate: todayDate,
            whopStatus: validWhopStatus,
            paymentProvider: vip ? 'vip' : 'whop',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safeMembershipId) {
            payload.whopMembershipId = safeMembershipId;
          }
          await setDoc(billingRef, payload);
          return { analysesRemaining: quotas.analysesTotal, chatTurnsToday: 0 };
        }

        const stored = snap.data();
        const sameTier = stored?.tier === plan;
        const storedResetDate =
          typeof stored?.chatResetDate === 'string' ? stored.chatResetDate : todayDate;
        const nextChatToday =
          storedResetDate !== todayDate
            ? 0
            : Math.min(
                quotas.chatTurnsLimit,
                Math.max(0, Math.round(Number(stored?.chatTurnsToday ?? 0)))
              );
        const nextAnalysesRemaining = sameTier
          ? Math.min(
              quotas.analysesTotal,
              Math.max(0, Math.round(Number(stored?.analysesRemaining ?? quotas.analysesTotal)))
            )
          : quotas.analysesTotal;

        const updatePayload: Record<string, unknown> = {
          tier: plan,
          analysesRemaining: nextAnalysesRemaining,
          analysesTotal: quotas.analysesTotal,
          chatTurnsToday: nextChatToday,
          chatTurnsLimit: quotas.chatTurnsLimit,
          chatResetDate: todayDate,
          whopStatus: validWhopStatus,
          paymentProvider: vip ? 'vip' : 'whop',
          updatedAt: serverTimestamp(),
        };
        if (safeMembershipId) {
          updatePayload.whopMembershipId = safeMembershipId;
        }

        await updateDoc(billingRef, updatePayload);
        return { analysesRemaining: nextAnalysesRemaining, chatTurnsToday: nextChatToday };
      } catch (err) {
        console.warn('[Billing Sync] Could not save verified Whop plan to Firestore:', err);
        return null;
      }
    },
    []
  );

  const syncBillingDocFromFirestore = useCallback(
    async (
      currentUid: string,
      userEmail: string,
      serverSub: UserSubscriptionState | null
    ): Promise<UserSubscriptionState | null> => {
      const vip = isVipAccount(userEmail);
      const billingRef = doc(db, 'users', currentUid, 'billing', 'state');
      const todayDate = getTodayUtcDateString();

      try {
        const snap = await getDoc(billingRef);
        if (!snap.exists()) {
          const initTier: SubscriptionTier = vip
            ? 'pro'
            : serverSub?.tier === 'pro' || serverSub?.tier === 'creator'
            ? serverSub.tier
            : 'free';
          const quotas = getTierQuotas(initTier, vip);
          const initAnalysesRemaining = Math.min(
            quotas.analysesTotal,
            Math.max(0, Math.round(serverSub?.credits?.analysesRemaining ?? quotas.analysesTotal))
          );
          const initChatUsed = Math.min(
            quotas.chatTurnsLimit,
            Math.max(0, Math.round(serverSub?.credits?.chatTurnsToday ?? 0))
          );

          const payload: Record<string, unknown> = {
            uid: currentUid,
            tier: initTier,
            analysesRemaining: initAnalysesRemaining,
            analysesTotal: quotas.analysesTotal,
            chatTurnsToday: initChatUsed,
            chatTurnsLimit: quotas.chatTurnsLimit,
            chatResetDate: todayDate,
            paymentProvider: vip ? 'vip' : initTier === 'free' ? 'free' : 'whop',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (initTier !== 'free' && !vip) {
            payload.whopStatus = 'active';
          }

          await setDoc(billingRef, payload);

          return buildSubscriptionStateForTier(serverSub, userEmail, initTier, {
            analysesRemaining: initAnalysesRemaining,
            chatTurnsToday: initChatUsed,
            paymentProvider: vip ? 'vip' : initTier === 'free' ? 'free' : 'whop',
          });
        }

        const stored = snap.data();
        const storedTier: SubscriptionTier =
          stored?.tier === 'pro' || stored?.tier === 'creator' || stored?.tier === 'free'
            ? stored.tier
            : 'free';
        const effectiveTier: SubscriptionTier = vip
          ? storedTier === 'free'
            ? 'pro'
            : storedTier
          : serverSub && (serverSub.tier === 'pro' || serverSub.tier === 'creator')
          ? serverSub.tier
          : storedTier;

        const quotas = getTierQuotas(effectiveTier, vip);
        const storedResetDate =
          typeof stored?.chatResetDate === 'string' ? stored.chatResetDate : todayDate;
        const needsDailyChatReset = storedResetDate !== todayDate;

        if (needsDailyChatReset) {
          await updateDoc(billingRef, {
            chatTurnsToday: 0,
            chatResetDate: todayDate,
            updatedAt: serverTimestamp(),
          });
        }

        const effectiveAnalysesRemaining = Math.min(
          quotas.analysesTotal,
          Math.max(
            0,
            Math.round(Number(stored?.analysesRemaining ?? serverSub?.credits?.analysesRemaining ?? quotas.analysesTotal))
          )
        );

        const effectiveChatToday = needsDailyChatReset
          ? 0
          : Math.min(
              quotas.chatTurnsLimit,
              Math.max(
                serverSub?.credits?.chatTurnsToday ?? 0,
                Math.max(0, Math.round(Number(stored?.chatTurnsToday ?? 0)))
              )
            );

        return buildSubscriptionStateForTier(serverSub, userEmail, effectiveTier, {
          status: typeof stored?.whopStatus === 'string' ? stored.whopStatus : serverSub?.status,
          membershipId:
            typeof stored?.whopMembershipId === 'string'
              ? stored.whopMembershipId
              : serverSub?.subscriptionId,
          paymentProvider:
            vip
              ? 'vip'
              : effectiveTier === 'free'
              ? 'free'
              : 'whop',
          analysesRemaining: effectiveAnalysesRemaining,
          chatTurnsToday: effectiveChatToday,
        });
      } catch (err) {
        console.warn('[Billing Sync] Could not reconcile Firestore billing state:', err);
        return serverSub;
      }
    },
    []
  );

  // Fetch public plan catalog & Whop readiness even before login
  useEffect(() => {
    fetch('/api/billing/plans')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.plans)) setPlans(data.plans);
        if (Array.isArray(data.creditPacks)) setCreditPacks(data.creditPacks);
        if (typeof data.whopConfigured === 'boolean') setWhopConfigured(data.whopConfigured);
      })
      .catch(() => {
        // Silent background plan catalog load
      });
  }, []);

  const verifyLicense = useCallback(
    async (licenseKey?: string): Promise<VerifyLicenseActionResult> => {
      const cleanKey = licenseKey?.trim() || '';
      const email = user?.email?.trim() || '';

      if (!cleanKey && !email) {
        return {
          valid: false,
          message: 'Sign in with Google or enter a Whop license key to verify your subscription.',
        };
      }

      setIsVerifyingLicense(true);
      try {
        const res = await fetch('/api/verify-license', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(email ? { email } : {}),
            ...(cleanKey ? { licenseKey: cleanKey } : {}),
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.ok && data.valid && (data.plan === 'pro' || data.plan === 'creator')) {
          const verifiedPlan: 'creator' | 'pro' = data.plan;
          const verifiedStatus: string = data.status || 'active';
          const membershipId: string | undefined = data.membershipId;

          let savedBalances: { analysesRemaining: number; chatTurnsToday: number } | null = null;
          if (user && user.emailVerified && user.email) {
            const uid = toValidDocId(user.uid, 'usr');
            if (workspaceReadyUid === uid) {
              savedBalances = await persistVerifiedPlanToFirestore(
                uid,
                user.email,
                verifiedPlan,
                verifiedStatus,
                membershipId
              );
            }
          }

          const nextState = buildSubscriptionStateForTier(
            data.subscription || subRef.current,
            email || subRef.current.email || '',
            verifiedPlan,
            {
              status: verifiedStatus,
              membershipId,
              currentPeriodEnd: data.currentPeriodEnd,
              manageUrl: data.manageUrl,
              paymentProvider: 'whop',
              analysesRemaining: savedBalances?.analysesRemaining,
              chatTurnsToday: savedBalances?.chatTurnsToday,
            }
          );

          setSubscription(nextState);
          setIsVerifyingLicense(false);
          return {
            valid: true,
            plan: verifiedPlan,
            status: verifiedStatus,
            message: `${verifiedPlan === 'pro' ? 'Pro ($14.99/mo)' : 'Creator ($7.99/mo)'} plan verified and unlocked!`,
          };
        }

        setIsVerifyingLicense(false);
        return {
          valid: false,
          message:
            data.error ||
            'No active Whop membership found. Make sure you used your Google email at checkout or paste your Whop membership ID.',
        };
      } catch (err: any) {
        setIsVerifyingLicense(false);
        return {
          valid: false,
          message: err?.message || 'Unable to verify Whop membership right now.',
        };
      }
    },
    [user, workspaceReadyUid, persistVerifiedPlanToFirestore]
  );

  const fetchStatus = useCallback(async () => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      setSubscription(createFreeDefaultState());
      return;
    }

    const uid = toValidDocId(user.uid, 'usr');
    const userEmail = user.email || '';

    try {
      // 1. Automatically call POST /api/verify-license with { email: user.email } on Google sign-in
      let verifiedFromWhop: {
        plan: 'creator' | 'pro';
        status: string;
        membershipId?: string;
        currentPeriodEnd?: string;
        manageUrl?: string;
        subscription?: UserSubscriptionState;
      } | null = null;

      if (userEmail && !isVipAccount(userEmail)) {
        try {
          const verifyRes = await fetch('/api/verify-license', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: userEmail }),
          });
          if (verifyRes.ok) {
            const verifyData = await verifyRes.json().catch(() => null);
            if (verifyData?.valid && (verifyData.plan === 'pro' || verifyData.plan === 'creator')) {
              verifiedFromWhop = {
                plan: verifyData.plan,
                status: verifyData.status || 'active',
                membershipId: verifyData.membershipId,
                currentPeriodEnd: verifyData.currentPeriodEnd,
                manageUrl: verifyData.manageUrl,
                subscription: verifyData.subscription,
              };
            }
          }
        } catch {
          // Silent background license check
        }
      }

      // 2. Fetch server billing status
      const res = await authFetch('/api/billing/status');
      let serverSub: UserSubscriptionState | null = verifiedFromWhop?.subscription || null;
      if (res.ok) {
        const data = await res.json();
        if (data.subscription) {
          serverSub = data.subscription;
        }
        if (Array.isArray(data.plans)) {
          setPlans(data.plans);
        }
        if (Array.isArray(data.creditPacks)) {
          setCreditPacks(data.creditPacks);
        }
        if (typeof data.whopConfigured === 'boolean') {
          setWhopConfigured(data.whopConfigured);
        }
      }

      // 3. Save verified Whop plan to Firestore immediately if active
      if (verifiedFromWhop) {
        let savedBalances: { analysesRemaining: number; chatTurnsToday: number } | null = null;
        if (workspaceReadyUid === uid && userEmail) {
          savedBalances = await persistVerifiedPlanToFirestore(
            uid,
            userEmail,
            verifiedFromWhop.plan,
            verifiedFromWhop.status,
            verifiedFromWhop.membershipId
          );
        }
        setSubscription(
          buildSubscriptionStateForTier(serverSub, userEmail, verifiedFromWhop.plan, {
            status: verifiedFromWhop.status,
            membershipId: verifiedFromWhop.membershipId,
            currentPeriodEnd: verifiedFromWhop.currentPeriodEnd,
            manageUrl: verifiedFromWhop.manageUrl,
            paymentProvider: 'whop',
            analysesRemaining: savedBalances?.analysesRemaining,
            chatTurnsToday: savedBalances?.chatTurnsToday,
          })
        );
        return;
      }

      // 4. Otherwise reconcile Firestore billing document (honoring saved paid tier or free limits)
      if (workspaceReadyUid === uid && userEmail) {
        const reconciled = await syncBillingDocFromFirestore(uid, userEmail, serverSub);
        if (reconciled) {
          setSubscription(reconciled);
          return;
        }
      }

      if (serverSub) {
        setSubscription(serverSub);
      }
    } catch (e) {
      console.warn('Failed to fetch billing status from server:', e);
    }
  }, [authReady, user, workspaceReadyUid, persistVerifiedPlanToFirestore, syncBillingDocFromFirestore]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const recordFreshAnalysisUsage = useCallback(async () => {
    const current = subRef.current;
    const nextRemaining = Math.max(0, (current.credits?.analysesRemaining ?? 3) - 1);

    setSubscription((prev) => ({
      ...prev,
      credits: {
        ...prev.credits,
        analysesRemaining: Math.max(0, (prev.credits?.analysesRemaining ?? 3) - 1),
      },
    }));

    if (!user || !user.emailVerified) return;

    const uid = toValidDocId(user.uid, 'usr');
    if (workspaceReadyUid !== uid) return;

    try {
      const billingRef = doc(db, 'users', uid, 'billing', 'state');
      const snap = await getDoc(billingRef);
      if (snap.exists()) {
        const currentStored = Number(snap.data()?.analysesRemaining ?? nextRemaining);
        const clamped = Math.max(0, Math.min(currentStored, currentStored - 1));
        await updateDoc(billingRef, {
          analysesRemaining: clamped,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('[Billing Sync] Failed to decrement persistent analysis credit:', err);
    }
  }, [user, workspaceReadyUid]);

  const recordChatTurnUsage = useCallback(async () => {
    const current = subRef.current;
    const limitVal = current.credits?.chatTurnsLimit ?? 25;
    const nextTurns = Math.min(limitVal, (current.credits?.chatTurnsToday ?? 0) + 1);

    setSubscription((prev) => ({
      ...prev,
      credits: {
        ...prev.credits,
        chatTurnsToday: Math.min(prev.credits.chatTurnsLimit ?? 25, prev.credits.chatTurnsToday + 1),
        chatTurnsThisMonth: (prev.credits.chatTurnsThisMonth || 0) + 1,
      },
    }));

    if (!user || !user.emailVerified) return;

    const uid = toValidDocId(user.uid, 'usr');
    if (workspaceReadyUid !== uid) return;

    try {
      const billingRef = doc(db, 'users', uid, 'billing', 'state');
      const snap = await getDoc(billingRef);
      if (snap.exists()) {
        const data = snap.data();
        const todayDate = getTodayUtcDateString();
        const storedLimit = Number(data?.chatTurnsLimit ?? limitVal);
        const isNewDay = data?.chatResetDate !== todayDate;
        const storedToday = isNewDay ? 0 : Number(data?.chatTurnsToday ?? nextTurns);
        const clampedNext = Math.min(storedLimit, Math.max(storedToday, storedToday + 1));

        await updateDoc(billingRef, {
          chatTurnsToday: isNewDay ? 0 : clampedNext,
          chatResetDate: todayDate,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('[Billing Sync] Failed to record persistent chat turn:', err);
    }
  }, [user, workspaceReadyUid]);

  const openPricingModal = (tier?: SubscriptionTier) => {
    setSelectedPlanForCheckout(tier || null);
    setIsPricingModalOpen(true);
  };

  const closePricingModal = () => {
    setIsPricingModalOpen(false);
  };

  const openBillingModal = () => {
    setIsBillingModalOpen(true);
  };

  const closeBillingModal = () => {
    setIsBillingModalOpen(false);
  };

  const upgradePlan = async (
    tier: SubscriptionTier,
    interval: BillingInterval = 'month',
    paymentMethod?: any
  ): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/upgrade-instant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier,
          interval,
          paymentMethod,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.subscription) {
          setSubscription(data.subscription);
        }
        setIsLoading(false);
        return { success: true, message: `Updated plan to ${tier.toUpperCase()}!` };
      } else {
        const err = await res.json().catch(() => ({}));
        setIsLoading(false);
        return { success: false, message: err.error || 'Upgrade unavailable right now.' };
      }
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, message: e.message || 'Network error.' };
    }
  };

  const checkoutWhop = async (
    tier: SubscriptionTier,
    interval: BillingInterval = 'month'
  ): Promise<CheckoutActionResult> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier,
          interval,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setIsLoading(false);
        return {
          success: true,
          checkoutUrl: data.url,
          message: 'Whop checkout ready.',
        };
      }
      setIsLoading(false);
      return {
        success: false,
        message: data.error || 'Whop checkout is not yet configured.',
      };
    } catch (e: any) {
      setIsLoading(false);
      return {
        success: false,
        message: e?.message || 'Unable to start checkout right now.',
      };
    }
  };

  const checkoutCreditPack = async (
    packType: CreditPackOption['id']
  ): Promise<CheckoutActionResult> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/checkout-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packType }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setIsLoading(false);
        return {
          success: true,
          checkoutUrl: data.url,
          message: 'Credit pack checkout ready.',
        };
      }
      setIsLoading(false);
      return {
        success: false,
        message: data.error || 'Upgrade to Creator or Pro on Whop for higher monthly quotas.',
      };
    } catch (e: any) {
      setIsLoading(false);
      return {
        success: false,
        message: e?.message || 'Unable to start credit pack checkout.',
      };
    }
  };

  const verifyWhopCheckout = useCallback(
    async (params: {
      membershipId?: string;
      subscriptionId?: string;
      paymentId?: string;
      receiptId?: string;
      kind?: string;
      packType?: string;
    }): Promise<{ verified: boolean; message: string }> => {
      const result = await verifyLicense(params.membershipId || params.subscriptionId);
      return {
        verified: result.valid,
        message: result.message,
      };
    },
    [verifyLicense]
  );

  const openCustomerPortal = async (): Promise<CheckoutActionResult> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      setIsLoading(false);
      if (res.ok && data.url) {
        return { success: true, checkoutUrl: data.url };
      }
      return {
        success: false,
        message: data.error || 'Whop billing management is available after activating a membership.',
      };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, message: e?.message || 'Network error opening Whop management.' };
    }
  };

  const cancelSubscription = async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.subscription) {
          setSubscription(data.subscription);
        }
        setIsLoading(false);
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
    return false;
  };

  const resumeSubscription = async (): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.subscription) {
          setSubscription(data.subscription);
        }
        setIsLoading(false);
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    setIsLoading(false);
    return false;
  };

  const addCredits = async (packType: string): Promise<CheckoutActionResult> => {
    setIsLoading(true);
    try {
      const res = await authFetch('/api/billing/add-credits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packType }),
      });
      const data = await res.json().catch(() => ({}));
      setIsLoading(false);
      if (res.ok) {
        if (data.url) {
          return { success: true, checkoutUrl: data.url, message: 'Redirecting to Whop checkout...' };
        }
        if (data.subscription) {
          setSubscription(data.subscription);
          return { success: true, message: 'Credit pack added to your account!' };
        }
      }
      return {
        success: false,
        message: data.error || 'Upgrade to Creator ($7.99/mo) or Pro ($14.99/mo) on Whop.',
      };
    } catch (e: any) {
      setIsLoading(false);
      return { success: false, message: e?.message || 'Unable to process credit pack.' };
    }
  };

  const refreshSubscription = async () => {
    await fetchStatus();
  };

  const tier = subscription?.tier || 'free';
  const isPaid = tier === 'creator' || tier === 'pro';
  const isCreator = tier === 'creator';
  const isPro = tier === 'pro';
  const isAgency = false;
  const analysesLeft = subscription?.credits?.analysesRemaining ?? 3;
  const canAnalyze = isPaid || analysesLeft > 0;
  const canUseDeep = isPaid;
  const canExportFullBlueprint = isPro;
  const canUseMcpApi = isPaid;
  const maxVideoCount = isPro ? 200 : isCreator ? 100 : 25;

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        plans,
        creditPacks,
        whopConfigured,
        isLoading,
        isVerifyingLicense,
        isPricingModalOpen,
        isBillingModalOpen,
        selectedPlanForCheckout,
        openPricingModal,
        closePricingModal,
        openBillingModal,
        closeBillingModal,
        upgradePlan,
        checkoutWhop,
        checkoutCreditPack,
        verifyLicense,
        verifyWhopCheckout,
        openCustomerPortal,
        cancelSubscription,
        resumeSubscription,
        addCredits,
        refreshSubscription,
        recordFreshAnalysisUsage,
        recordChatTurnUsage,
        isPaid,
        isCreator,
        isPro,
        isAgency,
        analysesLeft,
        canAnalyze,
        canUseDeep,
        canExportFullBlueprint,
        canUseMcpApi,
        maxVideoCount,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
