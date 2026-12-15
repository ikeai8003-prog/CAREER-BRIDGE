import React, { useEffect, useState } from 'react';
import {
  Settings,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { HospitalProfileSettingsSection } from '../../components/settings/HospitalProfileSettingsSection';

export const HospitalSettingsPage: React.FC<{ initialTab?: 'profile' | 'preferences' }> = ({
  initialTab = 'profile',
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'HOSPITAL_ADMIN' || user?.role === 'ADMIN';
  const [activeTab, setActiveTab] = useState<'profile' | 'preferences'>(initialTab);

  const [settings, setSettings] = useState({
    workingHours: 'Mon-Sat, 08:30 AM - 08:00 PM',
    timezone: 'Asia/Kolkata',
    defaultConsultationDurationMins: 20,
    autoConfirmBookings: false,
    notifyOnNewBooking: true,
    notifyOnPatientMessage: true,
    requireConsentForRecords: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getHospitalSettings();
        if (res.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
      } catch (err: any) {
        setError(err?.message || 'Unable to load settings.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.updateHospitalSettings(settings);
      setSuccess(res.message || 'Settings saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-12">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#525666] mb-1">
            <Settings className="w-4 h-4 text-[#243B5A]" />
            <span>Hospital Portal Configuration</span>
          </div>
          <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">Settings</h1>
          <p className="text-sm text-[#525666] mt-1">
            Manage hospital profile updates (with Admin approval), OPD hours, and care workflow rules.
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-[#F6F1F2] p-1 border border-[#E9E4E5] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'profile'
                ? 'bg-white text-[#243B5A] shadow-xs'
                : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Hospital Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'preferences'
                ? 'bg-white text-[#243B5A] shadow-xs'
                : 'text-[#525666] hover:text-[#243B5A]'
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-[#243B5A]" />
            <span>Operational Preferences</span>
          </button>
        </div>
      </div>

      {activeTab === 'profile' ? (
        <HospitalProfileSettingsSection />
      ) : loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#525666]">Loading hospital settings...</p>
        </div>
      ) : (
        <div className="max-w-3xl space-y-6">
          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-4 text-sm">
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">OPD Working Hours</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.workingHours}
                onChange={(e) => setSettings({ ...settings, workingHours: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Hospital Scheduling Timezone (IANA)</label>
              <select
                disabled={!isAdmin}
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
                <option value="UTC">UTC</option>
                <option value="Asia/Dubai">Asia/Dubai (GST, UTC+04:00)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT, UTC+08:00)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                <option value="Australia/Sydney">Australia/Sydney (AEST/AEDT)</option>
              </select>
              <p className="text-[11px] text-[#525666] mt-1">
                Used to compute real-time slot availability, prevent elapsed-slot bookings, and store UTC appointment timestamps.
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Default Consultation Duration (minutes)</label>
              <input
                type="number"
                min={10}
                max={90}
                disabled={!isAdmin}
                value={settings.defaultConsultationDurationMins}
                onChange={(e) => setSettings({ ...settings, defaultConsultationDurationMins: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
              />
            </div>

            <div className="space-y-2 pt-2">
              {[
                { key: 'autoConfirmBookings', label: 'Auto-confirm new antenatal appointment requests' },
                { key: 'notifyOnNewBooking', label: 'Notify staff on new patient bookings' },
                { key: 'notifyOnPatientMessage', label: 'Notify clinicians on new patient messages' },
                { key: 'requireConsentForRecords', label: 'Enforce strict patient consent for medical records' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] cursor-pointer"
                >
                  <span className="text-xs font-semibold text-[#243B5A]">{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={!isAdmin}
                    checked={Boolean((settings as any)[item.key])}
                    onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#243B5A]"
                  />
                </label>
              ))}
            </div>

            {isAdmin && (
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
};

