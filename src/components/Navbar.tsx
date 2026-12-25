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
      ? 'Pro'
       : 'Pro'
    : 'Creator';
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
      className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#0A0A0B]/90 backdrop-blur-md transition-colors"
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
              <span className="text-base sm:text-lg font-bold tracking-tight text-[#FAFAFA] group-hover:text-white transition-colors">
                ChannelDNA
              </span>
            </div>
          </div>
        </div>

        {/* CENTER: Navigation Links */}
        <nav id="nav-center-links" className="hidden lg:flex items-center gap-0.5">
          <button
            id="nav-tab-analyze"
            onClick={() => onNavigate('landing')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'landing' || currentView === 'analysis'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span>Analyze</span>
          </button>

          <button
            id="nav-tab-outliers"
            onClick={() => onNavigate('outliers')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'outliers'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span>Outlier Radar</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-channels"
            onClick={() => onNavigate('channels')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'channels'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#A8A8B0]" />
            <span>Channels</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
          </button>


          <button
            id="nav-tab-tracking"
            onClick={() => onNavigate('tracking')}
            className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'tracking'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span>Tracking</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
            {unreadAlerts > 0 && (
              <span className="px-1.5 py-px rounded-full text-xs font-bold bg-[#E03131] text-white leading-none">
                {unreadAlerts}
              </span>
            )}
          </button>

          <button
            id="nav-tab-history"
            onClick={() => onNavigate('history')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'history'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <History className="w-3.5 h-3.5 text-[#A8A8B0]" />
            <span>History</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-mcp"
            onClick={() => onNavigate('mcp')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              currentView === 'mcp'
                ? 'bg-white/[0.06] text-[#FAFAFA]'
                : 'text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span>API & MCP</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
          </button>

          <button
            id="nav-tab-pricing"
            onClick={() => openPricingModal()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#A8A8B0] hover:text-[#FAFAFA] hover:bg-white/[0.03] transition-all cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span>Pricing</span>
          </button>
        </nav>

        {/* RIGHT: Actions & Billing Status */}
        <div id="nav-right-actions" className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Quick Search */}
          <button
            id="nav-btn-search"
            onClick={onOpenSearch}
            className="hidden lg:flex items-center gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#A8A8B0] bg-[#101012] hover:bg-[#1B1B1E] border border-white/[0.08] hover:border-white/20 rounded-lg transition-colors cursor-pointer"
            title="Search channels (⌘K)"
          >
            <Search className="w-3.5 h-3.5 text-[#8F8F98]" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden sm:inline px-1.5 py-0.5 text-xs font-mono bg-white/[0.06] text-[#8F8F98] rounded border border-white/[0.08]">
              ⌘K
            </kbd>
          </button>

          {/* Subscription / Plan Pill */}
          {isPaid ? (
            <button
              id="nav-pill-subscription"
              onClick={openBillingModal}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-[#E4E4E7] transition-all cursor-pointer"
              title="Manage Subscription & Limits"
            >
              
              <span>{paidPlanBadge}</span>
            </button>
          ) : (
            <button
              id="nav-btn-upgrade-header"
              onClick={() => openPricingModal('creator')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#5E6AD2] hover:bg-[#4C58B8] text-white transition-all cursor-pointer"
            >
              
              <span className="hidden sm:inline">Upgrade</span>
              <span className="sm:hidden">Plans</span>
            </button>
          )}

          {/* Settings */}
          <button
            id="nav-btn-settings"
            onClick={onOpenSettings}
            className="hidden lg:block p-2 text-[#A8A8B0] hover:text-[#FAFAFA] bg-[#101012] hover:bg-[#1B1B1E] border border-white/[0.08] rounded-lg transition-colors cursor-pointer"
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
                className="relative flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-[#101012] border border-white/[0.12] hover:border-white/25 text-[#FAFAFA] text-xs font-semibold transition-colors cursor-pointer"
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
                  <span className="w-6 h-6 rounded-full bg-[#26262A] flex items-center justify-center text-xs">
                    {userInitials}
                  </span>
                )}
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#7DD3FC] animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[#8F8F98]" />
                )}
              </button>

              {isAccountMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-[#141416] border border-white/[0.12] rounded-xl p-3 space-y-2.5 z-50">
                  <div className="pb-2 border-b border-white/[0.08]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Account & Cloud Sync Active</span>
                    </div>
                    <p className="text-xs font-semibold text-[#FAFAFA] mt-1 truncate">
                      {user.displayName || 'Creator'}
                    </p>
                    <p className="text-xs text-[#A8A8B0] truncate">{user.email}</p>
                    <p className="text-xs font-mono text-[#8F8F98] mt-1">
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
                      <Gift className="w-3.5 h-3.5 text-[#8F8F98]" />
                      <span>Gift Free Access (Owner)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      openBillingModal();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-[#E4E4E7] hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-[#8F8F98]" />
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
                  ? 'bg-[#5E6AD2] border-[#5E6AD2] text-white'
                  : 'bg-[#101012] hover:bg-[#1B1B1E] border-white/[0.12] hover:border-white/[0.1] text-[#FAFAFA]'
              }`}
              title="Sign in or create an account to sync across phone and computer"
            >
              {isSigningIn ? (
                <Loader2 className="w-3.5 h-3.5 text-[#9BA3E8] animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5 text-[#8F8F98]" />
              )}
              <span>{isSigningIn ? 'Signing in...' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile/tablet horizontal navigation strip (< lg) */}
      <nav
        id="nav-mobile-links"
        className="flex lg:hidden items-center gap-1.5 px-3 h-11 border-t border-white/[0.06] bg-[#0E0E10]/95 overflow-x-auto scrollbar-none"
      >
        <button
          onClick={() => onNavigate('landing')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'landing' || currentView === 'analysis'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#8F8F98]" />
          <span>Analyze</span>
        </button>

        <button
          onClick={() => onNavigate('outliers')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'outliers'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-[#8F8F98]" />
          <span>Outlier Radar</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={() => onNavigate('channels')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'channels'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-[#A8A8B0]" />
          <span>Channels</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
        </button>


        <button
          onClick={() => onNavigate('tracking')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'tracking'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <Bell className="w-3.5 h-3.5 text-[#8F8F98]" />
          <span>Tracking</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
          {unreadAlerts > 0 && (
            <span className="px-1.5 py-px rounded-full text-xs font-bold bg-[#E03131] text-white leading-none">
              {unreadAlerts}
            </span>
          )}
        </button>

        <button
          onClick={() => onNavigate('history')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'history'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <History className="w-3.5 h-3.5 text-[#A8A8B0]" />
          <span>History</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={() => onNavigate('mcp')}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            currentView === 'mcp'
              ? 'bg-[#1B1B1E] text-[#FAFAFA] border border-white/[0.1]'
              : 'text-[#A8A8B0] hover:text-[#FAFAFA]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#8F8F98]" />
          <span>API & MCP</span>{!user && <Lock className="w-3 h-3 text-[#8F8F98]" aria-label="Sign in required" />}
        </button>

        <button
          onClick={onOpenSearch}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#A8A8B0] hover:text-[#FAFAFA] transition-all cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#A8A8B0] hover:text-[#FAFAFA] transition-all cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>

        <button
          onClick={() => openPricingModal()}
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#A8A8B0] hover:text-[#FAFAFA] transition-all cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 text-[#8F8F98]" />
          <span>Pricing</span>
        </button>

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
                ? 'bg-[#5E6AD2] text-white'
                : 'text-[#9BA3E8] bg-white/[0.04] border border-white/[0.1]'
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

