import React, { useEffect, useState } from 'react';
import {
  Pill,
  Plus,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  User,
} from 'lucide-react';
import api from '../../services/api';

const MED_STATUS_TABS = ['ALL', 'ACTIVE', 'COMPLETED', 'DISCONTINUED'] as const;

export const HospitalMedicationsPage: React.FC = () => {
  const [medications, setMedications] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    patientUserId: '',
    medicationName: '',
    dosage: '',
    frequency: 'Once Daily',
    timingSlot: 'MORNING',
    startDate: new Date().toLocaleDateString('en-CA'),
    endDate: '',
    instructions: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [medRes, patRes] = await Promise.all([
        api.getHospitalMedications({
          patientUserId: patientFilter || undefined,
          status: statusFilter,
        }),
        api.getHospitalPatients(),
      ]);
      setMedications(medRes.medications || []);
      setPatients(patRes.patients || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load medication plans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [patientFilter, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientUserId) {
      setError('Please select an authorized patient.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.createHospitalMedication(form);
      setShowModal(false);
      setForm({
        patientUserId: '',
        medicationName: '',
        dosage: '',
        frequency: 'Once Daily',
        timingSlot: 'MORNING',
        startDate: new Date().toLocaleDateString('en-CA'),
        endDate: '',
        instructions: '',
      });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to prescribe medication.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateHospitalMedication(id, { status });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update medication plan.');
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
              Medication Management
            </h1>
            <p className="text-sm text-[#525666] mt-1">
              Prescribe prenatal vitamins and medications with automatic sync to patient reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Prescribe Medication</span>
          </button>
        </div>

        <div className="mt-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {MED_STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  statusFilter === tab
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:text-[#243B5A]'
                }`}
              >
                {tab}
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

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#525666]">Loading medication plans...</p>
        </div>
      ) : medications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Pill className="w-10 h-10 text-[#A84F70] mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Medication Plans</h3>
          <p className="text-sm text-[#525666] mt-1">
            Create a prenatal medication or supplement plan for any authorized patient.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {medications.map((med) => (
            <div
              key={med.id}
              className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                      med.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : med.status === 'COMPLETED'
                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {med.status}
                  </span>
                  <h3 className="font-bold text-base text-[#243B5A]">{med.medicationName}</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                    {med.dosage}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525666]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#243B5A]">
                    <User className="w-3.5 h-3.5 text-[#A84F70]" /> {med.patientName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {med.frequency} ({med.timingSlot})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {med.startDate}
                    {med.endDate ? ` -> ${med.endDate}` : ''}
                  </span>
                </div>
                {med.instructions && (
                  <p className="text-xs text-[#525666]">Notes: {med.instructions}</p>
                )}
              </div>

              {med.status === 'ACTIVE' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleStatusChange(med.id, 'COMPLETED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleStatusChange(med.id, 'DISCONTINUED')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Discontinue
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Prescribe Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Create Medication Plan</h2>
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
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Medication Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ferrous Ascorbate + Folic Acid"
                    value={form.medicationName}
                    onChange={(e) => setForm({ ...form, medicationName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Dosage</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 100mg + 1.5mg"
                    value={form.dosage}
                    onChange={(e) => setForm({ ...form, dosage: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Frequency</label>
                  <input
                    type="text"
                    required
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Timing Slot</label>
                  <select
                    value={form.timingSlot}
                    onChange={(e) => setForm({ ...form, timingSlot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="MORNING">Morning (After Breakfast)</option>
                    <option value="AFTERNOON">Afternoon (After Lunch)</option>
                    <option value="EVENING">Evening</option>
                    <option value="NIGHT">Night (Bedtime)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">End Date (Optional)</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Clinical Instructions</label>
                <textarea
                  rows={2}
                  placeholder="Take with vitamin C rich juice; avoid dairy within 1 hour."
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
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
                  {saving ? 'Prescribing...' : 'Save & Sync Reminder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

