import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  CheckCircle2,
  Droplets,
  PhoneCall,
  Pill,
  Smile,
  Utensils,
  Building2,
  Stethoscope,
  Calendar,
  Clock,
  Sparkles,
  ShieldAlert,
  AlertCircle,
  FileText,
  History,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Flame,
  Info,
} from 'lucide-react';

interface PregnancyWellnessPageProps {
  onNavigate: (tab: string) => void;
}

export const PregnancyWellnessPage: React.FC<PregnancyWellnessPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [patient, setPatient] = useState<any | null>(null);
  const [dietData, setDietData] = useState<{
    dietPlans: any[];
    activeDietPlan: any | null;
    hasPrescription: boolean;
    assignedHospitalName?: string;
    assignedHospitalId?: string;
    hospitalRegistrationStatus?: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [dietLoading, setDietLoading] = useState(true);
  const [dietError, setDietError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const loadStatus = async () => {
    try {
      setLoading(true);
      const res = await api.getHealthcareStatus();
      setPatient(res.patient || null);
    } catch (err) {
      console.error('Failed to load wellness status:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDietPlan = async () => {
    try {
      setDietLoading(true);
      setDietError(null);
      const res = await api.getPatientDietPlan();
      setDietData({
        dietPlans: res.dietPlans || [],
        activeDietPlan: res.activeDietPlan || null,
        hasPrescription: Boolean(res.hasPrescription && res.activeDietPlan),
        assignedHospitalName: res.assignedHospitalName,
        assignedHospitalId: res.assignedHospitalId,
        hospitalRegistrationStatus: res.hospitalRegistrationStatus,
      });
      if (res.activeDietPlan?.id) {
        setSelectedPlanId(res.activeDietPlan.id);
      }
    } catch (err: any) {
      console.error('Failed to load patient diet plan:', err);
      setDietError(err?.message || 'Unable to retrieve your hospital diet plan.');
    } finally {
      setDietLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    loadDietPlan();
  }, []);

  const handleEnroll = async () => {
    try {
      setActionMsg(null);
      await api.enrollMaternalPatient({
        patientName: profile?.fullName || 'Member',
        gestationalWeeks: 20,
        trimester: profile?.pregnancyStage || 'Second Trimester',
        expectedDueDate: profile?.expectedDeliveryDate || undefined,
      });
      setActionMsg('Enrolled in Maternal Wellness & Nutrition tracking.');
      await Promise.all([loadStatus(), loadDietPlan()]);
    } catch (err: any) {
      setActionMsg(err?.message || 'Could not enroll in wellness portal.');
    }
  };

  const handleLogHydration = async (delta = 1) => {
    try {
      const current = patient?.dietPlan?.hydrationLogged || 0;
      await api.logHydration(current + delta);
      setActionMsg('Hydration logged.');
      await loadStatus();
    } catch (err: any) {
      setActionMsg(err?.message || 'Unable to log hydration.');
    }
  };

  const handleMarkMeal = async (mealSlot: string) => {
    try {
      await api.markMealEaten(mealSlot);
      setActionMsg(`Updated check-in for ${mealSlot}.`);
      await loadStatus();
    } catch (err: any) {
      setActionMsg(err?.message || 'Unable to update meal check-in.');
    }
  };

  const handleMarkMedication = async (medicineId: string) => {
    try {
      await api.markMedicationTaken(medicineId);
      setActionMsg('Supplement dose recorded.');
      await loadStatus();
    } catch (err: any) {
      setActionMsg(err?.message || 'Unable to update medication schedule.');
    }
  };

  const formatDate = (dateVal?: string) => {
    if (!dateVal) return 'Recently';
    try {
      const d = new Date(dateVal);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateVal;
    }
  };

  const hydrationLogged = patient?.dietPlan?.hydrationLogged || 0;
  const hydrationPct = Math.min(100, Math.round((hydrationLogged / 8) * 100));
  const meds = patient?.medicationSchedule || [];

  // Determine which plan to display (active or selected from history)
  const allPlans = dietData?.dietPlans || [];
  const activePlan = dietData?.activeDietPlan;
  const displayedPlan = (selectedPlanId && allPlans.find((p) => p.id === selectedPlanId)) || activePlan;
  const hasDoctorPlan = Boolean(displayedPlan && (displayedPlan.planTitle || (displayedPlan.meals && displayedPlan.meals.length > 0)));

  // Fallback meals from patient profile if hospital plan meals aren't loaded
  const planMeals = Array.isArray(displayedPlan?.meals) && displayedPlan.meals.length > 0
    ? displayedPlan.meals
    : (Array.isArray(patient?.dietPlan?.hospitalMeals) && patient.dietPlan.hospitalMeals.length > 0
        ? patient.dietPlan.hospitalMeals
        : (patient?.dietPlan?.meals || []));

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Hero Banner with Nordic Calm Gradient */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Utensils className="w-3.5 h-3.5 text-[#E0F2FE]" />
              <span>Maternal Nutrition & Wellness</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Hospital Nutrition, Hydration & Supplement Plan
            </h1>
            <p className="mt-1.5 text-sm text-[#E0F2FE]">
              {patient?.assignedHospitalName
                ? `Synchronized with ${patient.assignedHospitalName} Care Team`
                : 'Personalized clinical nutrition guidance tailored to your pregnancy stage'}
            </p>
          </div>
          {!patient?.isEnrolled && !loading && (
            <button
              type="button"
              onClick={handleEnroll}
              className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#E0F2FE] transition-all shrink-0 shadow-sm"
            >
              Activate Wellness Plan
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between">
          <span>{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="text-emerald-600 hover:text-emerald-800 ml-2"
          >
            &times;
          </button>
        </div>
      )}

      {/* SECTION 1: DOCTOR-PRESCRIBED HOSPITAL DIET PLAN */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#0F766E]/15 text-[#0F766E] flex items-center justify-center font-bold">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#243B5A] flex items-center gap-2">
                Doctor-Prescribed Diet & Meal Plan
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0F766E] border border-[#0F766E]/20">
                  Clinical Prescriptions
                </span>
              </h2>
              <p className="text-xs text-[#777985]">
                Custom maternal meal schedule prescribed exclusively by your assigned hospital care team.
              </p>
            </div>
          </div>

          {/* History Toggle Button */}
          {allPlans.length > 1 && (
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7E5E4] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#E0F2FE]/40 transition-colors self-start sm:self-auto"
            >
              <History className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Plan History ({allPlans.length})</span>
              {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* History Dropdown / Version Selector */}
        {showHistory && allPlans.length > 0 && (
          <div className="p-4 rounded-2xl bg-white border border-[#E7E5E4] shadow-xs space-y-2">
            <div className="text-xs font-bold text-[#243B5A] mb-1">Previous Prescribed Plans:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {allPlans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlanId(p.id)}
                  className={`p-3 rounded-xl border text-left text-xs transition-all ${
                    displayedPlan?.id === p.id
                      ? 'border-[#0F766E] bg-[#E0F2FE]/40 text-[#243B5A] font-bold shadow-2xs'
                      : 'border-[#E7E5E4] bg-[#FFFCFA] text-[#777985] hover:border-[#0F766E]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate font-semibold">{p.planTitle}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        p.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#777985] mt-1">
                    {formatDate(p.createdAt)} • {p.createdByName || 'Doctor'}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {dietError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{dietError}</span>
          </div>
        )}

        {/* Loading State */}
        {dietLoading ? (
          <div className="p-10 rounded-3xl bg-white border border-[#E7E5E4] text-center text-xs text-[#777985] shadow-xs space-y-2">
            <div className="w-7 h-7 border-2 border-[#0F766E] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="font-semibold text-[#243B5A]">Synchronizing with hospital nutrition records...</p>
          </div>
        ) : hasDoctorPlan ? (
          /* Prominent Doctor-Prescribed Plan Card */
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-5">
            {/* Header: Hospital & Doctor details */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#F2EFEF]">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE] text-[#0F766E] text-xs font-bold border border-[#0F766E]/20">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{displayedPlan.hospitalName || patient?.assignedHospitalName || 'Assigned Hospital'}</span>
                    <span className="text-[10px] uppercase tracking-wider bg-white px-1.5 py-0.5 rounded text-[#0F766E] font-extrabold ml-1">
                      Accredited
                    </span>
                  </span>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      displayedPlan.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {displayedPlan.status} Prescribed Plan
                  </span>

                  {displayedPlan.trimesterFocus && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                      {displayedPlan.trimesterFocus}
                    </span>
                  )}
                </div>

                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A]">
                  {displayedPlan.planTitle}
                </h3>

                <div className="flex items-center gap-3 text-xs text-[#777985] flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[#243B5A] font-semibold">
                    <Stethoscope className="w-3.5 h-3.5 text-[#0F766E]" />
                    Prescribed by: {displayedPlan.doctorName || displayedPlan.createdByName || 'Attending Physician'}
                  </span>
                  <span>•</span>
                  {displayedPlan.effectiveDate && (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
                        Effective: {displayedPlan.effectiveDate}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span>Prescribed: {formatDate(displayedPlan.createdAt)}</span>
                  <span>•</span>
                  <span>Last Updated: {formatDate(displayedPlan.updatedAt || displayedPlan.createdAt)}</span>
                </div>
              </div>

              {/* Action: Message care team */}
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E0F2FE] text-[#0F766E] text-xs font-bold hover:bg-[#0F766E] hover:text-white transition-colors shrink-0 self-start lg:self-center"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Clarify with Care Team</span>
              </button>
            </div>

            {/* Target Indicators Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4] space-y-1">
                <span className="text-[11px] font-bold text-[#777985] uppercase tracking-wider flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-600" /> Daily Caloric Target
                </span>
                <p className="text-base font-bold text-[#243B5A]">
                  {displayedPlan.dailyCaloriesTarget
                    ? `${displayedPlan.dailyCaloriesTarget} kcal/day`
                    : '2,200 kcal/day'}
                </p>
                <p className="text-[11px] text-[#777985]">Balanced maternal energy intake</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#E0F2FE]/40 border border-[#0F766E]/20 space-y-1">
                <span className="text-[11px] font-bold text-[#0F766E] uppercase tracking-wider flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-[#0F766E]" /> Daily Hydration Goal
                </span>
                <p className="text-base font-bold text-[#243B5A]">
                  {displayedPlan.hydrationGoalMl
                    ? `${(displayedPlan.hydrationGoalMl / 1000).toFixed(1)} Liters (${displayedPlan.hydrationGoalMl} ml)`
                    : '2.8 Liters daily'}
                </p>
                <p className="text-[11px] text-[#0F766E]">Amniotic fluid & circulation support</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/30 space-y-1">
                <span className="text-[11px] font-bold text-[#A84F70] uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" /> Trimester Focus
                </span>
                <p className="text-base font-bold text-[#243B5A]">
                  {displayedPlan.trimesterFocus || patient?.trimester || 'Second Trimester'}
                </p>
                <p className="text-[11px] text-[#777985]">Stage-specific nutrient density</p>
              </div>
            </div>

            {/* Daily Meal Schedule (5 Slots) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#243B5A] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#0F766E]" />
                  <span>Prescribed Daily Meal Breakdown</span>
                </h4>
                <span className="text-[11px] text-[#777985]">Check off meals as you complete them</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {planMeals.map((meal: any, idx: number) => {
                  const slotTitle = meal.slot || meal.time || `Meal ${idx + 1}`;
                  const slotTime = meal.time && meal.slot ? meal.time : '';
                  const mealItems = meal.items || (Array.isArray(meal.items) ? meal.items.join(', ') : meal.description || 'Nutrient-rich meal');
                  const isDone = Boolean(meal.completed || meal.completedToday);

                  return (
                    <div
                      key={slotTitle + idx}
                      className={`p-4 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                        isDone
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-[#FFFCFA] border-[#E7E5E4] hover:border-[#0F766E]/40'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#243B5A]">{slotTitle}</span>
                          {slotTime && (
                            <span className="text-[11px] font-semibold text-[#777985] bg-white px-2 py-0.5 rounded-md border border-[#E7E5E4]">
                              {slotTime}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#555] leading-relaxed pr-2">
                          {mealItems}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleMarkMeal(slotTitle)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 transition-colors ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-white text-[#243B5A] border border-[#E7E5E4] hover:bg-[#E0F2FE]'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Logged</span>
                          </>
                        ) : (
                          <span>Mark Done</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recommendations & Restrictions Breakdown */}
            {(displayedPlan.recommendations || displayedPlan.restrictions) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {displayedPlan.recommendations && (
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                      <span>Doctor-Recommended Foods</span>
                    </div>
                    <p className="text-xs text-emerald-950/90 leading-relaxed">
                      {displayedPlan.recommendations}
                    </p>
                  </div>
                )}

                {displayedPlan.restrictions && (
                  <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                      <ShieldAlert className="w-4 h-4 text-rose-700" />
                      <span>Foods to Avoid & Dietary Restrictions</span>
                    </div>
                    <p className="text-xs text-rose-950/90 leading-relaxed">
                      {displayedPlan.restrictions}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Doctor's Special Instructions */}
            {displayedPlan.notes && (
              <div className="p-4 rounded-2xl bg-[#E0F2FE]/40 border border-[#0F766E]/20 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
                  <FileText className="w-4 h-4 text-[#0F766E]" />
                  <span>Doctor's Clinical Dietary Instructions</span>
                </div>
                <p className="text-xs text-[#243B5A] leading-relaxed">
                  {displayedPlan.notes}
                </p>
              </div>
            )}
          </div>
        ) : (
          /* Empty State: No Prescribed Plan Yet */
          <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#E7E5E4] text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mx-auto">
              <Utensils className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#243B5A]">
              No Custom Diet Plan Prescribed Yet
            </h3>
            <p className="text-xs sm:text-sm text-[#777985] max-w-lg mx-auto leading-relaxed">
              Your assigned hospital care team{' '}
              {patient?.assignedHospitalName ? `at ${patient.assignedHospitalName}` : ''}{' '}
              has not published a personalized meal schedule for you yet. Once your attending obstetrician or
              clinical nutritionist prescribes your diet plan, it will automatically synchronize here.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold hover:bg-[#0F766E]/90 transition-colors shadow-xs"
              >
                Request Diet Plan from Care Team
              </button>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="px-4 py-2 rounded-xl border border-[#E7E5E4] text-[#243B5A] text-xs font-bold hover:bg-[#FFFCFA] transition-colors"
              >
                View Healthcare & Visits
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: HYDRATION & VITALS TRACKING */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hydration Logger */}
        <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#0F766E]" />
              <span>Daily Hydration Tracker</span>
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Target: {displayedPlan?.hydrationGoalMl ? `${displayedPlan.hydrationGoalMl} ml` : '8 Glasses'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[#E0F2FE]/30 border border-[#0F766E]/20 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#243B5A]">
              <span>Glasses Logged Today</span>
              <span className="text-[#0F766E]">{hydrationLogged} / 8 Glasses</span>
            </div>
            <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-[#E7E5E4]">
              <div
                className="h-full bg-[#0F766E] transition-all"
                style={{ width: `${hydrationPct}%` }}
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleLogHydration(1)}
                className="flex-1 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                + Log 1 Glass (250 ml)
              </button>
              <button
                type="button"
                onClick={() => handleLogHydration(2)}
                className="py-2 px-3 rounded-xl border border-[#E7E5E4] bg-white text-[#243B5A] text-xs font-bold hover:bg-[#E0F2FE] transition-colors"
              >
                + 500 ml Bottle
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4] flex items-center justify-between text-xs">
            <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
              <Smile className="w-4 h-4 text-[#0F766E]" /> Gestational Week
            </span>
            <span className="font-bold text-[#243B5A]">
              {patient?.gestationalWeeks ? `Week ${patient.gestationalWeeks}` : 'Not Specified'}
            </span>
          </div>

          <div className="pt-2 border-t border-[#E7E5E4] flex items-center justify-between text-xs">
            <span className="text-[#777985]">Emergency Obstetric Helpline</span>
            <a href="tel:108" className="font-bold text-rose-700 hover:underline flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> 108 Emergency
            </a>
          </div>
        </div>

        {/* Prenatal Vitamins & Medications */}
        <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <Pill className="w-4 h-4 text-[#A84F70]" />
            <span>Prescribed Prenatal Supplements</span>
          </h2>

          {meds.length > 0 ? (
            <div className="space-y-3">
              {meds.map((med: any) => (
                <div
                  key={med.id}
                  className="p-3.5 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#243B5A]">{med.name}</div>
                    <p className="text-[11px] text-[#777985] mt-0.5">
                      {med.dosage} • {med.timing || med.frequency}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMarkMedication(med.id)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                      med.takenToday
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-white text-[#243B5A] border border-[#E7E5E4] hover:bg-[#F8E8ED]'
                    }`}
                  >
                    {med.takenToday && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                    <span>{med.takenToday ? 'Taken' : 'Take Dose'}</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4] text-xs text-[#777985] text-center space-y-1">
              <Pill className="w-5 h-5 mx-auto text-[#777985]/60 mb-1" />
              <p className="font-semibold text-[#243B5A]">No Active Prescriptions Recorded</p>
              <p>Your doctor's prescribed iron, folic acid, and calcium supplements will be listed here.</p>
            </div>
          )}
        </div>
      </div>

      {/* SECTION 3: GENERAL EDUCATIONAL NUTRITION GUIDANCE */}
      <div className="p-6 rounded-3xl bg-[#FFFCFA] border border-[#E7E5E4] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#777985] uppercase tracking-wider">
          <Info className="w-3.5 h-3.5 text-[#0F766E]" />
          <span>Educational Reference • General Maternal Nutrition Principles</span>
        </div>
        <p className="text-xs text-[#555] leading-relaxed">
          The above prescription is specifically tailored to your medical history by your assigned hospital.
          As a general pregnancy guideline, prioritize bioavailable iron, adequate dietary folate (400-600 mcg/day),
          sufficient calcium for fetal skeletal development (1000 mg/day), and avoid raw sprouts, unpasteurized dairy,
          and excess caffeine. Always follow your attending physician's clinical directions.
        </p>
      </div>
    </div>
  );
};
