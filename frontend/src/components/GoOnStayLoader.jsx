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

  const iconSizeMap = {
    sm: 'w-9 h-9 mb-1.5',
    md: 'w-12 h-12 mb-2',
    lg: 'w-14 h-14 mb-2.5',
  };

  const content = (
    <div
      className={`flex flex-col items-center justify-center text-center select-none ${className}`}
      role="status"
      aria-label={ariaLabel}
    >
      <style>{`
        @keyframes goonstayWalkBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2.5px); }
        }
        @keyframes goonstayLegSwingA {
          0%, 100% { transform: rotate(-16deg); }
          50% { transform: rotate(16deg); }
        }
        @keyframes goonstayLegSwingB {
          0%, 100% { transform: rotate(16deg); }
          50% { transform: rotate(-16deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .goonstay-walker, .goonstay-leg-a, .goonstay-leg-b {
            animation: none !important;
          }
        }
      `}</style>

      {/* 1. Walking Person Carrying a Bag ABOVE the Three Dots */}
      <div className={`${iconSizeMap[size] || iconSizeMap.md} flex items-center justify-center`} aria-hidden="true">
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full goonstay-walker"
          style={{ animation: 'goonstayWalkBob 0.7s ease-in-out infinite' }}
        >
          {/* Back Leg (trousers + shoe) */}
          <g
            className="goonstay-leg-b"
            style={{ transformOrigin: '31px 36px', animation: 'goonstayLegSwingB 0.7s ease-in-out infinite' }}
          >
            <path
              d="M30 35 L35 50"
              stroke={dark ? '#94A3B8' : '#334155'}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <ellipse cx="36.5" cy="52" rx="3.2" ry="1.8" fill={dark ? '#E2E8F0' : '#0F172A'} />
          </g>

          {/* Back Arm */}
          <path
            d="M32 22 L38 30"
            stroke={dark ? '#CBD5E1' : '#6D4C96'}
            strokeWidth="3.6"
            strokeLinecap="round"
          />

          {/* Trolley Bag beside the person (parallel, upright) */}
          <g>
            <line
              x1="39"
              y1="30"
              x2="42"
              y2="36"
              stroke={dark ? '#CBD5E1' : '#475569'}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect
              x="36"
              y="36"
              width="12"
              height="15.5"
              rx="2.5"
              fill={dark ? '#CBD5E1' : '#1E293B'}
            />
            <rect x="38.5" y="38.5" width="7" height="3.5" rx="1" fill={dark ? '#94A3B8' : '#334155'} />
            <line x1="39.5" y1="44" x2="39.5" y2="49" stroke={dark ? '#475569' : '#94A3B8'} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="44.5" y1="44" x2="44.5" y2="49" stroke={dark ? '#475569' : '#94A3B8'} strokeWidth="1.2" strokeLinecap="round" />
            <circle cx="39" cy="53" r="2" fill={dark ? '#FFFFFF' : '#8B63B5'} />
            <circle cx="45" cy="53" r="2" fill={dark ? '#FFFFFF' : '#8B63B5'} />
          </g>

          {/* Front Leg (trousers + shoe) */}
          <g
            className="goonstay-leg-a"
            style={{ transformOrigin: '30px 36px', animation: 'goonstayLegSwingA 0.7s ease-in-out infinite' }}
          >
            <path
              d="M30 35 L25 50"
              stroke={dark ? '#E2E8F0' : '#1E293B'}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <ellipse cx="26.5" cy="52" rx="3.4" ry="1.8" fill={dark ? '#FFFFFF' : '#0F172A'} />
          </g>

          {/* Torso (Jacket / Shirt) */}
          <path
            d="M27 20 C27 18.5 28.5 17.5 30.5 17.5 C32.5 17.5 34 18.5 34 20 L33.5 35.5 C33.5 36.5 32.5 37 31 37 H29.5 C28 37 27 36.5 27 35.5 Z"
            fill={dark ? '#FFFFFF' : '#8B63B5'}
          />

          {/* Front/Side Arm holding Trolley Handle */}
          <path
            d="M33 21 L39 30"
            stroke={dark ? '#E2E8F0' : '#FDBA74'}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="39" cy="30" r="1.8" fill={dark ? '#FFFFFF' : '#FDBA74'} />

          {/* Head + Hair */}
          <circle cx="31" cy="11.5" r="4.6" fill={dark ? '#F8FAFC' : '#FDBA74'} />
          <path
            d="M26.5 11 C26.5 7.8 28.8 6.2 31.5 6.5 C34.2 6.8 35.6 8.5 35.4 10.5 C33.8 9.2 31.5 9 29.2 9.5 C28 9.8 27.1 10.4 26.5 11 Z"
            fill={dark ? '#94A3B8' : '#1E293B'}
          />
        </svg>
      </div>

      {/* 2. Exactly Three Dots Horizontally in a Single Row */}
      <div
        className={`flex items-center justify-center ${currentSize.gap} ${dotsClassName}`}
        aria-hidden="true"
      >
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
        <span className={`goonstay-dot ${dark ? 'bg-white' : 'bg-[#8B63B5]'} ${currentSize.dot}`} />
      </div>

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
