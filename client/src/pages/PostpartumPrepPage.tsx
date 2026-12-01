import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  CheckCircle2,
  PhoneCall,
  Save,
  Shield,
  Smile,
  Users,
} from 'lucide-react';

interface PostpartumPrepPageProps {
  onNavigate: (tab: string) => void;
}

const POSTPARTUM_OPTIONS = [
  'Postpartum Recovery & Mental Health',
  'Lactation & Infant Feeding Guidance',
  'Pelvic Floor & Physical Recovery',
  'Home Nurse & Family Care Coordination',
];

export const PostpartumPrepPage: React.FC<PostpartumPrepPageProps> = ({
  onNavigate,
}) => {
  const { user, updateProfileState } = useAuth();
  const profile = user?.profile;

  const [postpartumSupport, setPostpartumSupport] = useState(
    profile?.postpartumSupportPreferences || POSTPARTUM_OPTIONS[0]
  );
  const [additionalNotes, setAdditionalNotes] = useState(
    profile?.additionalSupportRequirements || ''
  );
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (profile?.postpartumSupportPreferences) {
      setPostpartumSupport(profile.postpartumSupportPreferences);
    }
    if (profile?.additionalSupportRequirements !== undefined) {
      setAdditionalNotes(profile.additionalSupportRequirements || '');
    }
  }, [profile?.postpartumSupportPreferences, profile?.additionalSupportRequirements]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSavedMsg(null);
      const updated = await api.updateProfile({
        postpartumSupportPreferences: postpartumSupport,
        additionalSupportRequirements: additionalNotes.trim() || null,
      });
      if (updated?.profile) {
        updateProfileState(updated.profile);
      }
      setSavedMsg('Postpartum preparation preferences saved.');
    } catch (err: any) {
      setSavedMsg(err?.message || 'Unable to save postpartum preferences.');
    } finally {
      setSaving(false);
    }
  };

  const readinessItems = [
    'Identify a pediatrician and nearest 24x7 emergency obstetric & neonatal center',
    'Prepare hospital bag, discharge paperwork, and PMMVY / insurance claim documents',
    'Set up postpartum meal & family caregiver support plan for the first 6 weeks',
    'Bookmark lactation consultant and maternal mental wellbeing helpline contacts',
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Shield className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Postpartum Prep</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Postpartum Recovery & Fourth-Trimester Readiness
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              Prepare your recovery support plan, infant care essentials, and emotional wellbeing network before delivery.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-mental-health')}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] flex items-center gap-1.5"
            >
              <Smile className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>Mental Health Support</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-childcare-planning')}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Childcare Planning</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSave}
          className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2 space-y-5"
        >
          <div>
            <h2 className="text-base font-bold text-[#243B5A]">Postpartum Care Preferences</h2>
            <p className="text-xs text-[#525666]">
              Customize your fourth-trimester support priorities stored in your CareerBridge profile.
            </p>
          </div>

          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              {savedMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1.5">
              Primary Postpartum Support Focus
            </label>
            <select
              value={postpartumSupport}
              onChange={(e) => setPostpartumSupport(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white focus:outline-none focus:border-[#A84F70]"
            >
              {POSTPARTUM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1.5">
              Additional Recovery or Family Support Notes
            </label>
            <textarea
              rows={4}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="Note any lactation, physiotherapy, newborn care, or family assistance preferences..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-60 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Postpartum Plan'}</span>
            </button>
          </div>
        </form>

        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Fourth-Trimester Checklist
          </h2>
          <div className="space-y-2.5">
            {readinessItems.map((item, idx) => (
              <label
                key={item}
                className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer text-xs ${
                  checklist[idx]
                    ? 'bg-emerald-50/50 border-emerald-200 text-[#243B5A]'
                    : 'bg-[#FFFCFA] border-[#E9E4E5] text-[#292D35]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(checklist[idx])}
                  onChange={() => setChecklist((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="mt-0.5 rounded border-[#E9E4E5] text-[#243B5A]"
                />
                <span>{item}</span>
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between text-xs">
            <span className="text-[#525666]">24x7 Maternal Helpline:</span>
            <a href="tel:108" className="font-bold text-[#A84F70] hover:underline flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> 108 Emergency
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

