import React, { useEffect, useState } from 'react';
import {
  Utensils,
  Plus,
  Droplets,
  User,
  AlertCircle,
  Loader2,
  Archive,
  Flame,
} from 'lucide-react';
import api from '../../services/api';

const DIET_TABS = ['ALL', 'ACTIVE', 'ARCHIVED'] as const;

export const HospitalDietPlansPage: React.FC = () => {
  const [plans, setPlans] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    patientUserId: '',
    planTitle: '',
    trimesterFocus: 'Second Trimester',
    dailyCaloriesTarget: 2200,
    hydrationGoalMl: 2800,
    restrictions: '',
    breakfast: 'Ragi porridge, boiled egg / paneer, soaked almonds',
    lunch: 'Brown rice / 2 phulkas, palak dal, curd, seasonal salad',
    snack: 'Fresh pomegranate / roasted makhana & coconut water',
    dinner: 'Vegetable khichdi with ghee & steamed greens',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dietRes, patRes] = await Promise.all([
        api.getHospitalDietPlans({
          patientUserId: patientFilter || undefined,
          status: statusFilter,
        }),
        api.getHospitalPatients(),
      ]);
      setPlans(dietRes.dietPlans || []);
      setPatients(patRes.patients || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load patient diet plans.');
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
      await api.createHospitalDietPlan({
        patientUserId: form.patientUserId,
        planTitle: form.planTitle,
        trimesterFocus: form.trimesterFocus,
        dailyCaloriesTarget: Number(form.dailyCaloriesTarget) || 2200,
        hydrationGoalMl: Number(form.hydrationGoalMl) || 2500,
        restrictions: form.restrictions,
        meals: [
          { slot: 'Breakfast', time: '08:30 AM', items: form.breakfast },
          { slot: 'Lunch', time: '01:00 PM', items: form.lunch },
          { slot: 'Evening Snack', time: '05:00 PM', items: form.snack },
          { slot: 'Dinner', time: '08:00 PM', items: form.dinner },
        ],
        notes: form.notes,
      });
      setShowModal(false);
      setForm((prev) => ({ ...prev, patientUserId: '', planTitle: '', restrictions: '', notes: '' }));
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create diet plan.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (plan: any) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateHospitalDietPlan(plan.id, {
        status: plan.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
      });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to update diet plan.');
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
              Patient Diet Plans
            </h1>
            <p className="text-sm text-[#777985] mt-1">
              Build trimester-aware maternal nutrition plans, hydration targets, and dietary restrictions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Create Diet Plan</span>
          </button>
        </div>

        <div className="mt-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {DIET_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  statusFilter === tab
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-[#FFFCFA] text-[#777985] border-[#E9E4E5] hover:text-[#243B5A]'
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
          <p className="text-sm text-[#777985]">Loading nutrition plans...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Utensils className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Diet Plans Created</h3>
          <p className="text-sm text-[#777985] mt-1">
            Create a tailored prenatal nutrition schedule for any authorized patient.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                        plan.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {plan.status}
                    </span>
                    {plan.trimesterFocus && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                        {plan.trimesterFocus}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base text-[#243B5A] mt-1">{plan.planTitle}</h3>
                  <p className="text-xs text-[#777985] inline-flex items-center gap-1 mt-0.5">
                    <User className="w-3.5 h-3.5 text-[#A84F70]" /> {plan.patientName}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => toggleStatus(plan)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA]"
                >
                  <Archive className="w-3.5 h-3.5" />
                  {plan.status === 'ACTIVE' ? 'Archive' : 'Reactivate'}
                </button>
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                {plan.dailyCaloriesTarget && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">
                    <Flame className="w-3.5 h-3.5" /> {plan.dailyCaloriesTarget} kcal/day
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-semibold">
                  <Droplets className="w-3.5 h-3.5" /> {plan.hydrationGoalMl} ml water/day
                </span>
              </div>

              {plan.restrictions && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200/70 rounded-xl px-3 py-2">
                  <strong>Restrictions:</strong> {plan.restrictions}
                </p>
              )}

              {Array.isArray(plan.meals) && plan.meals.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-[#E9E4E5]/70">
                  {plan.meals.map((m: any, idx: number) => (
                    <div key={idx} className="text-xs flex gap-2">
                      <span className="font-bold text-[#243B5A] min-w-[95px]">{m.slot}:</span>
                      <span className="text-[#777985]">{m.items}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Diet Plan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Create Patient Diet Plan</h2>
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
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Plan Title</label>
                  <input
                    type="text"
                    required
                    placeholder="Iron & Protein Rich Trimester 2 Plan"
                    value={form.planTitle}
                    onChange={(e) => setForm({ ...form, planTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Trimester Focus</label>
                  <select
                    value={form.trimesterFocus}
                    onChange={(e) => setForm({ ...form, trimesterFocus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="First Trimester">First Trimester</option>
                    <option value="Second Trimester">Second Trimester</option>
                    <option value="Third Trimester">Third Trimester</option>
                    <option value="Gestational Diabetes Care">Gestational Diabetes Care</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Calories Target (kcal)</label>
                  <input
                    type="number"
                    value={form.dailyCaloriesTarget}
                    onChange={(e) => setForm({ ...form, dailyCaloriesTarget: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Hydration Goal (ml)</label>
                  <input
                    type="number"
                    value={form.hydrationGoalMl}
                    onChange={(e) => setForm({ ...form, hydrationGoalMl: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Dietary Restrictions</label>
                <input
                  type="text"
                  placeholder="Avoid unpasteurized dairy, excess caffeine, raw seafood"
                  value={form.restrictions}
                  onChange={(e) => setForm({ ...form, restrictions: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Breakfast</label>
                  <input
                    type="text"
                    value={form.breakfast}
                    onChange={(e) => setForm({ ...form, breakfast: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Lunch</label>
                  <input
                    type="text"
                    value={form.lunch}
                    onChange={(e) => setForm({ ...form, lunch: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Evening Snack</label>
                  <input
                    type="text"
                    value={form.snack}
                    onChange={(e) => setForm({ ...form, snack: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Dinner</label>
                  <input
                    type="text"
                    value={form.dinner}
                    onChange={(e) => setForm({ ...form, dinner: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Publish & Sync Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

