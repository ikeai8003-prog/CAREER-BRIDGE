import React, { useEffect, useState } from 'react';
import {
  FileText,
  Plus,
  HeartPulse,
  User,
  Calendar,
  AlertCircle,
  Loader2,
  Lock,
} from 'lucide-react';
import api from '../../services/api';

const RECORD_TYPES = ['ALL', 'VISIT_NOTE', 'LAB_RESULT', 'ULTRASOUND_SUMMARY', 'PRESCRIPTION_NOTE'] as const;

export const HospitalMedicalRecordsPage: React.FC = () => {
  const [notes, setNotes] = useState<any[]>([]);
  const [scans, setScans] = useState<any[]>([]);
  const [restricted, setRestricted] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [patientFilter, setPatientFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    patientUserId: '',
    recordType: 'VISIT_NOTE',
    title: '',
    gestationalWeek: 24,
    summary: '',
    observations: '',
    recommendations: '',
    recordedDate: new Date().toLocaleDateString('en-CA'),
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, patRes] = await Promise.all([
        api.getHospitalMedicalRecords({
          patientUserId: patientFilter || undefined,
          recordType: typeFilter,
        }),
        api.getHospitalPatients(),
      ]);
      setNotes(recRes.clinicalNotes || []);
      setScans(recRes.scanReports || []);
      setRestricted(Boolean(recRes.restricted));
      setPatients(patRes.patients || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load patient medical records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [patientFilter, typeFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientUserId) {
      setError('Please select an authorized patient.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.createHospitalClinicalNote({
        ...form,
        gestationalWeek: Number(form.gestationalWeek) || undefined,
      });
      setShowModal(false);
      setForm((prev) => ({
        ...prev,
        patientUserId: '',
        title: '',
        summary: '',
        observations: '',
        recommendations: '',
      }));
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save clinical record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Patient Medical Records
            </h1>
            <p className="text-sm text-[#525666] mt-1">
              Review authorized ultrasound scans, lab results, and record clinical visit notes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Clinical Note</span>
          </button>
        </div>

        <div className="mt-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {RECORD_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  typeFilter === t
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:text-[#243B5A]'
                }`}
              >
                {t.replace('_', ' ')}
              </button>
            ))}
          </div>

          <select
            value={patientFilter}
            onChange={(e) => setPatientFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A]"
          >
            <option value="">All Authorized Patients</option>
            {patients.map((p) => (
              <option key={p.patientUserId} value={p.patientUserId}>
                {p.fullName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {restricted && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>The selected patient has restricted medical record sharing.</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#525666]">Loading medical records...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Hospital Clinical Notes */}
          <div className="space-y-3">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">
              Clinical Notes & Lab Results ({notes.length})
            </h2>
            {notes.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E9E4E5] p-8 text-center text-sm text-[#525666]">
                No clinical notes recorded yet.
              </div>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                      {n.recordType.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-[#525666] inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {n.recordedDate}
                      {n.gestationalWeek != null ? ` • Wk ${n.gestationalWeek}` : ''}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-[#243B5A]">{n.title}</h3>
                  <p className="text-xs font-semibold text-[#A84F70] inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> {n.patientName} • Recorded by {n.authorName}
                  </p>
                  <p className="text-xs text-[#243B5A] leading-relaxed">{n.summary}</p>
                  {n.observations && (
                    <p className="text-xs text-[#525666]"><strong>Observations:</strong> {n.observations}</p>
                  )}
                  {n.recommendations && (
                    <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200/60 rounded-xl px-3 py-2">
                      <strong>Recommendations:</strong> {n.recommendations}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Shared Patient Scans */}
          <div className="space-y-3">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">
              Shared Ultrasound & Scan Reports ({scans.length})
            </h2>
            {scans.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E9E4E5] p-8 text-center text-sm text-[#525666]">
                <FileText className="w-8 h-8 text-[#46617E] mx-auto mb-2" />
                No shared scan reports available.
              </div>
            ) : (
              scans.map((s) => (
                <div key={s.id} className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                      {s.scanType}
                    </span>
                    <span className="text-xs font-bold text-[#243B5A]">Week {s.gestationalWeek}</span>
                  </div>
                  <h3 className="font-bold text-base text-[#243B5A]">{s.title}</h3>
                  <p className="text-xs text-[#525666]">
                    {s.patientName} • {s.scanDate} • {s.hospitalName}
                  </p>
                  {s.impression && (
                    <p className="text-xs text-[#243B5A] flex items-start gap-1.5 pt-1">
                      <HeartPulse className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>{s.impression}</span>
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Add Clinical Note Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Add Clinical Medical Record</h2>
            <form onSubmit={handleCreate} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Authorized Patient</label>
                <select
                  required
                  value={form.patientUserId}
                  onChange={(e) => setForm({ ...form, patientUserId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                >
                  <option value="">Select authorized patient...</option>
                  {patients.map((p) => (
                    <option key={p.patientUserId} value={p.patientUserId}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Record Type</label>
                  <select
                    value={form.recordType}
                    onChange={(e) => setForm({ ...form, recordType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="VISIT_NOTE">Visit Note</option>
                    <option value="LAB_RESULT">Lab Result</option>
                    <option value="ULTRASOUND_SUMMARY">Ultrasound Summary</option>
                    <option value="PRESCRIPTION_NOTE">Prescription Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Gestational Week</label>
                  <input
                    type="number"
                    min={1}
                    max={42}
                    value={form.gestationalWeek}
                    onChange={(e) => setForm({ ...form, gestationalWeek: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Title</label>
                  <input
                    type="text"
                    required
                    placeholder="OGTT & Hemoglobin Panel"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Recorded Date</label>
                  <input
                    type="date"
                    required
                    value={form.recordedDate}
                    onChange={(e) => setForm({ ...form, recordedDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Clinical Summary</label>
                <textarea
                  required
                  rows={2}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Hb: 11.4 g/dL, Fasting Glucose: 86 mg/dL, BP: 118/76 mmHg."
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Recommendations</label>
                <input
                  type="text"
                  value={form.recommendations}
                  onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
                  placeholder="Continue iron supplementation; repeat CBC in 4 weeks."
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Clinical Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

