import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  calculateMaternityLeaveProgress,
  MaternityLeaveProgress,
} from '../utils/maternityLeaveCalculations';
import {
  Calendar,
  Clock,
  HeartHandshake,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Scale,
  Shield,
  Building2,
  Baby,
  Smile,
  Landmark,
  PiggyBank,
  Compass,
  ArrowRight,
  Info,
  CalendarCheck,
  CalendarClock,
  Users,
} from 'lucide-react';

interface MaternityLeaveDashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const MaternityLeaveDashboardPage: React.FC<MaternityLeaveDashboardPageProps> = ({
  onNavigate,
}) => {
  const { user, updateProfileState } = useAuth();
  const profile = user?.profile;

  const [loading, setLoading] = useState<boolean>(true);
  const [schemesCount, setSchemesCount] = useState<number>(2);

  // Sync latest profile on mount
  useEffect(() => {
    let isMounted = true;
    const fetchLatestProfile = async () => {
      try {
        setLoading(true);
        const [profileRes, schemesRes] = await Promise.allSettled([
          api.getProfile(),
          api.getSchemes(),
        ]);

        if (isMounted) {
          if (profileRes.status === 'fulfilled' && profileRes.value?.profile) {
            updateProfileState(profileRes.value.profile);
          }
          if (schemesRes.status === 'fulfilled' && Array.isArray(schemesRes.value)) {
            setSchemesCount(schemesRes.value.length);
          }
        }
      } catch (err) {
        // Silently use current auth state on network hiccup
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchLatestProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  // Compute dynamic timeline progress from user's actual profile dates
  const progress: MaternityLeaveProgress = calculateMaternityLeaveProgress({
    leaveStartDate: profile?.leaveStartDate,
    expectedReturnDate: profile?.expectedReturnDate,
    expectedDeliveryDate: profile?.expectedDeliveryDate,
    statutoryWeeks: 26,
  });

  const firstName = profile?.fullName?.trim()?.split(' ')[0] || 'Friend';

  return (
    <div className="space-y-6 animate-fade-in pb-16 font-sans">
      {/* ========================================================================= */}
      {/* 1. NORDIC CALM HERO BANNER                                               */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white shadow-xl">
        <div className="relative z-10 max-w-4xl">
          {/* Badge & Status Pill */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md text-[#E0F2FE]">
              <HeartHandshake className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Maternity Leave & Recovery Space</span>
            </span>

            {progress.status === 'IN_PROGRESS' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F766E]/40 text-[#E0F2FE] text-xs font-bold border border-[#0F766E]/50">
                <Clock className="w-3 h-3 text-[#E0F2FE]" />
                <span>Week {progress.currentWeekNumber} of {progress.totalPlannedWeeks}</span>
              </span>
            )}

            {progress.status === 'NOT_STARTED' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE]/20 text-[#E0F2FE] text-xs font-bold border border-[#E0F2FE]/40">
                <CalendarClock className="w-3 h-3" />
                <span>Starts in {progress.daysUntilStart} {progress.daysUntilStart === 1 ? 'day' : 'days'}</span>
              </span>
            )}

            {progress.status === 'COMPLETED' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/25 text-emerald-200 text-xs font-bold border border-emerald-400/30">
                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                <span>26-Week Statutory Period Completed</span>
              </span>
            )}

            {progress.status === 'NO_DATES' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/25 text-amber-200 text-xs font-bold border border-amber-400/30">
                <Info className="w-3 h-3 text-amber-300" />
                <span>Leave Dates Not Set</span>
              </span>
            )}
          </div>

          {/* Heading & Subtitle */}
          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
            Focus on Bonding, Rest & Healing, {firstName}
          </h1>

          <p className="mt-2 text-sm sm:text-base text-[#E0F2FE] leading-relaxed max-w-2xl">
            {progress.status === 'IN_PROGRESS' && (
              <>
                You have completed <strong>{progress.completedWeeks} {progress.completedWeeks === 1 ? 'week' : 'weeks'}</strong>
                {progress.completedAdditionalDays > 0 ? ` and ${progress.completedAdditionalDays} ${progress.completedAdditionalDays === 1 ? 'day' : 'days'}` : ''} of your planned maternity leave.
                {' '}There are <strong>{progress.remainingWeeks} {progress.remainingWeeks === 1 ? 'week' : 'weeks'}</strong>
                {progress.remainingAdditionalDays > 0 ? ` and ${progress.remainingAdditionalDays} ${progress.remainingAdditionalDays === 1 ? 'day' : 'days'}` : ''} remaining to recharge, bond with your baby, and plan your transition at your pace.
              </>
            )}
            {progress.status === 'NOT_STARTED' && (
              <>
                Your statutory maternity leave begins on <strong>{progress.startDateFormatted}</strong>. Use this preparatory window to finalize handover notes and set up post-natal recovery essentials.
              </>
            )}
            {progress.status === 'COMPLETED' && (
              <>
                Your planned statutory maternity leave duration has completed. When you feel ready, explore our flexible Return-to-Work roadmap, crèche benefits, and career comeback support.
              </>
            )}
            {progress.status === 'NO_DATES' && (
              <>
                Track your 26-week statutory entitlement under the Maternity Benefit Act, calculate your planned return date, and receive milestone reminders tailored to you.
              </>
            )}
          </p>

          {/* Dynamic Progress Bar */}
          {progress.hasValidStartDate && (
            <div className="mt-5 max-w-xl bg-black/25 backdrop-blur-md p-3.5 rounded-2xl border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#E0F2FE]">
                <span className="font-medium">
                  {progress.status === 'COMPLETED'
                    ? 'Maternity Leave Period Concluded'
                    : progress.status === 'NOT_STARTED'
                    ? 'Preparatory Window'
                    : `Leave Progress (${progress.elapsedDays} of ${progress.totalPlannedDays} Days)`}
                </span>
                <span className="font-bold text-white text-sm">{progress.percentage}%</span>
              </div>
              <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#D58AA0] via-[#F8E8ED] to-[#E0F2FE] rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Hero CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigate('maternity-leave-planner')}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#E0F2FE] transition-all shadow-xs flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>{progress.hasValidStartDate ? 'Adjust Leave Dates' : 'Set Leave Schedule'}</span>
            </button>
            <button
              onClick={() => onNavigate('maternity-postpartum')}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Baby className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Postpartum Care</span>
            </button>
            <button
              onClick={() => onNavigate('pregnancy-rights')}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Scale className="w-3.5 h-3.5 text-[#E0F2FE]" />
              <span>Maternity Rights</span>
            </button>
            <button
              onClick={() => onNavigate('schemes')}
              className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/30 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Landmark className="w-3.5 h-3.5 text-emerald-300" />
              <span>Maternity Schemes ({schemesCount})</span>
            </button>
          </div>
        </div>

        {/* Ambient Nordic Background Blur */}
        <div className="absolute -right-12 -bottom-12 w-80 h-80 rounded-full bg-[#0F766E]/20 blur-3xl pointer-events-none" />
        <div className="absolute top-0 right-1/4 w-60 h-60 rounded-full bg-[#E0F2FE]/10 blur-2xl pointer-events-none" />
      </div>

      {/* ========================================================================= */}
      {/* 2. DYNAMIC TIMELINE KEY METRICS                                           */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Planned Leave Start */}
        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">
              Leave Start Date
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-lg font-bold text-[#243B5A]">
              {progress.startDateFormatted || 'Not Configured'}
            </div>
            <div className="text-xs text-[#525666] mt-0.5">
              {progress.hasValidStartDate ? 'Officially recorded in profile' : 'Set to unlock dynamic timeline'}
            </div>
          </div>
        </div>

        {/* Expected Delivery Date */}
        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">
              Expected Delivery
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
              <Baby className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-lg font-bold text-[#243B5A]">
              {progress.deliveryDateFormatted || 'Recorded at Birth'}
            </div>
            <div className="text-xs text-[#525666] mt-0.5">
              {progress.deliveryDateFormatted ? 'Delivery reference milestone' : 'Optional prenatal anchor'}
            </div>
          </div>
        </div>

        {/* Expected Return Date */}
        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">
              Planned Return Date
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-lg font-bold text-[#243B5A]">
              {progress.returnDateFormatted || progress.statutoryEndDateFormatted || '26-Week Calibrated'}
            </div>
            <div className="text-xs text-[#525666] mt-0.5">
              {progress.isCustomReturnDate ? 'Custom agreed return date' : '26-week statutory window'}
            </div>
          </div>
        </div>

        {/* Statutory Leave Duration */}
        <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">
              Statutory Duration
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-lg font-bold text-[#243B5A]">
              {progress.totalPlannedWeeks} Weeks ({progress.totalPlannedDays} Days)
            </div>
            <div className="text-xs text-emerald-700 font-semibold mt-0.5">
              Maternity Benefit Act 2017 Entitlement
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MISSING DATES CALL-OUT (When applicable)                                */}
      {/* ========================================================================= */}
      {progress.status === 'NO_DATES' && (
        <div className="p-6 rounded-3xl bg-[#E0F2FE]/50 border border-[#0F766E]/30 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#243B5A]">Set your maternity leave schedule</h3>
              <p className="text-xs text-[#525666] mt-0.5 max-w-xl">
                Add your planned leave start date to automatically calculate your 26-week return date, track milestone phases, and ensure benefits alignment.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('maternity-leave-planner')}
            className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0 flex items-center gap-1.5"
          >
            <span>Configure Schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. DYNAMIC MATERNITY ROADMAP (5 PHASES)                                    */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F766E]" />
                <span>Maternity Leave Roadmap (26 Weeks Statutory)</span>
              </h2>
              <p className="text-xs text-[#525666] mt-0.5">
                Calibrated step-by-step progress from postpartum recovery to return-to-work reintegration
              </p>
            </div>
            <span className="text-xs font-bold text-[#0F766E] bg-[#E0F2FE] px-3 py-1 rounded-full border border-[#0F766E]/20">
              {progress.percentage}% Elapsed
            </span>
          </div>

          <div className="space-y-3">
            {progress.milestones.map((milestone) => {
              const isDone = milestone.status === 'COMPLETED';
              const isCurrent = milestone.status === 'CURRENT';

              return (
                <div
                  key={milestone.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    isCurrent
                      ? 'bg-[#E0F2FE]/40 border-[#0F766E]/50 shadow-xs'
                      : isDone
                      ? 'bg-emerald-50/50 border-emerald-200/70'
                      : 'bg-[#FFFCFA] border-[#E9E4E5]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : isCurrent ? (
                          <Clock className="w-4 h-4 text-[#0F766E] animate-pulse" />
                        ) : (
                          <div className="w-4 h-4 rounded-full border-2 border-[#777985]/40" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#243B5A]">
                            {milestone.weekRange}: {milestone.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#525666] mt-0.5 leading-relaxed">
                          {milestone.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                      {isDone && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                          Completed
                        </span>
                      )}
                      {isCurrent && (
                        <span className="text-[10px] font-bold text-[#0F766E] bg-white px-2 py-0.5 rounded border border-[#0F766E]/30">
                          Current Focus
                        </span>
                      )}
                      {!isDone && !isCurrent && (
                        <span className="text-[10px] font-bold text-[#525666] bg-white px-2 py-0.5 rounded border border-[#E9E4E5]">
                          Upcoming
                        </span>
                      )}

                      {milestone.actionTab && (
                        <button
                          onClick={() => {
                            if (milestone.actionTab === 'postpartum-recovery') onNavigate('maternity-postpartum');
                            else if (milestone.actionTab === 'infant-care') onNavigate('maternity-breastfeeding');
                            else if (milestone.actionTab === 'mental-health') onNavigate('maternity-mental-health');
                            else if (milestone.actionTab === 'childcare') onNavigate('maternity-childcare');
                            else if (milestone.actionTab === 'return-planner') onNavigate('maternity-return-planner');
                            else onNavigate('maternity-leave-planner');
                          }}
                          className="text-[11px] font-bold text-[#243B5A] hover:text-[#0F766E] transition-colors flex items-center gap-0.5"
                        >
                          <span>{milestone.actionLabel}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 5. LEGAL RIGHTS & WORKPLACE PROTECTION HIGHLIGHT                          */}
        {/* ========================================================================= */}
        <div className="space-y-6 flex flex-col justify-between">
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#525666]">
                Legal Security
              </span>
              <span className="text-xs font-bold text-[#0F766E] bg-[#E0F2FE] px-2.5 py-0.5 rounded-full border border-[#0F766E]/20">
                Statutory Guaranteed
              </span>
            </div>

            <div>
              <h3 className="font-playfair text-lg font-bold text-[#243B5A]">
                Maternity Benefit Act 2017 Highlights
              </h3>
              <p className="text-xs text-[#525666] mt-1 leading-relaxed">
                Key workplace protections every returning mother in India is legally entitled to receive.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>Section 12: Absolute Job Protection</span>
                </div>
                <p className="text-[#525666] mt-1 text-[11px]">
                  Employers cannot terminate or alter terms of employment during statutory maternity leave.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#243B5A]" />
                  <span>Section 11A: Mandatory Creche Facility</span>
                </div>
                <p className="text-[#525666] mt-1 text-[11px]">
                  Firms with 50+ staff must provide an accessible crèche and 4 permitted daily nursing visits.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Section 5(5): Work-from-Home Agreements</span>
                </div>
                <p className="text-[#525666] mt-1 text-[11px]">
                  Right to mutually negotiate remote or hybrid work following leave completion.
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigate('pregnancy-rights')}
              className="w-full py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center justify-center gap-1.5"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Review Complete Legal Rights</span>
            </button>
          </div>

          {/* Creche and Childcare Snapshot */}
          <div className="p-6 rounded-3xl bg-[#E0F2FE]/40 border border-[#0F766E]/20 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                Childcare Transition
              </span>
              <Building2 className="w-4 h-4 text-[#0F766E]" />
            </div>
            <h4 className="font-playfair text-base font-bold text-[#243B5A]">
              Corporate & Local Daycare Search
            </h4>
            <p className="text-xs text-[#525666] mt-1 leading-relaxed">
              Find vetted creches with CCTV parent access, pediatric first aid, and government accreditation.
            </p>
            <button
              onClick={() => onNavigate('maternity-childcare')}
              className="mt-3.5 inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
            >
              <span>Explore Daycare Options</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. QUICK NAVIGATION HUB FOR MATERNITY LEAVE MODULES                       */}
      {/* ========================================================================= */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#243B5A]">
            Maternity Leave & Recovery Toolkit
          </h2>
          <p className="text-xs text-[#525666] mt-0.5">
            Dedicated resources to support your physical healing, baby care essentials, and gradual career transition
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            onClick={() => onNavigate('maternity-leave-planner')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#0F766E] hover:bg-[#E0F2FE]/30 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Leave Planner</div>
              <div className="text-[10px] text-[#525666] mt-0.5">Statutory Dates</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate('maternity-postpartum')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#A84F70] hover:bg-[#F8E8ED]/30 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <HeartHandshake className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Postpartum Prep</div>
              <div className="text-[10px] text-[#525666] mt-0.5">Recovery Support</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate('pregnancy-rights')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#243B5A] hover:bg-[#E8F0F8]/30 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Legal Rights</div>
              <div className="text-[10px] text-[#525666] mt-0.5">2017 Benefit Act</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate('maternity-childcare')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#0F766E] hover:bg-[#E0F2FE]/30 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Creches & Daycare</div>
              <div className="text-[10px] text-[#525666] mt-0.5">Vetted Centers</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate('maternity-mental-health')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#A84F70] hover:bg-[#F8E8ED]/30 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <Smile className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Mental Wellbeing</div>
              <div className="text-[10px] text-[#525666] mt-0.5">Emotional Health</div>
            </div>
          </button>

          <button
            onClick={() => onNavigate('finance')}
            className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-emerald-600 hover:bg-emerald-50/40 transition-all text-left flex flex-col justify-between group"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
              <PiggyBank className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#243B5A]">Leave Pay & Budget</div>
              <div className="text-[10px] text-[#525666] mt-0.5">Financial Shield</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
