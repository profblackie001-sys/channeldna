import React from 'react';
import {
  Search,
  Moon,
  Settings,
  Sparkles,
  BarChart3,
  Layers,
  History,
  SlidersHorizontal,
  Zap,
  CreditCard,
  Flame,
  Cloud,
  LogIn,
  LogOut,
  CheckCircle2,
  Loader2,
  X,
  ShieldCheck,
  Gift,
  Lock,
  Bell,
} from 'lucide-react';
import { YouTubePlayIcon } from './YouTubePlayIcon';
import { NavView } from '../types';
import { useSubscription } from '../context/SubscriptionContext';
import { useCloudSync } from '../context/CloudSyncContext';
import { isSuperAdminEmail } from '../utils/giftPass';
import { authFetch } from '../utils/authFetch';

interface NavbarProps {
  currentView: NavView;
  onNavigate: (view: NavView) => void;
  onOpenSettings?: () => void;
  onOpenSearch?: () => void;
  onOpenAdminGift?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  onOpenSettings,
  onOpenSearch,
  onOpenAdminGift,
}) => {
  const { subscription, openPricingModal, openBillingModal, isPaid, isCreator, isPro, analysesLeft } =
    useSubscription();
  const {
    user,
    isSigningIn,
    isSyncing,
    cloudAnalyses,
    cloudSkills,
    signOutCloud,
  } = useCloudSync();
  const [isAccountMenuOpen, setIsAccountMenuOpen] = React.useState(false);
  const [unreadAlerts, setUnreadAlerts] = React.useState(0);

  React.useEffect(() => {
    if (!user) {
      setUnreadAlerts(0);
      return;
    }
    let cancelled = false;
    authFetch('/api/tracking/alerts')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setUnreadAlerts(data.unread || 0);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [user, currentView]);

  const currentTier = subscription?.tier || 'free';
  const isSuperAdmin = Boolean(user?.emailVerified && isSuperAdminEmail(user?.email));
  const paidPlanBadge = isPro
    ? subscription?.paymentProvider === 'vip'
      ? 'VIP PRO'
      : 'PRO'
    : 'CREATOR';
  const userInitials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'PB';

  return (
    <header
      id="top-navbar"
      className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#080B12]/90 backdrop-blur-md transition-colors"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* LEFT: Branding */}
        <div
          id="nav-brand"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-2 sm:gap-3 cursor-pointer group select-none shrink-0"
        >
          <YouTubePlayIcon size="md" glow />
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-base sm:text-lg font-bold tracking-tight text-[#F8FAFC] group-hover:text-white transition-colors">
                Channel<span className="text-[#6366F1]">DNA</span>
              </span>
              {isPaid && (
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-sm">
                  {paidPlanBadge}
                </span>
              )}
            </div>
            <span className="hidden min-[380px]:block text-[10px] sm:text-[11px] font-medium text-[#64748B] tracking-tight group-hover:text-[#94A3B8] transition-colors mt-0.5">
              Reverse Engineering Studio
            </span>
          </div>
        </div>

        {/* CENTER: Navigation Links */}
        <nav id="nav-center-links" className="hidden lg:flex items-center gap-1 bg-[#0D111A] p-1 rounded-xl border border-white/[0.08]">
          <button
            id="nav-tab-analyze"
            onClick={() => onNavigate('landing')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'landing' || currentView === 'analysis'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Analyze</span>
          </button>

          <button
            id="nav-tab-outliers"
            onClick={() => onNavigate('outliers')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'outliers'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-emerald-400" />
            <span>Outlier Radar</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-channels"
            onClick={() => onNavigate('channels')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'channels'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#94A3B8]" />
            <span>Channels</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
          </button>


          <button
            id="nav-tab-tracking"
            onClick={() => onNavigate('tracking')}
            className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'tracking'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-amber-400" />
            <span>Tracking</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
            {unreadAlerts > 0 && (
              <span className="px-1.5 py-px rounded-full text-[10px] font-bold bg-[#FF0000] text-white leading-none">
                {unreadAlerts}
              </span>
            )}
          </button>

          <button
            id="nav-tab-history"
            onClick={() => onNavigate('history')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'history'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <History className="w-3.5 h-3.5 text-[#94A3B8]" />
            <span>History</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-mcp"
            onClick={() => onNavigate('mcp')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'mcp'
                ? 'bg-[#151C2A] text-[#F8FAFC] shadow-sm border border-white/[0.08]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.03]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#818CF8]" />
            <span>API & MCP</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-pricing"
            onClick={() => openPricingModal()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-amber-300 hover:text-amber-200 hover:bg-amber-400/10 transition-all cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span>Pricing</span>
          </button>
        </nav>

        {/* RIGHT: Actions & Billing Status */}
        <div id="nav-right-actions" className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Quick Search */}
          <button
            id="nav-btn-search"
            onClick={onOpenSearch}
            className="hidden lg:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#94A3B8] bg-[#0D111A] hover:bg-[#151C2A] border border-white/[0.08] hover:border-white/20 rounded-lg transition-colors cursor-pointer"
            title="Search channels (⌘K)"
          >
            <Search className="w-3.5 h-3.5 text-[#64748B]" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden sm:inline px-1.5 py-0.5 text-[10px] font-mono bg-white/[0.06] text-[#64748B] rounded border border-white/[0.08]">
              ⌘K
            </kbd>
          </button>

          {/* Owner-Only Gift Access Button (invisible to everyone except profblackie001@gmail.com) */}
          {isSuperAdmin && onOpenAdminGift && (
            <button
              id="nav-btn-admin-gift"
              type="button"
              onClick={onOpenAdminGift}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 transition-all cursor-pointer"
              title="Owner Panel: Grant or revoke free Creator/Pro access"
            >
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Gift Access</span>
            </button>
          )}

          {/* Subscription / Plan Pill */}
          {isPaid ? (
            <button
              id="nav-pill-subscription"
              onClick={openBillingModal}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#6366F1]/15 hover:bg-[#6366F1]/25 border border-[#6366F1]/40 text-[#818CF8] transition-all cursor-pointer"
              title="Manage Subscription & Limits"
            >
              <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>{paidPlanBadge}</span>
            </button>
          ) : (
            <button
              id="nav-btn-upgrade-header"
              onClick={() => openPricingModal('creator')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#4F46E5] hover:to-[#7C3AED] text-white shadow-sm hover:shadow-[0_0_12px_rgba(99,102,241,0.4)] transition-all cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span className="hidden sm:inline">Upgrade</span>
              <span className="sm:hidden">Plans</span>
            </button>
          )}

          {/* Settings */}
          <button
            id="nav-btn-settings"
            onClick={onOpenSettings}
            className="hidden lg:block p-2 text-[#94A3B8] hover:text-[#F8FAFC] bg-[#0D111A] hover:bg-[#151C2A] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Google Account Sign-In / Profile Menu */}
          {user ? (
            <div className="relative">
              <button
                id="nav-user-avatar"
                type="button"
                onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                className="relative flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-[#0D111A] border border-emerald-500/30 hover:border-emerald-400/60 text-[#F8FAFC] text-xs font-semibold transition-colors cursor-pointer"
                title={`Signed in as ${user.email || user.displayName}`}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-6 h-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#6366F1]/40 to-[#10B981]/30 flex items-center justify-center text-[10px]">
                    {userInitials}
                  </span>
                )}
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#38BDF8] animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[#10B981]" />
                )}
              </button>

              {isAccountMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-[#111827] border border-white/[0.12] rounded-xl shadow-2xl p-3 space-y-2.5 z-50">
                  <div className="pb-2 border-b border-white/[0.08]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#10B981]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Account & Cloud Sync Active</span>
                    </div>
                    <p className="text-xs font-semibold text-[#F8FAFC] mt-1 truncate">
                      {user.displayName || 'Creator'}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate">{user.email}</p>
                    <p className="text-[10px] font-mono text-[#64748B] mt-1">
                      {cloudAnalyses.length} channels • {cloudSkills.length} build skills synced
                    </p>
                  </div>
                  {isSuperAdmin && onOpenAdminGift && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        onOpenAdminGift();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      <span>Gift Free Access (Owner)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      openBillingModal();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#E2E8F0] hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Manage Plan ({currentTier.toUpperCase()})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      void signOutCloud();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              id="nav-btn-cloud-signin"
              type="button"
              onClick={() => onNavigate('auth')}
              disabled={isSigningIn}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                currentView === 'auth'
                  ? 'bg-[#6366F1] border-[#6366F1] text-white'
                  : 'bg-[#0D111A] hover:bg-[#151C2A] border-white/[0.12] hover:border-[#6366F1]/50 text-[#F8FAFC]'
              }`}
              title="Sign in or create an account to sync across phone and computer"
            >
              {isSigningIn ? (
                <Loader2 className="w-3.5 h-3.5 text-[#6366F1] animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5 text-[#818CF8]" />
              )}
              <span>{isSigningIn ? 'Signing in...' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile/tablet horizontal navigation strip (< lg) */}
      <nav
        id="nav-mobile-links"
        className="flex lg:hidden items-center gap-1.5 px-3 h-11 border-t border-white/[0.06] bg-[#0B0F19]/95 overflow-x-auto scrollbar-none"
      >
        <button
          onClick={() => onNavigate('landing')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'landing' || currentView === 'analysis'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
          <span>Analyze</span>
        </button>

        <button
          onClick={() => onNavigate('outliers')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'outliers'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-emerald-400" />
          <span>Outlier Radar</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={() => onNavigate('channels')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'channels'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span>Channels</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
        </button>


        <button
          onClick={() => onNavigate('tracking')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'tracking'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <Bell className="w-3.5 h-3.5 text-amber-400" />
          <span>Tracking</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
          {unreadAlerts > 0 && (
            <span className="px-1.5 py-px rounded-full text-[10px] font-bold bg-[#FF0000] text-white leading-none">
              {unreadAlerts}
            </span>
          )}
        </button>

        <button
          onClick={() => onNavigate('history')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'history'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <History className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span>History</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={() => onNavigate('mcp')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'mcp'
              ? 'bg-[#151C2A] text-[#F8FAFC] border border-white/[0.1]'
              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#818CF8]" />
          <span>API & MCP</span>{!user && <Lock className="w-3 h-3 text-[#64748B]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={onOpenSearch}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-all cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-all cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>

        <button
          onClick={() => openPricingModal()}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-300 hover:bg-amber-400/10 transition-all cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
          <span>Pricing</span>
        </button>

        {isSuperAdmin && onOpenAdminGift && (
          <button
            onClick={onOpenAdminGift}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 transition-all cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-amber-400" />
            <span>Gift Access</span>
          </button>
        )}

        {user ? (
          <button
            onClick={() => {
              void signOutCloud();
              onNavigate('auth');
            }}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 hover:bg-rose-500/10 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            onClick={() => onNavigate('auth')}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'auth'
                ? 'bg-[#6366F1] text-white'
                : 'text-[#818CF8] bg-[#6366F1]/10 border border-[#6366F1]/30'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In / Sign Up</span>
          </button>
        )}
      </nav>
    </header>
  );
};

