import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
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
import {
  auth,
  db,
  googleProvider,
  OperationType,
  handleFirestoreError,
  formatFriendlyFirestoreError,
  toValidDocId,
  clampString,
  stripUndefinedDeep,
  shouldUseRedirectAuth,
  shouldUseSameOriginAuthProxy,
} from '../firebase';
import { ChannelAnalysisResult, ChannelBlueprint } from '../types';
import { ANALYSIS_SCHEMA_VERSION, isCurrentAnalysis } from '../analysisVersion';

export interface CloudSavedSkill {
  id: string;
  channelId: string;
  channelHandle: string;
  channelName: string;
  isCodeDriven: boolean;
  detectedStack: string[];
  creationMethodSummary: string;
  skillPrompt: string;
  tutorialsCount: number;
  updatedAtIso?: string;
}

export interface SharedChannelCacheHit {
  analysis: ChannelAnalysisResult;
  cachedAtIso?: string;
}

interface CloudSyncContextType {
  user: User | null;
  authReady: boolean;
  workspaceReadyUid: string | null;
  isSigningIn: boolean;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  cloudAnalyses: ChannelAnalysisResult[];
  cloudSkills: CloudSavedSkill[];
  cloudBlueprints: Record<string, ChannelBlueprint>;
  signInWithGoogle: () => Promise<User | null>;
  signOutCloud: () => Promise<void>;
  syncAnalysisToCloud: (analysis: ChannelAnalysisResult) => Promise<void>;
  syncSkillToCloud: (analysis: ChannelAnalysisResult) => Promise<void>;
  syncBlueprintToCloud: (
    channelMeta: { id: string; handle: string; name: string },
    blueprint: ChannelBlueprint
  ) => Promise<void>;
  getSharedChannelCache: (
    urlOrHandle: string,
    minVideoCount?: number
  ) => Promise<SharedChannelCacheHit | null>;
  saveSharedChannelCache: (analysis: ChannelAnalysisResult) => Promise<void>;
  deleteCloudAnalysis: (channelId: string) => Promise<void>;
  deleteCloudSkill: (skillId: string) => Promise<void>;
}

const CloudSyncContext = createContext<CloudSyncContextType | null>(null);

function sanitizeAnalysisForCloud(analysis: ChannelAnalysisResult): ChannelAnalysisResult {
  const trimmed: ChannelAnalysisResult = {
    ...analysis,
    videos: (analysis.videos || []).slice(0, 25),
  };
  return stripUndefinedDeep(trimmed);
}

function getTimestampMillis(ts: any): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  return 0;
}

const SHARED_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const SHARED_CACHE_FOREIGN_OVERWRITE_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour rule guard

function extractSharedCacheCandidateKeys(urlOrHandle: string): string[] {
  const raw = String(urlOrHandle || '').trim();
  if (!raw) return [];
  const candidates: string[] = [];

  if (raw.includes('/@')) {
    const slug = raw.split('/@')[1]?.split('/')[0]?.split('?')[0]?.trim();
    if (slug) candidates.push(toValidDocId(slug.toLowerCase(), 'ch'));
  } else if (raw.includes('/channel/')) {
    const chanId = raw.split('/channel/')[1]?.split('/')[0]?.split('?')[0]?.trim();
    if (chanId) {
      candidates.push(toValidDocId(chanId.toLowerCase(), 'ch'));
      candidates.push(toValidDocId(chanId, 'ch'));
    }
  } else {
    const stripped = raw
      .replace(/^https?:\/\/(www\.)?youtube\.com\//i, '')
      .replace(/^@/, '')
      .split('/')[0]
      .split('?')[0]
      .trim();
    if (stripped) {
      candidates.push(toValidDocId(stripped.toLowerCase(), 'ch'));
    }
  }

  return Array.from(new Set(candidates.filter((k) => k.length >= 1 && k.length <= 128)));
}

export const CloudSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [cloudAnalyses, setCloudAnalyses] = useState<ChannelAnalysisResult[]>([]);
  const [cloudSkills, setCloudSkills] = useState<CloudSavedSkill[]>([]);
  const [cloudBlueprints, setCloudBlueprints] = useState<Record<string, ChannelBlueprint>>({});
  const [workspaceReadyUid, setWorkspaceReadyUid] = useState<string | null>(null);

  const workspaceEnsuredUidRef = useRef<string | null>(null);
  const ensureInFlightRef = useRef<{ uid: string; promise: Promise<string> } | null>(null);
  const docWriteQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const localMigratedUidRef = useRef<string | null>(null);

  const enqueueDocWrite = useCallback((docPath: string, task: () => Promise<void>) => {
    const prev = docWriteQueueRef.current.get(docPath) || Promise.resolve();
    const next = prev
      .catch(() => undefined)
      .then(task)
      .finally(() => {
        if (docWriteQueueRef.current.get(docPath) === next) {
          docWriteQueueRef.current.delete(docPath);
        }
      });
    docWriteQueueRef.current.set(docPath, next);
    return next;
  }, []);

  const ensureUserWorkspace = useCallback(async (currentUser: User) => {
    if (!currentUser.emailVerified) {
      throw new Error('Verified Google email is required for cloud sync.');
    }
    const uid = toValidDocId(currentUser.uid, 'usr');
    if (workspaceEnsuredUidRef.current === uid) {
      return uid;
    }

    // Deduplicate concurrent calls (e.g., onAuthStateChanged + signInWithPopup)
    if (ensureInFlightRef.current?.uid === uid) {
      return ensureInFlightRef.current.promise;
    }

    const promise = (async () => {
      const userPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);
      const displayName = clampString(
        currentUser.displayName || currentUser.email?.split('@')[0],
        120,
        'Creator'
      );
      const photoURL = currentUser.photoURL ? clampString(currentUser.photoURL, 500) : undefined;

      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userPath);
      }

      if (!snap.exists()) {
        try {
          await setDoc(userRef, {
            uid,
            displayName,
            ...(photoURL ? { photoURL } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        }
      } else {
        const existingData = snap.data();
        const needsUpdate =
          existingData?.displayName !== displayName ||
          (existingData?.photoURL || undefined) !== photoURL;
        if (needsUpdate) {
          try {
            await updateDoc(userRef, {
              displayName,
              ...(photoURL ? { photoURL } : {}),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, userPath);
          }
        }
      }

      // Split Collection PII Isolation: store email strictly in /users/{uid}/private/info
      if (currentUser.email && currentUser.email.trim().length >= 3) {
        const privatePath = `users/${uid}/private/info`;
        const privateRef = doc(db, 'users', uid, 'private', 'info');
        const email = clampString(currentUser.email, 254);

        let privSnap;
        try {
          privSnap = await getDoc(privateRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, privatePath);
        }

        if (!privSnap.exists()) {
          try {
            await setDoc(privateRef, {
              uid,
              email,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, privatePath);
          }
        } else if (privSnap.data()?.email !== email) {
          try {
            await updateDoc(privateRef, {
              email,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, privatePath);
          }
        }
      }

      workspaceEnsuredUidRef.current = uid;
      setWorkspaceReadyUid(uid);
      return uid;
    })();

    ensureInFlightRef.current = { uid, promise };
    try {
      return await promise;
    } finally {
      if (ensureInFlightRef.current?.promise === promise) {
        ensureInFlightRef.current = null;
      }
    }
  }, []);

  const syncSkillToCloud = useCallback(
    async (analysis: ChannelAnalysisResult) => {
      const currentUser = auth.currentUser;
      const research = analysis?.productionResearch;
      if (!currentUser || !research?.reusableSkillOrPromptTemplate?.trim()) return;

      setIsSyncing(true);
      try {
        const uid = await ensureUserWorkspace(currentUser);
        const skillId = toValidDocId(analysis.channel.id || analysis.channel.handle, 'sk');
        const skillPath = `users/${uid}/skills/${skillId}`;
        const skillRef = doc(db, 'users', uid, 'skills', skillId);

        const stack = (research.detectedToolsAndStack || [])
          .slice(0, 15)
          .map((item) => clampString(item, 80))
          .filter(Boolean);

        const rawTutorialsCount = Number(research.tutorials?.length ?? 0);
        const safeTutorialsCount = Number.isFinite(rawTutorialsCount)
          ? Math.max(0, Math.min(50, Math.round(rawTutorialsCount)))
          : 0;

        const mutableFields = {
          channelHandle: clampString(analysis.channel.handle, 120, '@channel'),
          channelName: clampString(analysis.channel.name, 160, 'Channel'),
          isCodeDriven: Boolean(research.isCodeDrivenAnimation),
          detectedStack: stack,
          creationMethodSummary: clampString(
            research.creationMethodSummary,
            800,
            'Extracted video production workflow'
          ),
          skillPrompt: clampString(research.reusableSkillOrPromptTemplate, 25000, 'Workflow prompt'),
          tutorialsCount: safeTutorialsCount,
          updatedAt: serverTimestamp(),
        };

        await enqueueDocWrite(skillPath, async () => {
          try {
            const snap = await getDoc(skillRef);
            if (!snap.exists()) {
              await setDoc(skillRef, {
                ownerUid: uid,
                channelId: skillId,
                ...mutableFields,
                createdAt: serverTimestamp(),
              });
            } else {
              await updateDoc(skillRef, mutableFields);
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, skillPath);
          }
        });
      } catch (err) {
        setSyncError(formatFriendlyFirestoreError(err));
      } finally {
        setIsSyncing(false);
      }
    },
    [ensureUserWorkspace, enqueueDocWrite]
  );

  const syncAnalysisToCloud = useCallback(
    async (analysis: ChannelAnalysisResult) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !analysis?.channel) return;

      setIsSyncing(true);
      try {
        const uid = await ensureUserWorkspace(currentUser);
        const analysisId = toValidDocId(analysis.channel.id || analysis.channel.handle, 'ch');
        const analysisPath = `users/${uid}/analyses/${analysisId}`;
        const analysisRef = doc(db, 'users', uid, 'analyses', analysisId);
        // Preserve the analysis's own schema version. Restamping a stale
        // (pre-fix) analysis as current here is how old observations got
        // resurrected through cloud restore after a schema bump.
        const sanitized = sanitizeAnalysisForCloud(analysis);

        const rawVideoCount = Number(analysis.channel.videoCount ?? analysis.videos?.length ?? 0);
        const safeVideoCount = Number.isFinite(rawVideoCount)
          ? Math.max(0, Math.min(500, Math.round(rawVideoCount)))
          : 0;

        const mutableFields = {
          channelHandle: clampString(analysis.channel.handle, 120, '@channel'),
          channelName: clampString(analysis.channel.name, 160, 'Channel'),
          primaryNiche: clampString(analysis.niche?.primaryNiche, 160, 'Creator Channel'),
          primaryVisualMedium: clampString(
            analysis.editingPatterns?.primaryVisualMedium,
            160,
            'Video Production'
          ),
          isCodeDriven: Boolean(analysis.productionResearch?.isCodeDrivenAnimation),
          videoCount: safeVideoCount,
          analysisData: sanitized,
          updatedAt: serverTimestamp(),
        };

        await enqueueDocWrite(analysisPath, async () => {
          try {
            const snap = await getDoc(analysisRef);
            if (!snap.exists()) {
              await setDoc(analysisRef, {
                ownerUid: uid,
                channelId: analysisId,
                ...mutableFields,
                createdAt: serverTimestamp(),
              });
            } else {
              await updateDoc(analysisRef, mutableFields);
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, analysisPath);
          }
        });

        if (analysis.productionResearch?.reusableSkillOrPromptTemplate?.trim()) {
          await syncSkillToCloud(analysis);
        }
      } catch (err) {
        setSyncError(formatFriendlyFirestoreError(err));
      } finally {
        setIsSyncing(false);
      }
    },
    [ensureUserWorkspace, enqueueDocWrite, syncSkillToCloud]
  );

  const syncBlueprintToCloud = useCallback(
    async (
      channelMeta: { id: string; handle: string; name: string },
      blueprint: ChannelBlueprint
    ) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !blueprint) return;

      setIsSyncing(true);
      try {
        const uid = await ensureUserWorkspace(currentUser);
        const blueprintId = toValidDocId(channelMeta.id || channelMeta.handle, 'bp');
        const bpPath = `users/${uid}/blueprints/${blueprintId}`;
        const bpRef = doc(db, 'users', uid, 'blueprints', blueprintId);

        const mutableFields = {
          channelHandle: clampString(channelMeta.handle, 120, '@channel'),
          channelName: clampString(channelMeta.name, 160, 'Channel'),
          blueprintData: stripUndefinedDeep(blueprint),
          updatedAt: serverTimestamp(),
        };

        await enqueueDocWrite(bpPath, async () => {
          try {
            const snap = await getDoc(bpRef);
            if (!snap.exists()) {
              await setDoc(bpRef, {
                ownerUid: uid,
                channelId: blueprintId,
                ...mutableFields,
                createdAt: serverTimestamp(),
              });
            } else {
              await updateDoc(bpRef, mutableFields);
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, bpPath);
          }
        });
      } catch (err) {
        setSyncError(formatFriendlyFirestoreError(err));
      } finally {
        setIsSyncing(false);
      }
    },
    [ensureUserWorkspace, enqueueDocWrite]
  );

  const getSharedChannelCache = useCallback(
    async (
      urlOrHandle: string,
      minVideoCount: number = 25
    ): Promise<SharedChannelCacheHit | null> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified) return null;

      const candidateKeys = extractSharedCacheCandidateKeys(urlOrHandle);
      if (candidateKeys.length === 0) return null;

      const requiredMinVideos = Math.max(1, Math.min(500, Math.round(Number(minVideoCount) || 25)));

      for (const cacheKey of candidateKeys) {
        try {
          const snap = await getDoc(doc(db, 'sharedChannels', cacheKey));
          if (!snap.exists()) continue;

          const data = snap.data();
          // Pre-fix cached analyses (no schema version) must never be served.
          if (data?.schemaVersion !== ANALYSIS_SCHEMA_VERSION || !isCurrentAnalysis(data?.analysisData)) {
            continue;
          }
          const updatedAtMs = getTimestampMillis(data?.updatedAt);
          if (!updatedAtMs) continue;

          const ageMs = Date.now() - updatedAtMs;
          if (ageMs < 0 || ageMs > SHARED_CACHE_TTL_MS) {
            continue;
          }

          const cachedVideoCount = Number(data?.videoCount ?? data?.analysisData?.videos?.length ?? 0);
          if (requiredMinVideos > 25 && cachedVideoCount < requiredMinVideos) {
            continue;
          }

          const cachedAnalysis = data?.analysisData as ChannelAnalysisResult | undefined;
          if (cachedAnalysis?.channel?.id && cachedAnalysis?.channel?.name) {
            return {
              analysis: cachedAnalysis,
              cachedAtIso: new Date(updatedAtMs).toISOString(),
            };
          }
        } catch {
          // Shared cache lookup is best-effort; never block live analysis on cache read failure
        }
      }

      return null;
    },
    []
  );

  const saveSharedChannelCache = useCallback(
    async (analysis: ChannelAnalysisResult): Promise<void> => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified || !analysis?.channel) return;
      // Shared cache is served to other users as fresh: current schema only.
      if (!isCurrentAnalysis(analysis)) return;

      const uid = toValidDocId(currentUser.uid, 'usr');
      const channelId = toValidDocId(analysis.channel.id || analysis.channel.handle, 'ch');
      const handleKey = analysis.channel.handle
        ? toValidDocId(analysis.channel.handle.toLowerCase().replace(/^@/, ''), 'ch')
        : '';

      const targetKeys = Array.from(
        new Set([channelId.toLowerCase(), handleKey].filter((k) => k.length >= 1 && k.length <= 128))
      );
      if (targetKeys.length === 0) return;

      const sanitized = { ...sanitizeAnalysisForCloud(analysis), schemaVersion: ANALYSIS_SCHEMA_VERSION };
      const rawVideoCount = Number(analysis.channel.videoCount ?? analysis.videos?.length ?? 1);
      const safeVideoCount = Number.isFinite(rawVideoCount)
        ? Math.max(1, Math.min(500, Math.round(rawVideoCount)))
        : 1;

      const channelHandle = clampString(analysis.channel.handle, 120, '@channel');
      const channelName = clampString(analysis.channel.name, 160, 'Channel');

      for (const cacheKey of targetKeys) {
        const cachePath = `sharedChannels/${cacheKey}`;
        const cacheRef = doc(db, 'sharedChannels', cacheKey);
        try {
          await enqueueDocWrite(cachePath, async () => {
            const snap = await getDoc(cacheRef);
            if (!snap.exists()) {
              await setDoc(cacheRef, {
                cacheKey,
                channelId,
                channelHandle,
                channelName,
                videoCount: safeVideoCount,
                schemaVersion: ANALYSIS_SCHEMA_VERSION,
                analysisData: sanitized,
                updatedByUid: uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              const existingData = snap.data();
              const updatedAtMs = getTimestampMillis(existingData?.updatedAt);
              const isOwnEntry = existingData?.updatedByUid === uid;
              const isCooldownElapsed =
                Date.now() - updatedAtMs > SHARED_CACHE_FOREIGN_OVERWRITE_COOLDOWN_MS;
              const isStaleVersion = existingData?.schemaVersion !== ANALYSIS_SCHEMA_VERSION;
              if (isOwnEntry || isCooldownElapsed || isStaleVersion) {
                await updateDoc(cacheRef, {
                  channelHandle,
                  channelName,
                  videoCount: safeVideoCount,
                  schemaVersion: ANALYSIS_SCHEMA_VERSION,
                  analysisData: sanitized,
                  updatedByUid: uid,
                  updatedAt: serverTimestamp(),
                });
              }
            }
          });
        } catch {
          // Non-fatal: personal workspace sync already persists user's copy
        }
      }
    },
    [enqueueDocWrite]
  );

  const deleteCloudAnalysis = useCallback(
    async (channelId: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      const uid = toValidDocId(currentUser.uid, 'usr');
      const docId = toValidDocId(channelId, 'ch');
      const path = `users/${uid}/analyses/${docId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'analyses', docId));
      } catch (err) {
        setSyncError(formatFriendlyFirestoreError(err));
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    []
  );

  const deleteCloudSkill = useCallback(async (skillId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    const uid = toValidDocId(currentUser.uid, 'usr');
    const docId = toValidDocId(skillId, 'sk');
    const path = `users/${uid}/skills/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'skills', docId));
    } catch (err) {
      setSyncError(formatFriendlyFirestoreError(err));
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  // Auth listener + redirect result completion + parent workspace bootstrap
  useEffect(() => {
    let active = true;
    const redirectPending = (() => {
      try {
        return sessionStorage.getItem('channeldna_auth_redirect_pending') === '1';
      } catch {
        return false;
      }
    })();

    if (redirectPending) {
      setIsSigningIn(true);
    }

    void getRedirectResult(auth)
      .then(async (cred) => {
        if (!active) return;
        if (cred?.user) {
          await ensureUserWorkspace(cred.user);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        if (err?.code !== 'auth/popup-closed-by-user') {
          setSyncError(formatFriendlyFirestoreError(err));
        }
      })
      .finally(() => {
        try {
          sessionStorage.removeItem('channeldna_auth_redirect_pending');
        } catch {
          // ignore storage restrictions
        }
        if (active && redirectPending) {
          setIsSigningIn(false);
        }
      });

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        workspaceEnsuredUidRef.current = null;
        ensureInFlightRef.current = null;
        localMigratedUidRef.current = null;
        setWorkspaceReadyUid(null);
        setCloudAnalyses([]);
        setCloudSkills([]);
        setCloudBlueprints({});
        return;
      }

      try {
        await ensureUserWorkspace(nextUser);
      } catch (err) {
        setSyncError(formatFriendlyFirestoreError(err));
      }
    });

    return () => {
      active = false;
      unsubAuth();
    };
  }, [ensureUserWorkspace]);

  // Attach onSnapshot listeners ONLY when auth is ready, user is verified, AND parent workspace exists
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const uid = toValidDocId(user.uid, 'usr');
    if (workspaceReadyUid !== uid) return;

    const analysesPath = `users/${uid}/analyses`;
    const analysesQuery = query(
      collection(db, 'users', uid, 'analyses'),
      where('ownerUid', '==', uid),
      limit(30)
    );

    const unsubAnalyses = onSnapshot(
      analysesQuery,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ data: d.data(), ts: getTimestampMillis(d.data()?.updatedAt) }))
          .sort((a, b) => b.ts - a.ts)
          .map((item) => item.data.analysisData as ChannelAnalysisResult)
          .filter((a) => Boolean(a && a.channel));

        setCloudAnalyses(docs);

        // Migrate any localStorage-only analyses up to Firestore once after initial snapshot
        if (localMigratedUidRef.current !== uid) {
          localMigratedUidRef.current = uid;
          try {
            const rawLocal = localStorage.getItem('channel_dna_history');
            if (rawLocal) {
              const parsed = JSON.parse(rawLocal);
              if (Array.isArray(parsed)) {
                const existingIds = new Set(
                  docs.map((item) => toValidDocId(item.channel.id || item.channel.handle))
                );
                parsed
                  .slice(0, 5)
                  .filter(
                    (item: ChannelAnalysisResult) =>
                      item?.channel && !existingIds.has(toValidDocId(item.channel.id || item.channel.handle))
                  )
                  .forEach((item: ChannelAnalysisResult) => {
                    syncAnalysisToCloud(item);
                  });
              }
            }
          } catch {
            // ignore localStorage read failures
          }
        }
      },
      (error) => {
        setSyncError(formatFriendlyFirestoreError(error));
        handleFirestoreError(error, OperationType.LIST, analysesPath);
      }
    );

    const skillsPath = `users/${uid}/skills`;
    const skillsQuery = query(
      collection(db, 'users', uid, 'skills'),
      where('ownerUid', '==', uid),
      limit(30)
    );

    const unsubSkills = onSnapshot(
      skillsQuery,
      (snap) => {
        const list: CloudSavedSkill[] = snap.docs
          .map((d) => {
            const raw = d.data();
            const ts = getTimestampMillis(raw.updatedAt);
            return {
              ts,
              skill: {
                id: d.id,
                channelId: raw.channelId,
                channelHandle: raw.channelHandle,
                channelName: raw.channelName,
                isCodeDriven: Boolean(raw.isCodeDriven),
                detectedStack: Array.isArray(raw.detectedStack) ? raw.detectedStack : [],
                creationMethodSummary: raw.creationMethodSummary || '',
                skillPrompt: raw.skillPrompt || '',
                tutorialsCount: raw.tutorialsCount || 0,
                updatedAtIso: ts ? new Date(ts).toISOString() : undefined,
              } satisfies CloudSavedSkill,
            };
          })
          .sort((a, b) => b.ts - a.ts)
          .map((item) => item.skill);
        setCloudSkills(list);
      },
      (error) => {
        setSyncError(formatFriendlyFirestoreError(error));
        handleFirestoreError(error, OperationType.LIST, skillsPath);
      }
    );

    const bpPath = `users/${uid}/blueprints`;
    const bpQuery = query(
      collection(db, 'users', uid, 'blueprints'),
      where('ownerUid', '==', uid),
      limit(30)
    );

    const unsubBlueprints = onSnapshot(
      bpQuery,
      (snap) => {
        const map: Record<string, ChannelBlueprint> = {};
        for (const d of snap.docs) {
          const data = d.data();
          if (data?.blueprintData) {
            map[d.id] = data.blueprintData as ChannelBlueprint;
          }
        }
        setCloudBlueprints(map);
      },
      (error) => {
        setSyncError(formatFriendlyFirestoreError(error));
        handleFirestoreError(error, OperationType.LIST, bpPath);
      }
    );

    return () => {
      unsubAnalyses();
      unsubSkills();
      unsubBlueprints();
    };
  }, [authReady, user, workspaceReadyUid, syncAnalysisToCloud]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setIsSigningIn(true);
    setSyncError(null);
    let navigatingForRedirect = false;
    try {
      // On mobile browsers on our production domain, use same-tab redirect (zero popups, zero tab switching)
      if (shouldUseRedirectAuth()) {
        navigatingForRedirect = true;
        try {
          sessionStorage.setItem('channeldna_auth_redirect_pending', '1');
        } catch {
          // ignore storage restrictions
        }
        await signInWithRedirect(auth, googleProvider);
        return null;
      }

      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        await ensureUserWorkspace(cred.user);
        return cred.user;
      }
      return null;
    } catch (err: any) {
      if (err?.code === 'auth/popup-blocked') {
        if (shouldUseSameOriginAuthProxy()) {
          navigatingForRedirect = true;
          try {
            sessionStorage.setItem('channeldna_auth_redirect_pending', '1');
          } catch {
            // ignore storage restrictions
          }
          await signInWithRedirect(auth, googleProvider);
          return null;
        }
        setSyncError(
          'Your browser blocked the Google sign-in pop-up. Tap "Always show" / "Allow pop-ups", then tap "Sign Up with Google" one more time.'
        );
        return null;
      }
      if (err?.code !== 'auth/popup-closed-by-user') {
        setSyncError(formatFriendlyFirestoreError(err));
      }
      return null;
    } finally {
      if (!navigatingForRedirect) {
        setIsSigningIn(false);
      }
    }
  }, [ensureUserWorkspace]);

  const signOutCloud = useCallback(async () => {
    try {
      await signOut(auth);
      setCloudAnalyses([]);
      setCloudSkills([]);
      setCloudBlueprints({});
    } catch (err) {
      setSyncError(formatFriendlyFirestoreError(err));
    }
  }, []);

  return (
    <CloudSyncContext.Provider
      value={{
        user,
        authReady,
        workspaceReadyUid,
        isSigningIn,
        isSyncing,
        syncError,
        clearSyncError: () => setSyncError(null),
        cloudAnalyses,
        cloudSkills,
        cloudBlueprints,
        signInWithGoogle,
        signOutCloud,
        syncAnalysisToCloud,
        syncSkillToCloud,
        syncBlueprintToCloud,
        getSharedChannelCache,
        saveSharedChannelCache,
        deleteCloudAnalysis,
        deleteCloudSkill,
      }}
    >
      {children}
    </CloudSyncContext.Provider>
  );
};

export function useCloudSync(): CloudSyncContextType {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) {
    throw new Error('useCloudSync must be used inside CloudSyncProvider');
  }
  return ctx;
}
