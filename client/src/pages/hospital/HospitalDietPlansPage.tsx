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
  CheckCircle2,
  Edit,
  X,
  Sparkles,
  ShieldCheck,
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
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  const [form, setForm] = useState({
    patientUserId: '',
    planTitle: '',
    trimesterFocus: 'Second Trimester',
    dailyCaloriesTarget: 2200,
    hydrationGoalMl: 2800,
    restrictions: 'Avoid unpasteurized dairy, excess caffeine, raw seafood',
    breakfast: 'Ragi porridge, boiled egg / paneer, soaked almonds',
    morningSnacks: 'Fresh fruit bowl (apple/pomegranate) & coconut water',
    lunch: 'Brown rice / 2 whole wheat rotis, palak dal, seasonal salad, curd',
    eveningSnacks: 'Roasted makhana & vegetable soup or herbal tea',
    dinner: 'Vegetable khichdi with ghee, steamed greens, warm turmeric milk',
    dietaryInstructions: 'Eat small frequent meals every 2-3 hours. Walk 15 mins after main meals.',
    recommendations: 'Maintain minimum 3 Liters hydration. Report severe morning nausea.',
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

  const handleOpenCreate = () => {
    setEditingPlanId(null);
    setForm({
      patientUserId: '',
      planTitle: '',
      trimesterFocus: 'Second Trimester',
      dailyCaloriesTarget: 2200,
      hydrationGoalMl: 2800,
      restrictions: 'Avoid unpasteurized dairy, excess caffeine, raw seafood',
      breakfast: 'Ragi porridge, boiled egg / paneer, soaked almonds',
      morningSnacks: 'Fresh fruit bowl (apple/pomegranate) & coconut water',
      lunch: 'Brown rice / 2 whole wheat rotis, palak dal, seasonal salad, curd',
      eveningSnacks: 'Roasted makhana & vegetable soup or herbal tea',
      dinner: 'Vegetable khichdi with ghee, steamed greens, warm turmeric milk',
      dietaryInstructions: 'Eat small frequent meals every 2-3 hours. Walk 15 mins after main meals.',
      recommendations: 'Maintain minimum 3 Liters hydration. Report severe morning nausea.',
    });
    setShowModal(true);
  };

  const handleOpenEdit = (plan: any) => {
    setEditingPlanId(plan.id);
    let bf = '';
    let ms = '';
    let ln = '';
    let es = '';
    let dn = '';
    if (Array.isArray(plan.meals)) {
      plan.meals.forEach((m: any) => {
        const s = (m.slot || '').toLowerCase();
        if (s.includes('breakfast')) bf = m.items;
        else if (s.includes('morning')) ms = m.items;
        else if (s.includes('lunch')) ln = m.items;
        else if (s.includes('evening') || s.includes('snack')) es = m.items;
        else if (s.includes('dinner')) dn = m.items;
      });
    }

    setForm({
      patientUserId: plan.patientUserId,
      planTitle: plan.planTitle || '',
      trimesterFocus: plan.trimesterFocus || 'Second Trimester',
      dailyCaloriesTarget: Number(plan.dailyCaloriesTarget) || 2200,
      hydrationGoalMl: Number(plan.hydrationGoalMl) || 2800,
      restrictions: plan.restrictions || '',
      breakfast: bf || 'Ragi porridge, boiled egg / paneer, soaked almonds',
      morningSnacks: ms || 'Fresh fruit bowl & coconut water',
      lunch: ln || 'Brown rice / rotis, palak dal, salad, curd',
      eveningSnacks: es || 'Roasted makhana & vegetable soup',
      dinner: dn || 'Vegetable khichdi with ghee & steamed greens',
      dietaryInstructions: plan.notes || 'Eat small frequent meals every 2-3 hours.',
      recommendations: plan.recommendations || 'Maintain minimum 3 Liters hydration.',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientUserId) {
      setError('Please select an authorized patient.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        patientUserId: form.patientUserId,
        planTitle: form.planTitle,
        trimesterFocus: form.trimesterFocus,
        dailyCaloriesTarget: Number(form.dailyCaloriesTarget) || 2200,
        hydrationGoalMl: Number(form.hydrationGoalMl) || 2500,
        restrictions: form.restrictions,
        meals: [
          { slot: 'Breakfast', time: '08:30 AM', items: form.breakfast },
          { slot: 'Morning Snacks', time: '11:00 AM', items: form.morningSnacks },
          { slot: 'Lunch', time: '01:00 PM', items: form.lunch },
          { slot: 'Evening Snacks', time: '05:00 PM', items: form.eveningSnacks },
          { slot: 'Dinner', time: '08:00 PM', items: form.dinner },
        ],
        notes: form.dietaryInstructions,
        recommendations: form.recommendations,
      };

      if (editingPlanId) {
        await api.updateHospitalDietPlan(editingPlanId, payload);
      } else {
        await api.createHospitalDietPlan(payload);
      }

      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to save diet plan.');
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
              Patient Diet & Nutrition Plans
            </h1>
            <p className="text-sm text-[#777985] mt-1">
              Create and manage doctor-verified 5-meal nutrition plans tailored to maternal gestational milestones.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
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
          <p className="text-sm text-[#777985]">Loading patient diet plans...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Utensils className="w-10 h-10 text-[#0F766E] mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Diet Plans Prescribed</h3>
          <p className="text-sm text-[#777985] mt-1">
            Create a personalized trimester nutrition plan for any authorized patient.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-2xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                        plan.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {plan.status}
                    </span>
                    <h3 className="font-bold text-base text-[#243B5A]">{plan.planTitle}</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                      {plan.trimesterFocus}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-[#777985] mt-1">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#243B5A]">
                      <User className="w-3.5 h-3.5 text-[#A84F70]" /> {plan.patientName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-600" /> {plan.dailyCaloriesTarget || 2200} kcal/day
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5 text-blue-600" /> {plan.hydrationGoalMl || 2800} ml/day
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(plan)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] text-xs font-bold hover:bg-[#F8E8ED]/40 transition-colors"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Edit Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(plan)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      plan.status === 'ACTIVE'
                        ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{plan.status === 'ACTIVE' ? 'Archive' : 'Activate'}</span>
                  </button>
                </div>
              </div>

              {/* Meals Grid */}
              {Array.isArray(plan.meals) && plan.meals.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[#E9E4E5]">
                  {plan.meals.map((m: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs">
                      <div className="font-bold text-[#243B5A] text-[11px]">{m.slot || `Meal ${idx + 1}`}</div>
                      <div className="text-[10px] text-[#777985]">{m.time || ''}</div>
                      <p className="text-[11px] text-[#777985] mt-1 line-clamp-3">{m.items}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Instructions & Recommendations */}
              {(plan.notes || plan.recommendations || plan.restrictions) && (
                <div className="pt-2 border-t border-[#E9E4E5] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {plan.notes && (
                    <div className="p-3 rounded-xl bg-[#E8F0F8]/40 border border-[#7696B8]/30">
                      <strong>Dietary Instructions:</strong> {plan.notes}
                    </div>
                  )}
                  {plan.recommendations && (
                    <div className="p-3 rounded-xl bg-[#F8E8ED]/40 border border-[#D58AA0]/30">
                      <strong>Doctor Recommendations:</strong> {plan.recommendations}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-2xl w-full p-6 sm:p-7 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-playfair text-xl font-bold text-[#243B5A]">
                {editingPlanId ? 'Update Patient Diet Plan' : 'Create 5-Meal Patient Diet Plan'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-[#777985]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Authorized Patient</label>
                <select
                  required
                  disabled={Boolean(editingPlanId)}
                  value={form.patientUserId}
                  onChange={(e) => setForm({ ...form, patientUserId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] disabled:opacity-70"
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
                  <label className="block font-bold text-[#243B5A] mb-1">Plan Title</label>
                  <input
                    type="text"
                    required
                    placeholder="Iron & Protein Rich Trimester 2 Plan"
                    value={form.planTitle}
                    onChange={(e) => setForm({ ...form, planTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Trimester Focus</label>
                  <select
                    value={form.trimesterFocus}
                    onChange={(e) => setForm({ ...form, trimesterFocus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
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
                  <label className="block font-bold text-[#243B5A] mb-1">Calories Target (kcal/day)</label>
                  <input
                    type="number"
                    value={form.dailyCaloriesTarget}
                    onChange={(e) => setForm({ ...form, dailyCaloriesTarget: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Hydration Goal (ml/day)</label>
                  <input
                    type="number"
                    value={form.hydrationGoalMl}
                    onChange={(e) => setForm({ ...form, hydrationGoalMl: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
              </div>

              {/* 5 Meal Slots */}
              <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
                <div className="font-bold text-[#243B5A] text-xs uppercase tracking-wide">
                  Meal-Wise Dietary Routine
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="block font-semibold text-[#243B5A] text-[11px] mb-0.5">1. Breakfast (08:30 AM)</label>
                    <input
                      type="text"
                      required
                      value={form.breakfast}
                      onChange={(e) => setForm({ ...form, breakfast: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F766E] text-[11px] mb-0.5">2. Morning Snacks (11:00 AM)</label>
                    <input
                      type="text"
                      required
                      value={form.morningSnacks}
                      onChange={(e) => setForm({ ...form, morningSnacks: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#243B5A] text-[11px] mb-0.5">3. Lunch (01:00 PM)</label>
                    <input
                      type="text"
                      required
                      value={form.lunch}
                      onChange={(e) => setForm({ ...form, lunch: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#D58AA0] text-[11px] mb-0.5">4. Evening Snacks (05:00 PM)</label>
                    <input
                      type="text"
                      required
                      value={form.eveningSnacks}
                      onChange={(e) => setForm({ ...form, eveningSnacks: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1B2E46] text-[11px] mb-0.5">5. Dinner (08:00 PM)</label>
                    <input
                      type="text"
                      required
                      value={form.dinner}
                      onChange={(e) => setForm({ ...form, dinner: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Dietary Instructions</label>
                <textarea
                  rows={2}
                  value={form.dietaryInstructions}
                  onChange={(e) => setForm({ ...form, dietaryInstructions: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Doctor Recommendations</label>
                <textarea
                  rows={2}
                  value={form.recommendations}
                  onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E9E4E5]">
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
                  {saving ? 'Saving...' : editingPlanId ? 'Update Diet Plan' : 'Publish & Sync Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
