import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Save,
  Scale,
} from 'lucide-react';

interface MaternityLeavePlannerPageProps {
  onNavigate: (tab: string) => void;
}

export const MaternityLeavePlannerPage: React.FC<MaternityLeavePlannerPageProps> = ({
  onNavigate,
}) => {
  const { user, updateProfileState } = useAuth();
  const profile = user?.profile;

  const [leaveStartDate, setLeaveStartDate] = useState(profile?.leaveStartDate || '');
  const [expectedReturnDate, setExpectedReturnDate] = useState(profile?.expectedReturnDate || '');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(profile?.expectedDeliveryDate || '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    setLeaveStartDate(profile?.leaveStartDate || '');
    setExpectedReturnDate(profile?.expectedReturnDate || '');
    setExpectedDeliveryDate(profile?.expectedDeliveryDate || '');
  }, [profile?.leaveStartDate, profile?.expectedReturnDate, profile?.expectedDeliveryDate]);

  const computeRecommendedReturn = (start: string) => {
    if (!start) return '';
    const d = new Date(start);
    if (Number.isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + 26 * 7);
    return d.toISOString().slice(0, 10);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSaveMessage(null);
      const updated = await api.updateProfile({
        leaveStartDate: leaveStartDate || null,
        expectedReturnDate: expectedReturnDate || null,
        expectedDeliveryDate: expectedDeliveryDate || null,
      });
      if (updated?.profile) {
        updateProfileState(updated.profile);
      }
      setSaveMessage('Maternity leave schedule saved to your profile.');
    } catch (err: any) {
      setSaveMessage(err?.message || 'Unable to save leave schedule.');
    } finally {
      setSaving(false);
    }
  };

  const recommendedReturn = computeRecommendedReturn(leaveStartDate);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Calendar className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Maternity Leave Planner</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              26-Week Statutory Leave & Workplace Handover Planner
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Plan your pre-natal and post-natal leave dates, calculate your 26-week statutory return window, and keep HR timelines organized.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pregnancy-rights')}
            className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shrink-0"
          >
            <Scale className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Maternity Rights</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2 space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-[#243B5A]">Leave Dates & Delivery Window</h2>
            <p className="text-xs text-[#525666]">
              Saved directly to your CareerBridge profile for personalized reminders and benefits planning.
            </p>
          </div>

          {saveMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              {saveMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Expected Delivery Date
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Planned Leave Start Date
              </label>
              <input
                type="date"
                value={leaveStartDate}
                onChange={(e) => setLeaveStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Expected Return Date
              </label>
              <input
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
          </div>

          {recommendedReturn && (
            <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <span className="font-bold text-[#243B5A]">26-Week Statutory End Date: </span>
                <span className="font-extrabold text-[#A84F70]">{recommendedReturn}</span>
              </div>
              <button
                type="button"
                onClick={() => setExpectedReturnDate(recommendedReturn)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#D58AA0]/40 text-xs font-bold text-[#A84F70] hover:bg-[#F8E8ED]"
              >
                Use 26-Week Date
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-60 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Leave Plan'}</span>
            </button>
          </div>
        </form>

        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#A84F70]" />
            Leave Transition Phases
          </h2>
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Pre-Natal Window (Up to 8 Weeks)</span>
              </div>
              <p className="text-[#525666] mt-1">
                Submit medical certificate, finalize project handover notes, and set out-of-office contacts.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Post-Natal Recovery (18+ Weeks)</span>
              </div>
              <p className="text-[#525666] mt-1">
                Focus on maternal healing, infant care, and pediatric immunizations without work pressure.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="w-full py-2.5 rounded-xl bg-[#E8F0F8] text-[#243B5A] font-bold hover:bg-[#7696B8]/20 transition-colors"
            >
              Plan Leave Pay & Budget
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

