import React, { useState } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  Sparkles,
  ShieldCheck,
  Building2,
  Heart,
  Baby,
  Edit3,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LifeSituation } from '../../types';
import { ProfilePrivacySection } from './ProfilePrivacySection';
import { ManageSupportNeedsModal } from '../dashboard/ManageSupportNeedsModal';

interface UserProfileViewProps {
  onOpenRaiseTicket?: () => void;
  onOpenReportPlacement?: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  onOpenRaiseTicket,
  onOpenReportPlacement,
}) => {
  const { user, dashboardConfig } = useAuth();
  const profile = user?.profile;
  const [isManageNeedsOpen, setIsManageNeedsOpen] = useState(false);

  const selectedNeeds = dashboardConfig?.selectedNeeds || dashboardConfig?.supportRequirements || [];

  const currentJourney =
    (profile?.lifeSituation as LifeSituation) ||
    'CAREER_BREAK_RETURN';

  const isPlaced = Boolean(profile?.isPlaced);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* 1. Profile Header Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-[#D58AA0]/10 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start sm:items-center gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white font-bold flex items-center justify-center text-2xl sm:text-3xl shadow-sm shrink-0">
              {profile?.fullName?.charAt(0) || user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                <h1 className="font-playfair text-xl sm:text-2xl font-bold text-[#243B5A]">
                  {profile?.fullName || 'Career Bridge Member'}
                </h1>

                {isPlaced ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Placed Alumni
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />{' '}
                    {currentJourney === 'PREGNANT' ? 'Maternal Care Member' : 'Active Candidate'}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#525666] font-medium leading-relaxed">
                {profile?.headline ||
                  (currentJourney === 'PREGNANT'
                    ? 'Expecting Mother • Maternal Care & Wellness'
                    : 'Returning Professional • Preparing Career Comeback')}
              </p>

              <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#525666]">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#46617E]" />
                  {user?.email}
                </span>

                {profile?.phone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#A84F70]" />
                    {profile.phone}
                  </span>
                )}

                {profile?.preferredLocation && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#A84F70]" />
                    {profile.preferredLocation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {onOpenRaiseTicket && (
              <button
                type="button"
                onClick={onOpenRaiseTicket}
                className="px-4 py-2 rounded-xl bg-white border border-[#E9E4E5] hover:border-[#243B5A] text-[#243B5A] text-xs font-bold transition-colors shadow-2xs text-center"
              >
                {currentJourney === 'PREGNANT' ? 'Request Stage Update' : 'Request Journey Change'}
              </button>
            )}

            {!isPlaced && currentJourney !== 'PREGNANT' && onOpenReportPlacement && (
              <button
                type="button"
                onClick={onOpenReportPlacement}
                className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors shadow-2xs text-center flex items-center justify-center gap-1.5"
              >
                <Award className="w-3.5 h-3.5 text-[#D58AA0]" /> Confirm Placement
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Category & Journey Overview */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#525666] mb-4 flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#243B5A]" />
          <span>Current Category & Registration Details</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Registered Category</span>
            <div className="text-sm font-bold text-[#243B5A] mt-1 flex items-center gap-1.5">
              {currentJourney === 'PREGNANT' ? (
                <>
                  <Baby className="w-4 h-4 text-[#A84F70]" /> Pregnant Woman
                </>
              ) : currentJourney === 'MATERNITY_LEAVE' ? (
                <>
                  <Heart className="w-4 h-4 text-[#A84F70]" /> On Maternity Leave
                </>
              ) : (
                <>
                  <Briefcase className="w-4 h-4 text-[#243B5A]" /> On Career Break
                </>
              )}
            </div>
          </div>

          {currentJourney === 'PREGNANT' && (
            <>
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Pregnancy Stage</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1">
                  {profile?.pregnancyStage || 'Not Specified'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Expected Delivery</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1">
                  {profile?.expectedDeliveryDate || 'Not Specified'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Healthcare Focus</span>
                <div className="text-xs font-medium text-[#243B5A] mt-1 truncate">
                  {profile?.healthcareSupportPreferences || 'General Prenatal Wellness'}
                </div>
              </div>
            </>
          )}

          {currentJourney === 'MATERNITY_LEAVE' && (
            <>
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Leave Start Date</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1">
                  {profile?.leaveStartDate || 'Not Specified'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Expected Return</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1">
                  {profile?.expectedReturnDate || 'Not Specified'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Childcare Preference</span>
                <div className="text-xs font-medium text-[#243B5A] mt-1 truncate">
                  {profile?.childcarePreference || 'Near-office creche & hybrid'}
                </div>
              </div>
            </>
          )}

          {currentJourney === 'CAREER_BREAK_RETURN' && (
            <>
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Pre-Break Experience</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1">
                  {profile?.yearsExperience ? `${profile.yearsExperience} Years` : '0 Years'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Prior Employer</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1 truncate">
                  {profile?.previousCompany || 'Not Specified'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Break Reason</span>
                <div className="text-sm font-bold text-[#243B5A] mt-1 truncate">
                  {profile?.breakReason || 'Not Specified'}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Skills & Additional Support */}
        {currentJourney !== 'PREGNANT' && profile?.skills && (
          <div className="mt-4 pt-4 border-t border-[#E9E4E5]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block mb-2">
              Verified Skills & Core Strengths
            </span>
            <div className="flex flex-wrap gap-1.5">
              {profile.skills.split(',').map((skill, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFCFA] border border-[#E9E4E5] text-xs font-medium text-[#243B5A]"
                >
                  {skill.trim()}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2B. Support Requirements & Dashboard Personalization */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#525666] flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#A84F70]" />
              <span>Personalized Dashboard & Support Needs</span>
            </h3>
            <p className="text-xs text-[#525666] mt-1">
              Only the dashboard sections matching your selected support requirements are displayed on your CareerBridge home.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsManageNeedsOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#F8E8ED] hover:bg-[#F8E8ED]/80 border border-[#D58AA0]/40 text-[#A84F70] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Manage My Support Needs</span>
          </button>
        </div>

        {selectedNeeds.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {selectedNeeds.map((need) => (
              <span
                key={need}
                className="px-3 py-1 rounded-full bg-[#E8F0F8] border border-[#7696B8]/30 text-xs font-semibold text-[#243B5A]"
              >
                {need.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666]">
            No support requirements selected yet. Click <strong>Manage My Support Needs</strong> to choose what appears on your dashboard.
          </div>
        )}
      </div>

      {/* 3. DEDICATED PROFILE PRIVACY & ZERO-KNOWLEDGE DATA PROTECTION SECTION */}
      <ProfilePrivacySection onOpenRaiseTicket={onOpenRaiseTicket} />

      <ManageSupportNeedsModal
        isOpen={isManageNeedsOpen}
        onClose={() => setIsManageNeedsOpen(false)}
      />
    </div>
  );
};

