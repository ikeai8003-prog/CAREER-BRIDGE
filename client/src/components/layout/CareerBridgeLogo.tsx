import React from 'react';
import markUrl from '../../assets/brand/careerbridge-mark.webp';

interface CareerBridgeLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  variant?: 'light' | 'dark';
}

/**
 * Brand logo: mother & child mark (from the official logo) + live wordmark text,
 * so it stays crisp at small sizes. Colours sampled from the official logo.
 */
export const CareerBridgeLogo: React.FC<CareerBridgeLogoProps> = ({
  className = '',
  size = 'md',
  showText = true,
  showTagline = false,
  variant = 'light',
}) => {
  const markSize = { sm: 'w-8 h-8 sm:w-9 sm:h-9', md: 'w-9 h-9 sm:w-11 sm:h-11', lg: 'w-12 h-12 sm:w-14 sm:h-14', xl: 'w-14 h-14 sm:w-16 sm:h-16' }[size];
  const textSize = { sm: 'text-base sm:text-lg', md: 'text-lg sm:text-xl', lg: 'text-xl sm:text-2xl', xl: 'text-2xl sm:text-3xl' }[size];

  return (
    <div className={`flex items-center gap-2 ${className}`} aria-label="CareerBridge">
      <img
        src={markUrl}
        alt={showText ? '' : 'CareerBridge'}
        className={`${markSize} shrink-0 object-contain ${variant === 'dark' ? 'rounded-lg bg-white p-0.5' : 'mix-blend-multiply'}`}
        draggable={false}
      />
      {showText && (
        <div className="flex flex-col leading-none">
          <span className={`${textSize} font-bold tracking-tight`}>
            <span className={variant === 'dark' ? 'text-white' : 'text-[#471C6B]'}>Career</span>
            <span className={variant === 'dark' ? 'text-[#F3B6CF]' : 'text-[#C3317A]'}>Bridge</span>
          </span>
          {showTagline && (
            <span className={`hidden sm:block text-[11px] italic font-medium mt-1 tracking-tight ${variant === 'dark' ? 'text-white/80' : 'text-[#471C6B]/80'}`}>
              Pause. Prepare. Progress.
            </span>
          )}
        </div>
      )}
    </div>
  );
};
