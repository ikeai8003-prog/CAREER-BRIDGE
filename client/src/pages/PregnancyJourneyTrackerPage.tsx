import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { PREGNANCY_WEEKS_DATA, WeeklyMilestoneData } from '../data/pregnancyMilestonesData';
import {
  Activity,
  Baby,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  FileText,
  HeartHandshake,
  Info,
  Loader2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface PregnancyJourneyTrackerPageProps {
  onNavigate: (tab: string) => void;
}

interface JournalEntry {
  id: string;
  userId: string;
  pregnancyWeek: number;
  entryDate: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export const PregnancyJourneyTrackerPage: React.FC<PregnancyJourneyTrackerPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Current week from real data only: due date (profile, then hospital record), then the hospital's week.
  // 0 means "not set" - we never invent a week.
  const weekFromDue = (raw?: string | null): number => {
    if (!raw) return 0;
    const due = new Date(raw);
    if (isNaN(due.getTime())) return 0;
    const daysRemaining = Math.max(0, Math.ceil((due.getTime() - Date.now()) / 86_400_000));
    return Math.min(40, Math.max(1, Math.floor((280 - daysRemaining) / 7)));
  };
  const currentGestationalWeek =
    weekFromDue(profile?.expectedDeliveryDate)
    || weekFromDue(maternalPatient?.expectedDueDate)
    || (Number(maternalPatient?.gestationalWeeks) > 0 ? Math.min(40, Number(maternalPatient.gestationalWeeks)) : 0);
  const weekKnown = currentGestationalWeek > 0;
  const dueDateText = profile?.expectedDeliveryDate || maternalPatient?.expectedDueDate || '';

  // Selected week for timeline viewer (defaults to current week)
  const [selectedWeek, setSelectedWeek] = useState<number>(currentGestationalWeek || 1);

  // Journal State
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalFilterWeek, setJournalFilterWeek] = useState<number | 'ALL'>('ALL');
  const [showJournalForm, setShowJournalForm] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [journalSaving, setJournalSaving] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [journalSuccess, setJournalSuccess] = useState<string | null>(null);
  const [journalForm, setJournalForm] = useState({
    pregnancyWeek: currentGestationalWeek || 1,
    entryDate: new Date().toISOString().slice(0, 10),
    title: '',
    content: '',
  });

  // Scan Report Modal State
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

  const loadPatientData = async () => {
    try {
      setLoading(true);
      const res = await api.getHealthcareStatus();
      if (res.patient) {
        setMaternalPatient(res.patient);
      }
    } catch (err) {
      console.error('Failed to load patient health data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadJournalEntries = async (weekFilter?: number) => {
    try {
      setJournalLoading(true);
      setJournalError(null);
      const res = await api.getPregnancyJournal(weekFilter);
      setJournalEntries(res.entries || []);
    } catch (err: any) {
      console.error('Failed to load pregnancy journal:', err);
      setJournalError('Unable to load pregnancy journal entries.');
    } finally {
      setJournalLoading(false);
    }
  };

  useEffect(() => {
    loadPatientData();
  }, []);

  useEffect(() => {
    if (journalFilterWeek === 'ALL') {
      loadJournalEntries();
    } else {
      loadJournalEntries(journalFilterWeek);
    }
  }, [journalFilterWeek]);

  // Sync initial selectedWeek when currentGestationalWeek is determined
  useEffect(() => {
    if (!weekKnown) return;
    setSelectedWeek(currentGestationalWeek);
    setJournalForm((f) => ({ ...f, pregnancyWeek: currentGestationalWeek }));
  }, [currentGestationalWeek]);

  // Handle Journal Form Submission (Create or Edit)
  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalForm.title.trim()) {
      setJournalError('Please provide a title for your journal note.');
      return;
    }
    if (!journalForm.content.trim()) {
      setJournalError('Please enter your reflections or notes.');
      return;
    }
    if (journalForm.pregnancyWeek < 1 || journalForm.pregnancyWeek > 40) {
      setJournalError('Pregnancy week must be between 1 and 40.');
      return;
    }

    try {
      setJournalSaving(true);
      setJournalError(null);
      setJournalSuccess(null);

      if (editingJournalId) {
        await api.updatePregnancyJournalEntry(editingJournalId, {
          pregnancyWeek: journalForm.pregnancyWeek,
          entryDate: journalForm.entryDate,
          title: journalForm.title.trim(),
          content: journalForm.content.trim(),
        });
        setJournalSuccess('Journal entry updated successfully.');
      } else {
        await api.createPregnancyJournalEntry({
          pregnancyWeek: journalForm.pregnancyWeek,
          entryDate: journalForm.entryDate,
          title: journalForm.title.trim(),
          content: journalForm.content.trim(),
        });
        setJournalSuccess('Journal entry saved to your personal pregnancy journey.');
      }

      setJournalForm({
        pregnancyWeek: selectedWeek,
        entryDate: new Date().toISOString().slice(0, 10),
        title: '',
        content: '',
      });
      setShowJournalForm(false);
      setEditingJournalId(null);
      await loadJournalEntries(journalFilterWeek === 'ALL' ? undefined : journalFilterWeek);
    } catch (err: any) {
      setJournalError(err?.message || 'Failed to save journal entry.');
    } finally {
      setJournalSaving(false);
    }
  };

  const handleEditJournal = (entry: JournalEntry) => {
    setEditingJournalId(entry.id);
    setJournalForm({
      pregnancyWeek: entry.pregnancyWeek,
      entryDate: entry.entryDate,
      title: entry.title,
      content: entry.content,
    });
    setShowJournalForm(true);
    setJournalError(null);
    setJournalSuccess(null);
  };

  const handleDeleteJournal = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this journal entry?')) {
      return;
    }
    try {
      setJournalError(null);
      await api.deletePregnancyJournalEntry(id);
      setJournalSuccess('Journal entry deleted.');
      await loadJournalEntries(journalFilterWeek === 'ALL' ? undefined : journalFilterWeek);
    } catch (err: any) {
      setJournalError(err?.message || 'Failed to delete journal entry.');
    }
  };

  // Handle Add Scan Report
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
        gestationalWeek: selectedWeek,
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
      await loadPatientData();
    } catch (err: any) {
      setScanError(err?.message || 'Unable to save checkup record.');
    } finally {
      setSavingScan(false);
    }
  };

  // Active Week Milestone Data
  const weekData: WeeklyMilestoneData = PREGNANCY_WEEKS_DATA[selectedWeek] || PREGNANCY_WEEKS_DATA[20];
  const scanReports = maternalPatient?.scanReports || [];

  // Trimesters definitions
  const trimesters = [
    { id: 1, name: 'First Trimester', weeks: Array.from({ length: 13 }, (_, i) => i + 1), label: 'Weeks 1–13' },
    { id: 2, name: 'Second Trimester', weeks: Array.from({ length: 14 }, (_, i) => i + 14), label: 'Weeks 14–27' },
    { id: 3, name: 'Third Trimester', weeks: Array.from({ length: 13 }, (_, i) => i + 28), label: 'Weeks 28–40' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* 1. HERO HEADER */}
      <div className="relative overflow-hidden p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
              <Activity className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>{weekKnown ? `Week ${currentGestationalWeek} of 40` : 'Pregnancy week not set yet'}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">My Pregnancy</h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              {dueDateText ? <>Due date: <strong>{dueDateText}</strong></> : 'Add your due date in your profile to follow your weeks.'}
              {weekKnown && selectedWeek !== currentGestationalWeek && <> • Viewing week {selectedWeek}</>}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowJournalForm(true);
                setEditingJournalId(null);
                setJournalForm({
                  pregnancyWeek: selectedWeek,
                  entryDate: new Date().toISOString().slice(0, 10),
                  title: '',
                  content: '',
                });
              }}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>Add Journal Entry</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddScan((v) => !v)}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 border border-white/20"
            >
              <Calendar className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>{showAddScan ? 'Close Scan Form' : 'Log Scan / Visit'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. INTERACTIVE 40-WEEK SELECTOR ORGANIZED INTO 3 TRIMESTERS */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#243B5A]">Week by week</h2>
            <p className="text-xs text-[#525666]">Tap a week to see how your baby is growing and what to expect.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedWeek <= 1}
              onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
              className="p-2 rounded-xl border border-[#E9E4E5] text-[#243B5A] hover:bg-[#F8E8ED] disabled:opacity-40 transition-colors"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {weekKnown && <button
              type="button"
              onClick={() => setSelectedWeek(currentGestationalWeek)}
              className="px-3 py-1.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] text-xs font-bold hover:bg-[#E9E4E5] transition-colors"
            >
              This week (W{currentGestationalWeek})
            </button>}
            <button
              type="button"
              disabled={selectedWeek >= 40}
              onClick={() => setSelectedWeek((w) => Math.min(40, w + 1))}
              className="p-2 rounded-xl border border-[#E9E4E5] text-[#243B5A] hover:bg-[#F8E8ED] disabled:opacity-40 transition-colors"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Trimester Tabs & Week Pills */}
        <div className="space-y-3 pt-2">
          <div className="flex sm:hidden gap-2" role="tablist" aria-label="Trimester">
            {trimesters.map((tri) => {
              const active = tri.weeks.includes(selectedWeek);
              return (
                <button key={tri.id} type="button" role="tab" aria-selected={active}
                  onClick={() => setSelectedWeek(tri.weeks.includes(currentGestationalWeek) ? currentGestationalWeek : tri.weeks[0])}
                  className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold border ${active ? 'bg-[#243B5A] text-white border-[#243B5A]' : 'bg-white text-[#243B5A] border-[#E9E4E5]'}`}>
                  {tri.name}
                </button>
              );
            })}
          </div>
          {trimesters.map((tri) => (
            <div key={tri.id} className={`${tri.weeks.includes(selectedWeek) ? '' : 'hidden sm:block'} p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]/80 space-y-2`}>
              <div className="flex items-center justify-between text-xs font-bold text-[#243B5A]">
                <span>{tri.name}</span>
                <span className="text-[11px] text-[#525666] font-normal">{tri.label}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tri.weeks.map((w) => {
                  const isSelected = selectedWeek === w;
                  const isCurrent = currentGestationalWeek === w;
                  const isPast = w < currentGestationalWeek;

                  let btnStyle = 'bg-white border-[#E9E4E5] text-[#292D35] hover:border-[#D58AA0]';
                  if (isSelected) {
                    btnStyle = 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs font-bold';
                  } else if (isCurrent) {
                    btnStyle = 'bg-[#F8E8ED] text-[#A84F70] border-[#D58AA0] font-bold';
                  } else if (isPast) {
                    btnStyle = 'bg-emerald-50/50 text-emerald-800 border-emerald-200';
                  }

                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSelectedWeek(w)}
                      className={`relative min-w-10 h-10 sm:min-w-8 sm:h-8 px-2 rounded-lg text-xs border flex items-center justify-center transition-all ${btnStyle}`}
                    >
                      <span>W{w}</span>
                      {isCurrent && !isSelected && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#A84F70] border-2 border-white" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. SELECTED WEEK BABY DEVELOPMENT & SIZE COMPARISON */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E9E4E5]/60 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A84F70] uppercase tracking-wider mb-1">
              <Baby className="w-3.5 h-3.5" />
              <span>Week {selectedWeek}: your baby's growth</span>
            </div>
            <h2 className="text-xl font-bold text-[#243B5A]">
              Your baby is about the size of {/^[aeiou]/i.test(weekData.babySize) ? 'an' : 'a'} {weekData.babySize.charAt(0).toLowerCase() + weekData.babySize.slice(1)}
            </h2>
          </div>
          {selectedWeek === currentGestationalWeek && (
            <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold border border-[#D58AA0]/40">
              Your Current Pregnancy Stage
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
              <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                Anatomical & Physiological Growth
              </h3>
              <p className="text-sm text-[#292D35] leading-relaxed">
                {weekData.babyDevelopment}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
              <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                Key Developmental Milestones (Week {selectedWeek})
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#525666]">
                {weekData.keyMilestones.map((m, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/25 space-y-2.5">
              <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#243B5A]" />
                <span>Educational Guidance</span>
              </h3>
              <p className="text-xs text-[#292D35] leading-relaxed">
                {weekData.wellnessGuidance}
              </p>
              {weekData.recommendedCheckups && (
                <div className="mt-2 pt-2 border-t border-[#7696B8]/20 text-[11px] text-[#243B5A]">
                  <strong>Recommended Clinical Event:</strong>
                  <p className="mt-0.5 text-[#525666]">{weekData.recommendedCheckups}</p>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 leading-normal">
              <strong>Medical Disclaimer:</strong> Fetal measurements, sizes, and anatomical descriptions are educational estimates based on standard obstetric literature and do not replace personalized ultrasound evaluations.
            </div>
          </div>
        </div>
      </div>

      {/* 4. MOTHER'S BODY CHANGES & CLINICALLY APPROPRIATE WARNING SIGNS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#243B5A]">Mother’s Body Changes (Week {selectedWeek})</h3>
              <p className="text-[11px] text-[#525666]">Common physical & hormonal adjustments</p>
            </div>
          </div>
          <p className="text-xs text-[#292D35] leading-relaxed p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
            {weekData.maternalBodyChanges}
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#243B5A]">Important Warning Signs</h3>
              <p className="text-[11px] text-[#525666]">Symptoms requiring immediate obstetric assessment</p>
            </div>
          </div>
          <ul className="space-y-1.5 p-3.5 rounded-2xl bg-rose-50/40 border border-rose-200/60 text-xs text-rose-900">
            {weekData.warningSigns.map((w, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0 mt-1.5" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 5. PERSONAL PREGNANCY JOURNAL (PERSISTED IN MYSQL) */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#A84F70]" />
              <h2 className="text-base font-bold text-[#243B5A]">Personal Pregnancy Journal</h2>
            </div>
            <p className="text-xs text-[#525666]">
              Document your reflections, symptoms, and feelings for each pregnancy week. Persisted securely in your account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[#525666]">
              <span>Filter:</span>
              <select
                value={journalFilterWeek}
                onChange={(e) => setJournalFilterWeek(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              >
                <option value="ALL">All Weeks</option>
                <option value={selectedWeek}>Selected Week (W{selectedWeek})</option>
                {Array.from({ length: 40 }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>
                    Week {w}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowJournalForm(true);
                setEditingJournalId(null);
                setJournalForm({
                  pregnancyWeek: selectedWeek,
                  entryDate: new Date().toISOString().slice(0, 10),
                  title: '',
                  content: '',
                });
                setJournalError(null);
                setJournalSuccess(null);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Write Entry</span>
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {journalSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between">
            <span>{journalSuccess}</span>
            <button type="button" onClick={() => setJournalSuccess(null)} className="text-emerald-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {journalError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center justify-between">
            <span>{journalError}</span>
            <button type="button" onClick={() => setJournalError(null)} className="text-rose-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal / Form for Journal Entry */}
        {showJournalForm && (
          <form
            onSubmit={handleSaveJournal}
            className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#D58AA0]/40 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
                {editingJournalId ? 'Edit Journal Entry' : 'New Pregnancy Journal Reflection'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowJournalForm(false);
                  setEditingJournalId(null);
                }}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Pregnancy Week *</label>
                <select
                  value={journalForm.pregnancyWeek}
                  onChange={(e) => setJournalForm((f) => ({ ...f, pregnancyWeek: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
                  required
                >
                  {Array.from({ length: 40 }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>
                      Week {w}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Entry Date *</label>
                <input
                  type="date"
                  value={journalForm.entryDate}
                  onChange={(e) => setJournalForm((f) => ({ ...f, entryDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
                  required
                >
                </input>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Title *</label>
                <input
                  type="text"
                  value={journalForm.title}
                  onChange={(e) => setJournalForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Felt the first little flutters today!"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
                  required
                  maxLength={255}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">Reflections, Symptoms & Notes *</label>
              <textarea
                rows={4}
                value={journalForm.content}
                onChange={(e) => setJournalForm((f) => ({ ...f, content: e.target.value }))}
                placeholder="How did you feel this week? Any cravings, sensations, doctor remarks, or milestones you want to remember..."
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowJournalForm(false);
                  setEditingJournalId(null);
                }}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={journalSaving}
                className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-60 flex items-center gap-1.5"
              >
                {journalSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{journalSaving ? 'Saving...' : editingJournalId ? 'Update Entry' : 'Save Entry'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Journal Entries List */}
        {journalLoading ? (
          <div className="py-8 text-center text-xs text-[#525666] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#A84F70]" />
            <span>Loading journal entries...</span>
          </div>
        ) : journalEntries.length > 0 ? (
          <div className="space-y-3">
            {journalEntries.map((entry) => (
              <div
                key={entry.id}
                className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] transition-colors space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                      Week {entry.pregnancyWeek}
                    </span>
                    <span className="text-[11px] text-[#525666]">{entry.entryDate}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEditJournal(entry)}
                      className="p-1.5 rounded-lg text-[#525666] hover:text-[#243B5A] hover:bg-white"
                      title="Edit Entry"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteJournal(entry.id)}
                      className="p-1.5 rounded-lg text-[#525666] hover:text-rose-800 hover:bg-rose-50"
                      title="Delete Entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="text-sm font-bold text-[#243B5A]">{entry.title}</h4>
                <p className="text-xs text-[#292D35] leading-relaxed whitespace-pre-wrap">{entry.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
            <FileText className="w-7 h-7 text-[#A84F70] mx-auto opacity-70" />
            <h4 className="text-sm font-bold text-[#243B5A]">No journal entries found</h4>
            <p className="text-xs text-[#525666] max-w-sm mx-auto">
              {journalFilterWeek === 'ALL'
                ? 'Your pregnancy journal is empty. Capture special moments and sensations throughout your 40 weeks.'
                : `No entries recorded for Week ${journalFilterWeek}. Click "Write Entry" to record your thoughts.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowJournalForm(true);
                setEditingJournalId(null);
                setJournalForm({
                  pregnancyWeek: typeof journalFilterWeek === 'number' ? journalFilterWeek : selectedWeek,
                  entryDate: new Date().toISOString().slice(0, 10),
                  title: '',
                  content: '',
                });
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record First Reflection</span>
            </button>
          </div>
        )}
      </div>

      {/* 6. SCAN REPORT INTEGRATION */}
      {showAddScan && (
        <form
          onSubmit={handleAddScan}
          className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A]">Log Antenatal Checkup or Ultrasound Scan</h2>
            <button type="button" onClick={() => setShowAddScan(false)} className="text-[#525666]">
              <X className="w-4 h-4" />
            </button>
          </div>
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
              className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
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

      {/* Recorded Scans List */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#A84F70]" />
              Recorded Antenatal Checkups & Scan Reports
            </h2>
            <p className="text-xs text-[#525666]">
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
          <div className="p-8 text-center text-xs text-[#525666]">Loading clinical records...</div>
        ) : scanReports.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                    <p className="text-xs text-[#525666]">
                      {scan.hospitalName} • {scan.radiologistName || 'Attending Staff'}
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
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Recorded
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
            <Baby className="w-7 h-7 text-[#A84F70] mx-auto opacity-70" />
            <p className="text-sm font-bold text-[#243B5A]">No antenatal checkups logged yet</p>
            <p className="text-xs text-[#525666]">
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
    </div>
  );
};
