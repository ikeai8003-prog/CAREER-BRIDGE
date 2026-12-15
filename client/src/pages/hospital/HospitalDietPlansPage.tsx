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
  Calendar,
  CheckCircle2,
  Edit3,
  Clock,
  Sparkles,
  ShieldAlert,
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
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  const initialFormState = {
    patientUserId: '',
    planTitle: '',
    trimesterFocus: 'Second Trimester',
    dailyCaloriesTarget: '' as number | string,
    hydrationGoalMl: '' as number | string,
    effectiveDate: new Date().toISOString().split('T')[0],
    recommendations: 'Green leafy vegetables, iron-rich lentils, almonds, coconut water, fresh curd',
    restrictions: 'Avoid raw seafood, unpasteurized milk, excess caffeine, processed sugars',
    breakfast: 'Ragi porridge, boiled egg / paneer, soaked almonds, seasonal fruits',
    morningSnack: 'Roasted makhana, tender coconut water or buttermilk',
    lunch: 'Brown rice or 2 phulkas, palak dal, curd, carrot cucumber salad',
    eveningSnack: 'Pomegranate / mixed seeds, warm milk with turmeric',
    dinner: 'Moong dal khichdi with ghee, steamed broccoli and beans',
    notes: 'Stay hydrated with warm water throughout the day. Take prenatal supplements 1 hr after breakfast.',
  };

  const [form, setForm] = useState(initialFormState);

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

  const openCreateModal = () => {
    setEditingPlanId(null);
    setForm(initialFormState);
    setShowModal(true);
  };

  const openEditModal = (plan: any) => {
    setEditingPlanId(plan.id);

    // Extract meals by slot
    const mealsList = Array.isArray(plan.meals) ? plan.meals : [];
    const findSlot = (name: string) => {
      const found = mealsList.find((m: any) =>
        m.slot?.toLowerCase().includes(name.toLowerCase()) || m.time?.toLowerCase().includes(name.toLowerCase())
      );
      return found ? found.items || '' : '';
    };

    setForm({
      patientUserId: plan.patientUserId || '',
      planTitle: plan.planTitle || '',
      trimesterFocus: plan.trimesterFocus || 'Second Trimester',
      dailyCaloriesTarget: plan.dailyCaloriesTarget || '',
      hydrationGoalMl: plan.hydrationGoalMl || '',
      effectiveDate: plan.effectiveDate || new Date().toISOString().split('T')[0],
      recommendations: plan.recommendations || '',
      restrictions: plan.restrictions || '',
      breakfast: findSlot('breakfast') || 'Ragi porridge, boiled egg / paneer, soaked almonds',
      morningSnack: findSlot('morning') || findSlot('snack') || 'Roasted makhana, tender coconut water',
      lunch: findSlot('lunch') || 'Brown rice / 2 phulkas, palak dal, curd, salad',
      eveningSnack: findSlot('evening') || 'Pomegranate, mixed seeds, warm milk',
      dinner: findSlot('dinner') || 'Moong dal khichdi with ghee, steamed greens',
      notes: plan.notes || '',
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
    setSuccessMsg(null);

    // Clinical targets must come from the clinician; never fill them in silently.
    const calories = Number(form.dailyCaloriesTarget);
    const hydration = Number(form.hydrationGoalMl);
    if (!calories || calories < 800 || calories > 5000 || !hydration || hydration < 500 || hydration > 6000) {
      setError('Please enter the daily calorie target (800–5000 kcal) and water goal (500–6000 ml).');
      return;
    }

    const mealsPayload = [
      { slot: 'Breakfast', time: '08:30 AM', items: form.breakfast },
      { slot: 'Morning Snacks', time: '11:00 AM', items: form.morningSnack },
      { slot: 'Lunch', time: '01:00 PM', items: form.lunch },
      { slot: 'Evening Snacks', time: '05:00 PM', items: form.eveningSnack },
      { slot: 'Dinner', time: '08:00 PM', items: form.dinner },
    ];

    try {
      if (editingPlanId) {
        await api.updateHospitalDietPlan(editingPlanId, {
          planTitle: form.planTitle,
          trimesterFocus: form.trimesterFocus,
          dailyCaloriesTarget: calories,
          hydrationGoalMl: hydration,
          effectiveDate: form.effectiveDate,
          recommendations: form.recommendations,
          restrictions: form.restrictions,
          meals: mealsPayload,
          notes: form.notes,
          status: 'ACTIVE',
        });
        setSuccessMsg('Diet plan updated and synchronized with patient portal.');
      } else {
        await api.createHospitalDietPlan({
          patientUserId: form.patientUserId,
          planTitle: form.planTitle,
          trimesterFocus: form.trimesterFocus,
          dailyCaloriesTarget: calories,
          hydrationGoalMl: hydration,
          effectiveDate: form.effectiveDate,
          recommendations: form.recommendations,
          restrictions: form.restrictions,
          meals: mealsPayload,
          notes: form.notes,
        });
        setSuccessMsg('New diet plan prescribed and synchronized with patient portal.');
      }
      setShowModal(false);
      setEditingPlanId(null);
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

  const formatDate = (isoString?: string) => {
    if (!isoString) return 'N/A';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Patient Nutrition & Diet Plans
            </h1>
            <p className="text-sm text-[#525666] mt-1">
              Create and manage doctor-prescribed daily maternal meal schedules, hydration goals, and dietary guidelines.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Prescribe Diet Plan</span>
          </button>
        </div>

        {/* Filter Controls */}
        <div className="mt-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-4 border-t border-[#F2EFEF]">
          <div className="flex flex-wrap gap-2">
            {DIET_TABS.map((tab) => (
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
            <option value="">All Assigned Patients</option>
            {patients.map((p) => (
              <option key={p.patientUserId} value={p.patientUserId}>
                {p.fullName || p.name || 'Patient'} ({p.email})
              </option>
            ))}
          </select>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#525666]">Loading clinical nutrition plans...</p>
        </div>
      ) : plans.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Utensils className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Diet Plans Prescribed</h3>
          <p className="text-sm text-[#525666] mt-1">
            Create a custom pregnancy meal schedule for any assigned patient to sync directly to their Nutrition & Wellness page.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-xs space-y-4 hover:border-[#243B5A]/30 transition-all">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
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
                    {plan.effectiveDate && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525666]">
                        <Calendar className="w-3 h-3 text-[#A84F70]" /> Effective: {plan.effectiveDate}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base text-[#243B5A]">{plan.planTitle}</h3>
                  <div className="flex items-center gap-3 text-xs text-[#525666] flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#A84F70]" /> Patient: <strong>{plan.patientName}</strong>
                    </span>
                    <span>•</span>
                    <span>Prescribed by: <strong>{plan.createdByName || 'Attending Physician'}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(plan)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED]/40 transition-colors"
                    title="Edit Plan"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#243B5A]" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleStatus(plan)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA] transition-colors"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{plan.status === 'ACTIVE' ? 'Archive' : 'Restore'}</span>
                  </button>
                </div>
              </div>

              {/* Targets & Hydration */}
              <div className="flex flex-wrap gap-2.5 text-xs">
                {plan.dailyCaloriesTarget && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-50 text-amber-800 font-semibold border border-amber-200/60">
                    <Flame className="w-3.5 h-3.5 text-amber-600" /> {plan.dailyCaloriesTarget} kcal/day
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-sky-50 text-sky-800 font-semibold border border-sky-200/60">
                  <Droplets className="w-3.5 h-3.5 text-sky-600" /> {plan.hydrationGoalMl} ml hydration/day
                </span>
              </div>

              {/* Recommendations & Restrictions */}
              {(plan.recommendations || plan.restrictions) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {plan.recommendations && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-900 space-y-1">
                      <div className="font-bold flex items-center gap-1 text-emerald-800 text-[11px]">
                        <Sparkles className="w-3 h-3 text-emerald-600" /> Recommended Foods
                      </div>
                      <p className="text-[11px] leading-relaxed text-emerald-900/90">{plan.recommendations}</p>
                    </div>
                  )}
                  {plan.restrictions && (
                    <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/60 text-rose-900 space-y-1">
                      <div className="font-bold flex items-center gap-1 text-rose-800 text-[11px]">
                        <ShieldAlert className="w-3 h-3 text-rose-600" /> Foods to Avoid
                      </div>
                      <p className="text-[11px] leading-relaxed text-rose-900/90">{plan.restrictions}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Meals Schedule */}
              {Array.isArray(plan.meals) && plan.meals.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#F2EFEF]">
                  <div className="text-[11px] font-bold text-[#525666] uppercase tracking-wider mb-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#243B5A]" /> Daily Meal Schedule
                  </div>
                  {plan.meals.map((m: any, idx: number) => (
                    <div key={idx} className="text-xs flex items-start gap-2 bg-[#FFFCFA] p-2 rounded-xl border border-[#E9E4E5]/60">
                      <span className="font-bold text-[#243B5A] min-w-[105px] shrink-0">
                        {m.slot} {m.time ? `(${m.time})` : ''}:
                      </span>
                      <span className="text-[#555] leading-relaxed">{m.items}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Notes */}
              {plan.notes && (
                <div className="p-2.5 rounded-xl bg-[#F8E8ED]/30 border border-[#D58AA0]/20 text-xs">
                  <span className="font-bold text-[#243B5A]">Clinical Dietary Instructions: </span>
                  <span className="text-[#555]">{plan.notes}</span>
                </div>
              )}

              {/* Timestamps */}
              <div className="pt-2 border-t border-[#F2EFEF] flex items-center justify-between text-[11px] text-[#999]">
                <span>Created: {formatDate(plan.createdAt)}</span>
                <span>Last Updated: {formatDate(plan.updatedAt || plan.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Diet Plan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-playfair text-xl font-bold text-[#243B5A]">
                {editingPlanId ? 'Update Patient Diet Plan' : 'Prescribe Patient Diet Plan'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#525666] hover:text-gray-600 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Assigned Patient *</label>
                <select
                  required
                  disabled={Boolean(editingPlanId)}
                  value={form.patientUserId}
                  onChange={(e) => setForm({ ...form, patientUserId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-medium"
                >
                  <option value="">Select assigned patient...</option>
                  {patients.map((p) => (
                    <option key={p.patientUserId} value={p.patientUserId}>
                      {p.fullName || p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Plan Title *</label>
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
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Trimester Focus</label>
                  <select
                    value={form.trimesterFocus}
                    onChange={(e) => setForm({ ...form, trimesterFocus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  >
                    <option value="First Trimester">First Trimester</option>
                    <option value="Second Trimester">Second Trimester</option>
                    <option value="Third Trimester">Third Trimester</option>
                    <option value="Gestational Diabetes Care">Gestational Diabetes Care</option>
                    <option value="Postpartum Recovery">Postpartum Recovery</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Calories Target (kcal)</label>
                  <input
                    type="number"
                    value={form.dailyCaloriesTarget}
                    onChange={(e) => setForm({ ...form, dailyCaloriesTarget: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Hydration Goal (ml)</label>
                  <input
                    type="number"
                    value={form.hydrationGoalMl}
                    onChange={(e) => setForm({ ...form, hydrationGoalMl: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-emerald-800 mb-1">Food Recommendations</label>
                  <textarea
                    rows={2}
                    placeholder="Green leafy veggies, soaked almonds, boiled eggs, citrus fruits..."
                    value={form.recommendations}
                    onChange={(e) => setForm({ ...form, recommendations: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-rose-800 mb-1">Foods to Avoid</label>
                  <textarea
                    rows={2}
                    placeholder="Raw papaya, unpasteurized dairy, excess caffeine, high mercury fish..."
                    value={form.restrictions}
                    onChange={(e) => setForm({ ...form, restrictions: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>
              </div>

              {/* 5 Daily Meal Slots */}
              <div className="space-y-2 pt-2 border-t border-[#F2EFEF]">
                <label className="block text-xs font-bold text-[#243B5A]">Daily Meal Schedule (5 Daily Slots)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#525666] mb-0.5">Breakfast (08:30 AM)</label>
                    <input
                      type="text"
                      value={form.breakfast}
                      onChange={(e) => setForm({ ...form, breakfast: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#525666] mb-0.5">Morning Snacks (11:00 AM)</label>
                    <input
                      type="text"
                      value={form.morningSnack}
                      onChange={(e) => setForm({ ...form, morningSnack: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#525666] mb-0.5">Lunch (01:00 PM)</label>
                    <input
                      type="text"
                      value={form.lunch}
                      onChange={(e) => setForm({ ...form, lunch: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#525666] mb-0.5">Evening Snacks (05:00 PM)</label>
                    <input
                      type="text"
                      value={form.eveningSnack}
                      onChange={(e) => setForm({ ...form, eveningSnack: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#525666] mb-0.5">Dinner (08:00 PM)</label>
                    <input
                      type="text"
                      value={form.dinner}
                      onChange={(e) => setForm({ ...form, dinner: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Doctor's Dietary Instructions</label>
                <textarea
                  rows={2}
                  placeholder="Clinical notes, hydration tips, vitamin supplement timing..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F2EFEF]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50 shadow-xs"
                >
                  {saving ? 'Synchronizing...' : editingPlanId ? 'Save & Sync Plan' : 'Publish & Prescribe Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
