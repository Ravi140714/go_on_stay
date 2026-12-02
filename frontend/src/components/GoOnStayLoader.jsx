import React from 'react';

/**
 * GoOnStayLoader – Premium Branded Loading Animation
 *
 * Exact Design Layout:
 *                 ●  ●  ●
 *                GoOnStay
 *
 * Features:
 * - Three horizontally aligned dots in a single row
 * - Dot 1, Dot 2, Dot 3 bounce sequentially with smooth CSS keyframes
 * - GoOnStay brand text positioned directly BELOW the three dots
 * - Both dots and brand text are perfectly center-aligned horizontally
 * - GoOnStay brand blue (#0284C7)
 * - Supports fullscreen, page transition fallback, section, and inline modes
 * - Accessible with prefers-reduced-motion
 */
const GoOnStayLoader = ({
  fullScreen = false,
  variant = 'page', // 'fullscreen' | 'page' | 'inline' | 'section'
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
  textClassName = '',
  dotsClassName = '',
  showBrand = true,
  brandText = 'GoOnStay',
  dark = false,
  ariaLabel = 'Loading GoOnStay'
}) => {
  const isFullScreen = fullScreen || variant === 'fullscreen';
  const isInline = variant === 'inline';
  const isSection = variant === 'section';

  // Size configurations
  const sizeMap = {
    sm: {
      dot: 'w-2 h-2',
      gap: 'gap-1.5',
      text: 'text-sm font-black tracking-tight mt-2',
      container: isInline ? 'py-2' : isSection ? 'py-6' : 'min-h-[160px]'
    },
    md: {
      dot: 'w-2.5 h-2.5',
      gap: 'gap-2',
      text: 'text-lg sm:text-xl font-black tracking-tight mt-3',
      container: isInline ? 'py-4' : isSection ? 'py-10' : 'min-h-[45vh]'
    },
    lg: {
      dot: 'w-3 h-3',
      gap: 'gap-2.5',
      text: 'text-xl sm:text-2xl font-black tracking-tight mt-3.5',
      container: isInline ? 'py-6' : isSection ? 'py-14' : 'min-h-[65vh]'
    }
  };

  const currentSize = sizeMap[size] || sizeMap.md;

  const content = (
    <div
      className={`flex flex-col items-center justify-center text-center select-none ${className}`}
      role="status"
      aria-label={ariaLabel}
    >
      {/* 1. Exactly Three Dots Horizontally in a Single Row */}
      <div
        className={`flex items-center justify-center ${currentSize.gap} ${dotsClassName}`}
        aria-hidden="true"
      >
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
      </div>

      {/* 2. GoOnStay Brand Name Directly BELOW the Dots */}
      {showBrand && (
        <span
          className={`font-black tracking-tight ${currentSize.text} ${textClassName}`}
        >
          {brandText === 'GoOnStay' ? (
            <span className="inline-flex items-center tracking-tight">
              <span className={dark ? 'text-white' : 'text-slate-900'}>Go</span>
              <span className="text-[#8B63B5]">On</span>
              <span className={dark ? 'text-white' : 'text-slate-900'}>Stay</span>
            </span>
          ) : (
            <span className={dark ? 'text-white' : 'text-black'}>{brandText}</span>
          )}
        </span>
      )}
      <span className="sr-only">Loading...</span>
    </div>
  );

  // Full Screen Overlay Mode
  if (isFullScreen) {
    return (
      <div
        className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center ${
          dark ? 'bg-slate-950/95 text-white' : 'bg-white/95 text-slate-900'
        } backdrop-blur-sm transition-all duration-300`}
        style={{ pointerEvents: 'auto' }}
      >
        {content}
      </div>
    );
  }

  // Inline / Section / Page Container Mode
  return (
    <div
      className={`w-full flex flex-col items-center justify-center ${currentSize.container} ${
        dark ? 'bg-slate-900 text-white' : 'bg-transparent text-slate-900'
      }`}
    >
      {content}
    </div>
  );
};

export default GoOnStayLoader;
