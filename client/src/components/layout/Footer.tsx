import React from 'react';
import { Heart, Shield, Compass } from 'lucide-react';
import { CareerBridgeLogo } from './CareerBridgeLogo';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full border-t border-[#E9E4E5] bg-white/80 backdrop-blur-sm mt-auto py-8 text-xs text-[#525666]">
      <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CareerBridgeLogo size="sm" showText={true} showTagline={false} />
            <span className="text-[#525666] mx-1">—</span>
            <span className="font-medium text-[#525666]">Career Break to Career Comeback</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <span className="flex items-center gap-1 text-[#243B5A]">
              <Compass className="w-3.5 h-3.5 text-[#A84F70]" />
              Career Gap Passport™
            </span>
            <span className="flex items-center gap-1 text-[#243B5A]">
              <Shield className="w-3.5 h-3.5 text-[#46617E]" />
              Privacy & Consent Protected
            </span>
            <span className="flex items-center gap-1 text-[#243B5A]">
              Built with <Heart className="w-3.5 h-3.5 text-[#A84F70] fill-[#A84F70]" /> for Women Returning to Work
            </span>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-[#E9E4E5] text-[11px] text-[#525666] text-center md:text-left">
          Career Bridge is a comprehensive career return ecosystem. Educational and AI recommendations do not replace professional legal, medical, or guaranteed recruitment agreements.
        </div>
      </div>
    </footer>
  );
};
