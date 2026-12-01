import React from 'react';

interface CareerBridgeLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  variant?: 'light' | 'dark';
}

export const CareerBridgeLogo: React.FC<CareerBridgeLogoProps> = ({
  className = '',
  size = 'md',
  showText = true,
  showTagline = false,
  variant = 'light',
}) => {
  const iconSizeClasses = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
    xl: 'w-14 h-14',
  };

  const textSizeClasses = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
    xl: 'text-2xl',
  };

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Modern Career Bridge Symbol: Bridge Arch + Rising Comeback Trajectory */}
      <div
        className={`${iconSizeClasses[size]} rounded-xl bg-gradient-to-tr from-[#243B5A] via-[#1B2E46] to-[#A84F70] flex items-center justify-center p-1.5 shadow-md shadow-[#243B5A]/15 border border-[#D58AA0]/20 shrink-0 group-hover:scale-105 transition-all`}
        aria-label="Career Bridge Logo"
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <defs>
            <linearGradient id="cbBridgeGrad" x1="6" y1="32" x2="34" y2="10" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F8E8ED" />
              <stop offset="0.5" stopColor="#D58AA0" />
              <stop offset="1" stopColor="#FFFFFF" />
            </linearGradient>
            <linearGradient id="cbStarGrad" x1="26" y1="6" x2="36" y2="16" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#D58AA0" />
            </linearGradient>
          </defs>

          {/* Foundation Base / Ground Line */}
          <path
            d="M8 32H32"
            stroke="white"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.4"
          />

          {/* Modern Architectural Bridge Arch: Represents the transition & support */}
          <path
            d="M9 31C13 22 27 22 31 31"
            stroke="url(#cbBridgeGrad)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Ascending Comeback Swoosh: Represents women's upward career trajectory & resurgence */}
          <path
            d="M13 27C18 19 26 14 32 9"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Career Growth Star / Spark: Represents confidence, new opportunities & achievement */}
          <path
            d="M32 6L33.2 9.8L37 11L33.2 12.2L32 16L30.8 12.2L27 11L30.8 9.8L32 6Z"
            fill="url(#cbStarGrad)"
          />

          {/* Gentle empowerment arc */}
          <circle cx="16" cy="18" r="1.8" fill="#F8E8ED" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-serif ${textSizeClasses[size]} font-bold tracking-tight transition-colors leading-tight ${
                variant === 'dark'
                  ? 'text-white group-hover:text-[#F8E8ED]'
                  : 'text-[#243B5A] group-hover:text-[#1B2E46]'
              }`}
            >
              Career Bridge
            </span>
            <span
              className={`hidden xl:inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                variant === 'dark'
                  ? 'bg-white/15 text-white border-white/25'
                  : 'bg-[#F8E8ED] text-[#A84F70] border-[#D58AA0]/40'
              }`}
            >
              Comeback Hub
            </span>
          </div>
          {showTagline && (
            <span
              className={`text-[11px] font-medium -mt-0.5 tracking-tight ${
                variant === 'dark' ? 'text-[#E0F2FE]' : 'text-[#525666]'
              }`}
            >
              Career Break to Career Comeback
            </span>
          )}
        </div>
      )}
    </div>
  );
};

