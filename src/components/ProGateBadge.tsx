import React from 'react';
import { Lock, Sparkles, Zap } from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';

interface ProGateBadgeProps {
  featureName?: string;
  size?: 'sm' | 'md';
  variant?: 'pill' | 'button' | 'inline';
  className?: string;
}

export const ProGateBadge: React.FC<ProGateBadgeProps> = ({
  featureName,
  size = 'sm',
  variant = 'pill',
  className = '',
}) => {
  const { isPro, openPricingModal } = useSubscription();

  if (isPro) {
    return null;
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          openPricingModal('pro');
        }}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white hover:from-[#4F46E5] hover:to-[#7C3AED] shadow-sm hover:shadow-[0_0_12px_rgba(99,102,241,0.4)] transition-all cursor-pointer ${className}`}
        title={`Unlock ${featureName || 'this feature'} with Creator Pro`}
      >
        <Sparkles className="w-3 h-3 text-amber-300" />
        <span>Unlock with Pro</span>
      </button>
    );
  }

  if (variant === 'inline') {
    return (
      <span
        onClick={(e) => {
          e.stopPropagation();
          openPricingModal('pro');
        }}
        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 border border-amber-400/20 px-1.5 py-0.5 rounded cursor-pointer hover:bg-amber-400/20 transition-colors ${className}`}
        title="Requires Creator Pro"
      >
        <Lock className="w-2.5 h-2.5" />
        PRO
      </span>
    );
  }

  return (
    <span
      onClick={(e) => {
        e.stopPropagation();
        openPricingModal('pro');
      }}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30 cursor-pointer hover:border-amber-400/60 hover:text-amber-200 transition-all ${
        size === 'sm' ? 'text-[9px] px-1.5' : 'text-[11px] px-2.5 py-1'
      } ${className}`}
    >
      <Zap className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
      <span>PRO</span>
    </span>
  );
};
