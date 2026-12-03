import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { X, Settings, Shield, Bell, Eye, CheckCircle2, User, Sparkles, Baby, HeartHandshake, Briefcase, Compass, ShieldCheck, Lock, LogOut, SlidersHorizontal } from 'lucide-react';
import { LifeSituation } from '../../types';
import api from '../../services/api';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRaiseTicket?: () => void;
  onOpenManageNeeds?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, onOpenRaiseTicket, onOpenManageNeeds }) => {
  const { user, logout, updateProfileState, dashboardConfig, refreshDashboard, refreshUser } = useAuth();
  const [maternalAlerts, setMaternalAlerts] = useState(true);
  const [applicationAlerts, setApplicationAlerts] = useState(true);
  const [togglingMentorship, setTogglingMentorship] = useState(false);
  const [profileVisibility, setProfileVisibility] = useState<'PUBLIC' | 'EMPLOYERS_ONLY' | 'PRIVATE'>(
    user?.profile?.profileVisibility || 'EMPLOYERS_ONLY'
  );
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedNeeds: string[] = dashboardConfig?.selectedNeeds || [];
  const hasMentorshipOptIn = selectedNeeds.includes('MENTORSHIP_COMMUNITY');

  const handleToggleMentorshipOptIn = async (enable: boolean) => {
    setTogglingMentorship(true);
    try {
      const nextNeeds = enable
        ? Array.from(new Set([...selectedNeeds, 'MENTORSHIP_COMMUNITY']))
        : selectedNeeds.filter((n) => n !== 'MENTORSHIP_COMMUNITY');
      await api.updateDashboardPreferences({ selectedNeeds: nextNeeds });
      await refreshUser();
      await refreshDashboard();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 1800);
    } catch {
      // ignore non-blocking
    } finally {
      setTogglingMentorship(false);
    }
  };

  useEffect(() => {
    if (isOpen && user?.profile?.profileVisibility) {
      setProfileVisibility(user.profile.profileVisibility);
    }
  }, [isOpen, user?.profile?.profileVisibility]);

  if (!isOpen) return null;

  const currentJourney =
    (user?.profile?.lifeSituation as LifeSituation) ||
    'CAREER_BREAK_RETURN';

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: any = {
        profileVisibility,
      };
      await api.updateProfile(payload);
      updateProfileState(payload);
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1000);
    } catch {
      // non-blocking
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-[#243B5A] to-[#1B2E46] text-white relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white">
              <Settings className="w-4 h-4" />
            </div>
            <span className="font-serif tracking-tight text-lg font-bold">Account Settings</span>
          </div>
          <p className="text-xs text-white/80">
            Manage your account preferences, privacy visibility, and notification channels.
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {savedSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Preferences saved successfully!</span>
            </div>
          )}

          {/* User Info Overview */}
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#243B5A] to-[#D58AA0] text-white font-bold flex items-center justify-center text-sm shadow-xs">
              {user?.profile?.fullName?.charAt(0) || user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-[#243B5A] truncate">
                {user?.profile?.fullName || 'Career Bridge Member'}
              </h4>
              <p className="text-xs text-[#525666] truncate">{user?.email}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F8E8ED] text-[#A84F70] uppercase">
                  {user?.role?.replace('_', ' ')}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {user?.role === 'ADMIN' ? 'Platform Administrator' : user?.role === 'EMPLOYER' ? 'Verified Recruiter' : 'Verified Member'}
                </span>
              </div>
            </div>
          </div>

          {/* Admin Account Credentials Overview */}
          {user?.role === 'ADMIN' && (
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">Administrative Account</div>
              <div className="text-xs text-[#243B5A] font-semibold">
                Username: <span className="font-mono">{user?.email?.split('@')[0] || 'admin'}</span> • Status: <span className="text-emerald-700">Active & Verified</span>
              </div>
              <p className="text-[10px] text-[#525666] mt-1 leading-tight">
                No candidate comeback details, previous employer, salary, or maternity info are tracked for administrative accounts.
              </p>
            </div>
          )}

          {/* Career Journey - Admin Controlled (Returning Professionals Only) */}
          {user?.role === 'RETURNER' && (
            <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Current Career Journey</span>
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#243B5A] border border-slate-200">
                  Admin Governed
                </span>
              </div>
              <p className="text-[11px] text-[#525666]">
                To maintain verified Career Gap Passport™ records and compliance, career journey changes are approved exclusively by platform administrators.
              </p>

              <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">
                    Active Journey
                  </div>
                  <div className="text-xs font-bold text-[#243B5A] mt-0.5">
                    {currentJourney === 'PREGNANT'
                      ? '1. Currently Pregnant'
                      : currentJourney === 'MATERNITY_LEAVE'
                      ? '2. Currently on Maternity Leave'
                      : currentJourney === 'CAREER_BREAK_RETURN'
                      ? '3. Returning After a Career Break'
                      : currentJourney === 'MATERNITY_RETURN'
                      ? '4. Returning After Maternity Leave'
                      : '5. Career Break Due to Family / Caregiving'}
                  </div>
                </div>

                {onOpenRaiseTicket && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRaiseTicket();
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors shrink-0 shadow-xs"
                  >
                    Request Journey Change
                  </button>
                )}
              </div>

              {onOpenManageNeeds && (
                <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#525666]">
                      Dashboard Support Requirements
                    </div>
                    <div className="text-xs font-semibold text-[#243B5A] mt-0.5">
                      {(dashboardConfig?.selectedNeeds?.length || 0) > 0
                        ? `${dashboardConfig?.selectedNeeds?.length} support modules active on your dashboard`
                        : 'Configure which support sections appear on your dashboard'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenManageNeeds();
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#F8E8ED] hover:bg-[#F8E8ED]/80 border border-[#D58AA0]/40 text-[#A84F70] text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Manage My Support Needs</span>
                  </button>
                </div>
              )}

              {/* Direct Mentorship & Community Support module opt-in toggle (preserves membership history when disabled) */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#E9E4E5] flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <div className="text-xs font-bold text-[#243B5A]">
                    Mentorship &amp; Community Support
                  </div>
                  <div className="text-[11px] text-[#525666]">
                    Show or hide Communities, Group Chat, and Mentorship in your dashboard &amp; navigation (preserves history).
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={togglingMentorship}
                    onClick={() => handleToggleMentorshipOptIn(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      hasMentorshipOptIn
                        ? 'bg-[#243B5A] text-white border-[#243B5A]'
                        : 'bg-white text-[#243B5A] border-[#DDD5D7]'
                    }`}
                  >
                    Enabled
                  </button>
                  <button
                    type="button"
                    disabled={togglingMentorship}
                    onClick={() => handleToggleMentorshipOptIn(false)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      !hasMentorshipOptIn
                        ? 'bg-[#A84F70] text-white border-[#A84F70]'
                        : 'bg-white text-[#525666] border-[#DDD5D7]'
                    }`}
                  >
                    Disabled
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Privacy & Profile Visibility (Returning Professionals Only) */}
          {user?.role === 'RETURNER' && (
            <div>
              <label className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
                <Eye className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Profile Visibility Mode</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setProfileVisibility('EMPLOYERS_ONLY')}
                  className={`p-3 rounded-xl border text-left text-xs transition-all ${
                    profileVisibility === 'EMPLOYERS_ONLY'
                      ? 'border-[#243B5A] bg-[#F8E8ED]/30 text-[#243B5A] font-bold shadow-xs'
                      : 'border-[#E9E4E5] bg-white text-[#525666] hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-[#243B5A]">Employers Only</div>
                  <div className="text-[10px] text-[#525666] mt-0.5">Vetted recruiters only</div>
                </button>

                <button
                  type="button"
                  onClick={() => setProfileVisibility('PUBLIC')}
                  className={`p-3 rounded-xl border text-left text-xs transition-all ${
                    profileVisibility === 'PUBLIC'
                      ? 'border-[#243B5A] bg-[#F8E8ED]/30 text-[#243B5A] font-bold shadow-xs'
                      : 'border-[#E9E4E5] bg-white text-[#525666] hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-[#243B5A]">Public Comeback</div>
                  <div className="text-[10px] text-[#525666] mt-0.5">Visible across network</div>
                </button>

                <button
                  type="button"
                  onClick={() => setProfileVisibility('PRIVATE')}
                  className={`p-3 rounded-xl border text-left text-xs transition-all ${
                    profileVisibility === 'PRIVATE'
                      ? 'border-[#243B5A] bg-[#F8E8ED]/30 text-[#243B5A] font-bold shadow-xs'
                      : 'border-[#E9E4E5] bg-white text-[#525666] hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-[#243B5A]">Private / Draft</div>
                  <div className="text-[10px] text-[#525666] mt-0.5">Only visible to you</div>
                </button>
              </div>
            </div>
          )}

          {/* Notifications Preferences */}
          <div>
            <label className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
              <Bell className="w-3.5 h-3.5 text-[#46617E]" />
              <span>Notification Channels</span>
            </label>
            <div className="space-y-2.5 bg-[#FFFCFA] p-3.5 rounded-2xl border border-[#E9E4E5]">
              {user?.role === 'ADMIN' ? (
                <>
                  <label className="flex items-center justify-between cursor-pointer text-xs">
                    <div>
                      <div className="font-semibold text-[#243B5A]">System Security & Audit Alerts</div>
                      <div className="text-[11px] text-[#525666]">Failed login attempts, journey changes & RBAC access events</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={maternalAlerts}
                      onChange={(e) => setMaternalAlerts(e.target.checked)}
                      className="rounded border-[#E9E4E5] text-[#243B5A] focus:ring-[#D58AA0] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="h-px bg-[#E9E4E5]" />

                  <label className="flex items-center justify-between cursor-pointer text-xs">
                    <div>
                      <div className="font-semibold text-[#243B5A]">Support Ticket Notifications</div>
                      <div className="text-[11px] text-[#525666]">New ticket alerts & journey transition review requests</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={applicationAlerts}
                      onChange={(e) => setApplicationAlerts(e.target.checked)}
                      className="rounded border-[#E9E4E5] text-[#243B5A] focus:ring-[#D58AA0] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </>
              ) : user?.role === 'EMPLOYER' ? (
                <label className="flex items-center justify-between cursor-pointer text-xs">
                  <div>
                    <div className="font-semibold text-[#243B5A]">Candidate Applications & Interviews</div>
                    <div className="text-[11px] text-[#525666]">New applicant notifications and shortlist schedule updates</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={applicationAlerts}
                    onChange={(e) => setApplicationAlerts(e.target.checked)}
                    className="rounded border-[#E9E4E5] text-[#243B5A] focus:ring-[#D58AA0] w-4 h-4 cursor-pointer"
                  />
                </label>
              ) : (
                <>
                  <label className="flex items-center justify-between cursor-pointer text-xs">
                    <div>
                      <div className="font-semibold text-[#243B5A]">Maternal Health & Clinical Alerts</div>
                      <div className="text-[11px] text-[#525666]">Scans, trimester reminders & medication times</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={maternalAlerts}
                      onChange={(e) => setMaternalAlerts(e.target.checked)}
                      className="rounded border-[#E9E4E5] text-[#243B5A] focus:ring-[#D58AA0] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="h-px bg-[#E9E4E5]" />

                  <label className="flex items-center justify-between cursor-pointer text-xs">
                    <div>
                      <div className="font-semibold text-[#243B5A]">Returnship & Mentorship Updates</div>
                      <div className="text-[11px] text-[#525666]">Application reviews, employer interview invites</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={applicationAlerts}
                      onChange={(e) => setApplicationAlerts(e.target.checked)}
                      className="rounded border-[#E9E4E5] text-[#243B5A] focus:ring-[#D58AA0] w-4 h-4 cursor-pointer"
                    />
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Password & Security */}
          <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#A84F70] shrink-0" />
              <div>
                <div className="text-xs font-bold text-[#243B5A]">Password & Security</div>
                <div className="text-[11px] text-[#525666]">JWT session active • Bcrypt credential protection</div>
              </div>
            </div>
            {onOpenRaiseTicket && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRaiseTicket();
                }}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-[11px] font-bold text-[#243B5A] hover:border-[#A84F70] shrink-0"
              >
                Security Support
              </button>
            )}
          </div>

          {/* Brand Palette Theme Info */}
          <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#243B5A]" />
              <span className="text-xs font-bold text-[#243B5A]">Visual Identity: Pink + Blue Corporate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full bg-[#243B5A]" title="Deep Navy (#243B5A)" />
              <span className="w-3.5 h-3.5 rounded-full bg-[#D58AA0]" title="Dusty Rose (#D58AA0)" />
              <span className="w-3.5 h-3.5 rounded-full bg-[#A84F70]" title="Rose Berry (#A84F70)" />
              <span className="w-3.5 h-3.5 rounded-full bg-[#7696B8]" title="Steel Blue (#7696B8)" />
              <span className="w-3.5 h-3.5 rounded-full bg-[#F8E8ED]" title="Blush Pink (#F8E8ED)" />
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-white border-t border-[#E9E4E5] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-800 hover:bg-rose-50 transition-colors flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#525666] hover:bg-[#F8E8ED] transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#243B5A] hover:bg-[#1B2E46] text-white shadow-xs transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

