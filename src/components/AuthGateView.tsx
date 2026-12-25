import React, { useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Cloud,
  Code2,
  Layers,
  Loader2,
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../firebase';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { AnalysisSettings } from '../types';
import { useCloudSync } from '../context/CloudSyncContext';

export interface PendingAnalysisRequest {
  url: string;
  handle: string;
  name: string;
  settings: AnalysisSettings;
}

interface AuthGateViewProps {
  pendingAnalysis: PendingAnalysisRequest | null;
  pendingDestinationLabel?: string | null;
  onAuthenticated: () => void;
  onBack: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  pendingAnalysis,
  pendingDestinationLabel,
  onAuthenticated,
  onBack,
}) => {
  const { isSigningIn, signInWithGoogle, syncError, clearSyncError } = useCloudSync();

  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setFormNotice(null);
    clearSyncError();
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      onAuthenticated();
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormNotice(null);
    clearSyncError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormNotice('Please enter both your email address and password.');
      return;
    }
    if (password.length < 6) {
      setFormNotice('Password must be at least 6 characters.');
      return;
    }

    setIsSubmittingEmail(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
      onAuthenticated();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setFormNotice(
          'Google Sign-In is active for instant 1-click access. Grab your account with "Continue with Google" above (or enable Email/Password in Firebase Console → Authentication → Sign-in method).'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setFormNotice('Invalid email or password. Try again or click Continue with Google.');
      } else if (code === 'auth/email-already-in-use') {
        setFormNotice('An account with this email already exists. Switch to the Sign In tab or use Google.');
        setMode('signin');
      } else {
        setFormNotice(err?.message || 'Could not complete authentication. Please use Continue with Google.');
      }
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  return (
    <div
      id="auth-gate-view"
      className="relative flex-1 flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 overflow-hidden"
    >
      {/* Ambient Background Glows */}
      <div className="glow-bg" />
      <div className="glow-bg-red" />

      <div className="relative z-10 max-w-5xl mx-auto w-full space-y-6">
        {/* Top Back Navigation */}
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-white bg-[#111827]/80 hover:bg-[#151C2A] border border-white/[0.08] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Analyze</span>
          </button>
        </div>

        {/* Main 2-Column Onboarding & Auth Layout (Auth card first on mobile, side-by-side on desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* LEFT COLUMN (Desktop) / BOTTOM (Mobile): Queued Channel + Studio Value */}
          <div className="order-2 lg:order-1 lg:col-span-6 bg-[#111827]/90 border border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <div className="space-y-6">
              {/* Brand Header */}
              <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#0D111A] border border-white/[0.08]">
                <YouTubePlayIcon size="sm" />
                <span className="text-xs font-semibold text-[#E2E8F0]">
                  Channel<span className="text-[#6366F1]">DNA</span> Studio Account
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F8FAFC] leading-tight">
                  {pendingAnalysis
                    ? `Sign in to reverse-engineer ${pendingAnalysis.handle}`
                    : pendingDestinationLabel
                      ? `Sign in to open ${pendingDestinationLabel}`
                      : 'Sign in or create your ChannelDNA account'}
                </h1>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Create your free workspace account to run deep channel intelligence, extract behind-the-scenes build skills, and sync every analysis across your phone and computer.
                </p>
              </div>

              {/* Queued Channel Preview Card */}
              {pendingAnalysis && (
                <div className="bg-[#0D111A] border border-[#6366F1]/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#818CF8] font-bold">
                      <Sparkles className="w-3 h-3" />
                      Channel Queued for Reverse Engineering
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                      Ready to Launch
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF0000]/20 to-[#6366F1]/25 border border-white/10 flex items-center justify-center shrink-0">
                        <YouTubePlayIcon size="sm" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#F8FAFC] truncate">
                          {pendingAnalysis.name}
                        </div>
                        <div className="text-xs font-mono text-[#94A3B8] truncate">
                          {pendingAnalysis.handle}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-bold text-[#F8FAFC]">
                        {pendingAnalysis.settings.videoCount} Videos
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {pendingAnalysis.settings.depth} Depth
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Feature Pillars */}
              <div className="space-y-3.5 pt-1">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[#6366F1]/15 border border-[#6366F1]/30 text-[#818CF8] shrink-0 mt-0.5">
                    <Cloud className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#F8FAFC]">
                      Automatic Phone &amp; Desktop Cloud Sync
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                      Every channel you inspect on your laptop appears immediately on your mobile phone under History &amp; Channels.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[#A78BFA] shrink-0 mt-0.5">
                    <Code2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#F8FAFC]">
                      Behind-the-Scenes Build Stack &amp; Claude Skills
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                      Uncover real breakdown tutorials, animation frameworks, and copy-ready AI build prompts.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 shrink-0 mt-0.5">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#F8FAFC]">
                      Editable Channel Blueprints
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
                      Generate and customize full production playbooks grounded in observable video performance.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Private per-user cloud workspace</span>
              </span>
              <span className="font-mono whitespace-nowrap">3 Free Analyses / Mo</span>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop) / TOP (Mobile): Sign Up / Sign In Card */}
          <div className="order-1 lg:order-2 lg:col-span-6 bg-[#111827] border border-white/[0.1] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.55)] relative overflow-hidden">
            {/* Top Accent Line */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#6366F1] via-[#FF0000] to-[#8B5CF6]" />

            <div className="space-y-5">
              {/* Mode Switcher Tabs: Create Account vs Sign In */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#080B12] border border-white/[0.08]">
                <button
                  id="auth-tab-signup"
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setFormNotice(null);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-[#151C2A] text-white border border-white/[0.1] shadow-sm'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Create Account
                </button>
                <button
                  id="auth-tab-signin"
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setFormNotice(null);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-[#151C2A] text-white border border-white/[0.1] shadow-sm'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#F8FAFC]">
                  {mode === 'signup' ? 'Create your free account' : 'Welcome back to ChannelDNA'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {mode === 'signup'
                    ? 'Start analyzing channels and syncing your workspace across devices.'
                    : 'Sign in to access your saved channel analyses, skills, and blueprints.'}
                </p>
              </div>

              {/* Primary 1-Click Google OAuth Button */}
              <button
                id="btn-auth-google"
                type="button"
                onClick={handleGoogleAuth}
                disabled={isSigningIn}
                className="w-full py-3.5 px-4 rounded-xl text-sm font-bold bg-white hover:bg-slate-100 text-slate-950 shadow-md transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-800" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>
                  {isSigningIn
                    ? 'Connecting with Google...'
                    : mode === 'signup'
                    ? 'Sign Up with Google'
                    : 'Continue with Google'}
                </span>
              </button>

              {/* Divider */}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/[0.08]" />
                <span className="shrink-0 px-3 text-[10px] font-mono uppercase tracking-wider text-[#64748B]">
                  or continue with email
                </span>
                <div className="flex-grow border-t border-white/[0.08]" />
              </div>

              {/* Email & Password Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Creator Name"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#080B12] border border-white/[0.1] focus:border-[#6366F1] focus:outline-none text-xs text-[#F8FAFC] placeholder-[#64748B]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#080B12] border border-white/[0.1] focus:border-[#6366F1] focus:outline-none text-xs text-[#F8FAFC] placeholder-[#64748B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#080B12] border border-white/[0.1] focus:border-[#6366F1] focus:outline-none text-xs text-[#F8FAFC] placeholder-[#64748B]"
                    />
                  </div>
                </div>

                {(formNotice || syncError) && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-start gap-2 leading-relaxed">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{formNotice || syncError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingEmail || isSigningIn}
                  className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#FF0000] to-[#D90000] hover:from-[#E60000] hover:to-[#C00000] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmittingEmail ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === 'signup'
                          ? pendingAnalysis
                            ? `Create Account & Analyze ${pendingAnalysis.handle}`
                            : 'Create Free Account'
                          : pendingAnalysis
                          ? `Sign In & Analyze ${pendingAnalysis.handle}`
                          : 'Sign In to Workspace'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Footer Switch Action */}
            <div className="pt-5 mt-5 border-t border-white/[0.06] flex items-center justify-center text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'signin' : 'signup');
                  setFormNotice(null);
                }}
                className="text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
              >
                {mode === 'signup' ? (
                  <>
                    Already have an account? <span className="text-[#818CF8] font-semibold">Sign In</span>
                  </>
                ) : (
                  <>
                    New to ChannelDNA? <span className="text-[#818CF8] font-semibold">Create Account</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
