import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Activity,
  Baby,
  Building2,
  Calendar,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface PregnancyJourneyTrackerPageProps {
  onNavigate: (tab: string) => void;
}

export const PregnancyJourneyTrackerPage: React.FC<PregnancyJourneyTrackerPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddScan, setShowAddScan] = useState(false);
  const [savingScan, setSavingScan] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanForm, setScanForm] = useState({
    title: '',
    hospitalName: profile?.preferredHospitalName || '',
    radiologistName: '',
    scanDate: new Date().toISOString().slice(0, 10),
    indication: '',
    findingsSummary: '',
  });

  const loadPatient = async () => {
    try {
      setLoading(true);
      const res = await api.getHealthcareStatus();
      setMaternalPatient(res.patient || null);
    } catch (err) {
      console.error('Failed to load pregnancy tracker:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatient();
  }, []);

  const handleAddScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanForm.title.trim()) {
      setScanError('Scan or checkup title is required.');
      return;
    }
    try {
      setSavingScan(true);
      setScanError(null);
      await api.addScanReport({
        title: scanForm.title.trim(),
        hospitalName: scanForm.hospitalName.trim() || 'Registered Maternity Clinic',
        radiologistName: scanForm.radiologistName.trim() || 'Attending Obstetrician',
        scanDate: scanForm.scanDate,
        indication: scanForm.indication.trim() || 'Antenatal follow-up',
        findingsSummary: scanForm.findingsSummary.trim() || 'Recorded via Journey Tracker',
      });
      setScanForm({
        title: '',
        hospitalName: profile?.preferredHospitalName || '',
        radiologistName: '',
        scanDate: new Date().toISOString().slice(0, 10),
        indication: '',
        findingsSummary: '',
      });
      setShowAddScan(false);
      await loadPatient();
    } catch (err: any) {
      setScanError(err?.message || 'Unable to save antenatal checkup record.');
    } finally {
      setSavingScan(false);
    }
  };

  const gestationalWeeks = maternalPatient?.gestationalWeeks || 0;
  const trimesterLabel =
    maternalPatient?.trimester || profile?.pregnancyStage || 'Second Trimester';
  const scanReports = maternalPatient?.scanReports || [];

  const milestones = [
    {
      phase: 'First Trimester (Weeks 1–12)',
      focus: 'Folic acid baseline, early viability scan, and workplace notice planning',
      done: gestationalWeeks >= 13,
      active: gestationalWeeks > 0 && gestationalWeeks < 13,
    },
    {
      phase: 'Second Trimester (Weeks 13–26)',
      focus: 'Anomaly scan (Week 18–22), glucose screening, and maternity leave timeline',
      done: gestationalWeeks >= 27,
      active: gestationalWeeks === 0 || (gestationalWeeks >= 13 && gestationalWeeks <= 26),
    },
    {
      phase: 'Third Trimester (Weeks 27–40)',
      focus: 'Growth scans, hospital registration, handover prep, and postpartum readiness',
      done: false,
      active: gestationalWeeks >= 27,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Activity className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Pregnancy Journey Tracker</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Antenatal Milestones & Clinical Timeline
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              Stage: <strong>{trimesterLabel}</strong>
              {gestationalWeeks > 0 ? ` • Week ${gestationalWeeks}` : ''} • Expected Delivery:{' '}
              <strong>{profile?.expectedDeliveryDate || 'Not set yet'}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAddScan((v) => !v)}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>{showAddScan ? 'Close Form' : 'Log Checkup / Scan'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-hospitals')}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Hospital Facilities</span>
            </button>
          </div>
        </div>
      </div>

      {showAddScan && (
        <form
          onSubmit={handleAddScan}
          className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4"
        >
          <h2 className="text-base font-bold text-[#243B5A]">Log Antenatal Checkup or Ultrasound Scan</h2>
          {scanError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {scanError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Checkup / Scan Title *</label>
              <input
                type="text"
                value={scanForm.title}
                onChange={(e) => setScanForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Level-2 Anomaly Scan (Week 20)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Hospital / Clinic Name</label>
              <input
                type="text"
                value={scanForm.hospitalName}
                onChange={(e) => setScanForm((p) => ({ ...p, hospitalName: e.target.value }))}
                placeholder="Hospital or clinic name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Doctor / Radiologist</label>
              <input
                type="text"
                value={scanForm.radiologistName}
                onChange={(e) => setScanForm((p) => ({ ...p, radiologistName: e.target.value }))}
                placeholder="Dr. Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Visit Date</label>
              <input
                type="date"
                value={scanForm.scanDate}
                onChange={(e) => setScanForm((p) => ({ ...p, scanDate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Clinical Indication</label>
              <input
                type="text"
                value={scanForm.indication}
                onChange={(e) => setScanForm((p) => ({ ...p, indication: e.target.value }))}
                placeholder="Routine antenatal checkup"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Notes / Summary</label>
              <input
                type="text"
                value={scanForm.findingsSummary}
                onChange={(e) => setScanForm((p) => ({ ...p, findingsSummary: e.target.value }))}
                placeholder="Vitals & scan notes"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddScan(false)}
              className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingScan}
              className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-60"
            >
              {savingScan ? 'Saving...' : 'Save Checkup Record'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#D58AA0]" />
                Recorded Antenatal Checkups & Scan Reports
              </h2>
              <p className="text-xs text-[#777985]">
                {profile?.preferredHospitalName
                  ? `Preferred facility: ${profile.preferredHospitalName}`
                  : 'All clinical scan records synced with your Maternal Health profile'}
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70]">
              {scanReports.length} {scanReports.length === 1 ? 'Record' : 'Records'}
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#777985]">Loading clinical records...</div>
          ) : scanReports.length > 0 ? (
            <div className="space-y-3">
              {scanReports.map((scan: any) => (
                <div
                  key={scan.id}
                  className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#243B5A]">{scan.title}</h3>
                      <p className="text-xs text-[#777985]">
                        {scan.hospitalName} • {scan.radiologistName}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#A84F70] font-semibold">
                        <span>{scan.scanDate}</span>
                        <span>•</span>
                        <span>{scan.indication || 'Antenatal ultrasound evaluation'}</span>
                      </div>
                      {scan.findingsSummary && (
                        <p className="text-xs text-[#292D35] mt-1.5">{scan.findingsSummary}</p>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    Recorded
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
              <Baby className="w-7 h-7 text-[#A84F70] mx-auto opacity-70" />
              <p className="text-sm font-bold text-[#243B5A]">No antenatal checkups logged yet</p>
              <p className="text-xs text-[#777985]">
                Log your ultrasound scans or register with an accredited maternity center to build your timeline.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddScan(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
                >
                  Log First Scan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="px-3.5 py-2 rounded-xl bg-[#F8E8ED] text-[#A84F70] text-xs font-bold"
                >
                  Open Healthcare Portal
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#A84F70]" />
            Trimester Roadmap
          </h2>
          <div className="space-y-3">
            {milestones.map((m) => (
              <div
                key={m.phase}
                className={`p-3.5 rounded-2xl border ${
                  m.done
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : m.active
                    ? 'bg-[#F8E8ED]/35 border-[#D58AA0]/40'
                    : 'bg-[#FFFCFA] border-[#E9E4E5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#243B5A]">{m.phase}</span>
                  {m.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : m.active ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70]">
                      Current
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-[#777985] mt-1 leading-relaxed">{m.focus}</p>
              </div>
            ))}
          </div>

          {maternalPatient?.hospitalRegistration?.isRegistered && (
            <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/30 text-xs space-y-1">
              <div className="font-bold text-[#243B5A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Hospital UHID Active</span>
              </div>
              <p className="text-[#777985]">
                {maternalPatient.hospitalRegistration.hospitalName} • UHID:{' '}
                <strong>{maternalPatient.hospitalRegistration.hospitalUHID}</strong>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

