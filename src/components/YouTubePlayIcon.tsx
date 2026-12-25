import React from 'react';

interface YouTubePlayIconProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  glow?: boolean;
}

export const YouTubePlayIcon: React.FC<YouTubePlayIconProps> = ({
  className = '',
  size = 'md',
  glow = false,
}) => {
  const sizeClasses = {
    sm: 'w-6 h-4',
    md: 'w-8 h-5.5',
    lg: 'w-10 h-7',
    xl: 'w-14 h-10',
  };

  return (
    <div
      id="yt-play-icon-container"
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 68 48"
        className={`${sizeClasses[size]} transition-transform duration-200`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="YouTube Play Icon"
      >
        {/* Official YouTube Red Rounded Rectangle */}
        <path
          d="M66.52 7.74C65.74 4.83 63.46 2.54 60.54 1.77 55.28 0.33 34 0.33 34 0.33S12.72 0.33 7.46 1.77C4.54 2.55 2.26 4.83 1.48 7.74 0.04 13 0 24 0 24s0.04 11 1.48 16.26c0.78 2.91 3.06 5.19 5.98 5.97C12.72 47.67 34 47.67 34 47.67s21.28 0 26.54-1.44c2.92-0.78 5.2-3.06 5.98-5.97 1.44-5.26 1.48-16.26 1.48-16.26s-0.04-11-1.48-16.26z"
          fill="#E03131"
        />
        {/* Play Triangle */}
        <path d="M45 24L27 13.5V34.5L45 24Z" fill="#FFFFFF" />
      </svg>
    </div>
  );
};

/**
 * ChannelDNA brand mark: two offset vertical bars linked by rungs —
 * a minimal DNA-helix / bar-chart hybrid. Ownable, no third-party glyph.
 */
export const BrandMark: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const dims = { sm: 'w-5 h-5', md: 'w-7 h-7', lg: 'w-10 h-10' }[size];
  return (
    <span
      aria-label="ChannelDNA"
      className={`inline-flex items-center justify-center shrink-0 rounded-[22%] bg-[#5E6AD2] ${dims} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none" aria-hidden="true">
        <path d="M7 3v18M17 3v18" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M7 7.5h10M7 12h10M7 16.5h10" stroke="#C7CCF5" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
};

export const YouTubeBrandBadge: React.FC<{ subtitle?: string; className?: string }> = ({
  subtitle = 'YouTube Channel Intelligence',
  className = '',
}) => {
  return (
    <div id="yt-brand-header" className={`flex items-center gap-3 ${className}`}>
      <YouTubePlayIcon size="md" />
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-none">
          <span className="text-lg font-bold tracking-tight text-[#FAFAFA]">
            ChannelDNA
          </span>
        </div>
        {subtitle && (
          <span className="text-xs font-medium text-[#8F8F98] tracking-wide mt-0.5">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
