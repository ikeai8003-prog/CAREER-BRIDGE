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
  AlertCircle,
  FileText,
  User,
  Calendar,
  Clock,
  Sparkles,
  Info,
  ShieldCheck,
  Building2,
  Stethoscope,
  ShieldAlert,
  History,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Flame,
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
  const [doctorMedications, setDoctorMedications] = useState<any[]>([]);
  const [medFilter, setMedFilter] = useState<'ALL' | 'ACTIVE' | 'DISCONTINUED'>('ALL');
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

  const [takenMeds, setTakenMeds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_taken_meds');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const loadStatus = async () => {
    try {
      const res = await api.getHealthcareStatus();
      setPatient(res.patient || null);
    } catch (err) {
      console.error('Failed to load healthcare status:', err);
    }
  };

  const loadMedications = async () => {
    try {
      const res = await api.getPatientHospitalMedications();
      setDoctorMedications(res.medications || []);
    } catch (err) {
      console.error('Failed to load medications:', err);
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

  const loadAll = async () => {
    try {
      setLoading(true);
      await Promise.allSettled([loadStatus(), loadMedications(), loadDietPlan()]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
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
      await loadAll();
    } catch (err: any) {
      setActionMsg(err?.message || 'Could not enroll in wellness portal.');
    }
  };

  const handleLogHydration = async (delta = 1) => {
    try {
      const current = patient?.dietPlan?.hydrationLogged || 0;
      await api.logHydration(current + delta);
      setActionMsg('Hydration logged successfully.');
      const res = await api.getHealthcareStatus();
      setPatient(res.patient || null);
    } catch (err: any) {
      setActionMsg(err?.message || 'Unable to log hydration.');
    }
  };

  const handleMarkMeal = async (mealSlot: string) => {
    try {
      await api.markMealEaten(mealSlot);
      setActionMsg(`Updated meal check-in for ${mealSlot}.`);
      await loadStatus();
    } catch (err: any) {
      setActionMsg(err?.message || 'Unable to update meal check-in.');
    }
  };

  const handleToggleMedTaken = async (med: any) => {
    const medId = med.id || med.medicationName;
    const isNowTaken = !takenMeds[medId];
    const updated = { ...takenMeds, [medId]: isNowTaken };
    setTakenMeds(updated);
    try {
      localStorage.setItem('careerbridge_taken_meds', JSON.stringify(updated));
      if (isNowTaken) {
        await api.markMedicationTaken(medId);
      }
      setActionMsg(
        isNowTaken
          ? `Marked ${med.medicationName || med.name} as taken today.`
          : `Reset dose status for ${med.medicationName || med.name}.`
      );
    } catch (err: any) {
      setActionMsg(err?.message || 'Dose recorded locally.');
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

  // Filter doctor medications
  const filteredMeds = doctorMedications.filter((m) => {
    if (medFilter === 'ACTIVE') return m.status === 'ACTIVE';
    if (medFilter === 'DISCONTINUED') return m.status === 'DISCONTINUED';
    return true;
  });

  // Determine which diet plan to display (active or selected from history)
  const allPlans = dietData?.dietPlans || [];
  const activePlan = dietData?.activeDietPlan;
  const displayedPlan = (selectedPlanId && allPlans.find((p) => p.id === selectedPlanId)) || activePlan;
  const hasDoctorPlan = Boolean(displayedPlan && (displayedPlan.planTitle || (displayedPlan.meals && displayedPlan.meals.length > 0)));

  // Fallback meals from patient profile if hospital plan meals aren\'t loaded
  const planMeals = Array.isArray(displayedPlan?.meals) && displayedPlan.meals.length > 0
    ? displayedPlan.meals
    : (Array.isArray(patient?.dietPlan?.hospitalMeals) && patient.dietPlan.hospitalMeals.length > 0
        ? patient.dietPlan.hospitalMeals
        : (patient?.dietPlan?.meals || []));

  return (
    <div className="space-y-6 animate-fade-in pb-12 font-sans">
      {/* Hero Banner with Nordic Calm Gradient */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Utensils className="w-3.5 h-3.5 text-[#E0F2FE]" />
              <span>Maternal Nutrition & Wellness</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Doctor-Prescribed Nutrition, Diet & Medications
            </h1>
            <p className="mt-1.5 text-sm text-[#E0F2FE]">
              {patient?.assignedHospitalName
                ? `Synchronized with ${patient.assignedHospitalName} Care Team • ${patient?.trimester || profile?.pregnancyStage || 'Active Care'}`
                : 'Personalized clinical nutrition and verified medications tailored to your pregnancy stage'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!patient?.isEnrolled && !loading && (
              <button
                type="button"
                onClick={handleEnroll}
                className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#E0F2FE] transition-all shrink-0 shadow-sm"
              >
                Activate Daily Wellness Plan
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-hospitals')}
              className="px-4 py-2.5 rounded-xl bg-white/20 text-white font-bold text-xs hover:bg-white/30 backdrop-blur-sm transition-all shrink-0"
            >
              Registered Hospital Care
            </button>
          </div>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between">
          <span>{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="text-emerald-600 hover:text-emerald-800 ml-2 font-bold"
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
                  {displayedPlan?.trimesterFocus || patient?.trimester || profile?.pregnancyStage || 'Trimester Plan'}
                </span>
              </h2>
              <p className="text-xs text-[#525666]">
                Prescribed by attending clinical obstetrician • Live synchronization with hospital portal
              </p>
            </div>
          </div>

          {/* History Toggle Button */}
          {allPlans.length > 1 && (
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7E5E4] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors"
            >
              <History className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Plan History ({allPlans.length})</span>
              {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* History Dropdown / Version Selector */}
        {showHistory && allPlans.length > 1 && (
          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4] space-y-2">
            <div className="text-xs font-bold text-[#243B5A]">Select Diet Plan Version:</div>
            <div className="flex flex-wrap gap-2">
              {allPlans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    (selectedPlanId === plan.id || (!selectedPlanId && plan.status === 'ACTIVE'))
                      ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                      : 'bg-white text-[#243B5A] border-[#E7E5E4] hover:bg-[#E0F2FE]'
                  }`}
                >
                  {plan.planTitle || 'Diet Plan'} ({plan.status}) • {formatDate(plan.updatedAt || plan.effectiveDate)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {dietError && !hasDoctorPlan && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{dietError}</span>
            </div>
            <button
              type="button"
              onClick={loadDietPlan}
              className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {dietLoading && !hasDoctorPlan ? (
          <div className="p-8 rounded-3xl bg-white border border-[#E7E5E4] text-center text-xs text-[#525666]">
            Synchronizing prescription diet plan from your hospital portal...
          </div>
        ) : hasDoctorPlan ? (
          /* Card: Active Doctor-Prescribed Diet Plan */
          <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-5">
            {/* Header: Hospital & Doctor details */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7E5E4]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-[#243B5A]">
                    {displayedPlan.planTitle || 'Maternal Clinical Diet Regimen'}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {displayedPlan.status || 'ACTIVE'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#525666]">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
                    {displayedPlan.hospitalName || dietData?.assignedHospitalName || 'Registered Hospital'}
                  </span>
                  {displayedPlan.prescribedByDoctor && (
                    <span className="flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 text-[#0F766E]" />
                      Dr. {displayedPlan.prescribedByDoctor}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#525666]" />
                    Last Updated: {formatDate(displayedPlan.updatedAt || displayedPlan.effectiveDate)}
                  </span>
                </div>
              </div>

              {/* Action: Message care team */}
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E0F2FE] text-[#0F766E] text-xs font-bold hover:bg-[#0F766E] hover:text-white transition-colors self-start sm:self-auto"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Dietitian</span>
              </button>
            </div>

            {/* Target Indicators Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4]">
                <div className="flex items-center gap-1.5 text-xs text-[#525666] font-semibold">
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  <span>Daily Calories</span>
                </div>
                <div className="text-base font-bold text-[#243B5A] mt-1">
                  {displayedPlan.dailyCaloriesTarget ? `${displayedPlan.dailyCaloriesTarget} kcal` : '2,200 kcal'}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4]">
                <div className="flex items-center gap-1.5 text-xs text-[#525666] font-semibold">
                  <Droplets className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>Hydration Goal</span>
                </div>
                <div className="text-base font-bold text-[#243B5A] mt-1">
                  {displayedPlan.hydrationGoalMl ? `${displayedPlan.hydrationGoalMl} ml` : '3,000 ml'}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4]">
                <div className="flex items-center gap-1.5 text-xs text-[#525666] font-semibold">
                  <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>Schedule</span>
                </div>
                <div className="text-base font-bold text-[#243B5A] mt-1">5 Meals / Day</div>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4]">
                <div className="flex items-center gap-1.5 text-xs text-[#525666] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Trimester Focus</span>
                </div>
                <div className="text-base font-bold text-[#243B5A] mt-1 truncate">
                  {displayedPlan.trimesterFocus || 'Second Trimester'}
                </div>
              </div>
            </div>

            {/* Daily Meal Schedule (5 Slots) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#243B5A] tracking-wider uppercase">
                  Doctor-Prescribed 5-Meal Schedule
                </h4>
                <span className="text-[11px] text-[#525666]">Tap checkmark to log completion</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {planMeals.map((meal: any, idx: number) => {
                  const slotKey = meal.slot || meal.name || `Meal ${idx + 1}`;
                  const isEaten = Boolean(meal.eaten);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                        isEaten
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'bg-[#FFFCFA] border-[#E7E5E4] hover:border-[#0F766E]/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#243B5A] truncate">{slotKey}</span>
                          <button
                            type="button"
                            onClick={() => handleMarkMeal(slotKey)}
                            title={isEaten ? 'Marked complete' : 'Click to log meal'}
                            className={`p-1 rounded-lg transition-colors ${
                              isEaten
                                ? 'text-emerald-700 hover:text-emerald-900 bg-emerald-100'
                                : 'text-[#525666] hover:text-[#0F766E] hover:bg-[#E0F2FE]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>
                        {meal.time && (
                          <div className="text-[11px] text-[#525666] flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" /> {meal.time}
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#E7E5E4]/60">
                        <p className="text-xs text-[#243B5A] font-medium leading-relaxed">
                          {meal.items || meal.description || 'Nutritional meal prescribed by clinical team'}
                        </p>
                        {meal.calories && (
                          <span className="inline-block text-[10px] text-amber-700 font-semibold mt-1">
                            ~{meal.calories} kcal
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recommendations & Restrictions Breakdown */}
            {(displayedPlan.recommendations || displayedPlan.restrictions) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {displayedPlan.recommendations && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Doctor Dietary Recommendations</span>
                    </div>
                    <p className="text-xs text-emerald-950 leading-relaxed">
                      {displayedPlan.recommendations}
                    </p>
                  </div>
                )}

                {displayedPlan.restrictions && (
                  <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                      <span>Foods to Limit or Avoid</span>
                    </div>
                    <p className="text-xs text-rose-950 leading-relaxed">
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
            <p className="text-xs sm:text-sm text-[#525666] max-w-lg mx-auto leading-relaxed">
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

      {/* SECTION 2: DOCTOR-PRESCRIBED MEDICATIONS & SUPPLEMENTS */}
      <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Pill className="w-5 h-5 text-[#A84F70]" />
              Doctor-Prescribed Medications & Supplements
            </h2>
            <p className="text-xs text-[#525666] mt-0.5">
              Verified medications prescribed by your hospital care provider. Track your daily adherence below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(['ALL', 'ACTIVE', 'DISCONTINUED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMedFilter(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  medFilter === tab
                    ? 'bg-[#243B5A] text-white border-[#243B5A]'
                    : 'bg-[#FFFCFA] text-[#525666] border-[#E7E5E4] hover:text-[#243B5A]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredMeds.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E7E5E4] text-center text-xs text-[#525666] space-y-1">
            <Pill className="w-8 h-8 text-[#A84F70] mx-auto mb-2 opacity-50" />
            <p className="font-bold text-[#243B5A]">No Medications In This Category</p>
            <p>Your doctor has not prescribed any medications matching this filter.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMeds.map((med: any) => {
              const medId = med.id || med.medicationName;
              const isTaken = Boolean(takenMeds[medId]);
              const isActive = med.status === 'ACTIVE';

              return (
                <div
                  key={med.id || med.medicationName}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    !isActive
                      ? 'bg-slate-50 border-slate-200 opacity-70'
                      : isTaken
                      ? 'bg-[#F8E8ED]/30 border-[#A84F70]/30'
                      : 'bg-white border-[#E7E5E4] hover:border-[#A84F70]/40'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#243B5A]">
                          {med.medicationName}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {med.status || 'ACTIVE'}
                        </span>
                        {med.dosage && (
                          <span className="text-xs font-semibold text-[#525666] bg-[#FFFCFA] border border-[#E7E5E4] px-2 py-0.5 rounded-lg">
                            {med.dosage}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#525666] flex flex-wrap items-center gap-x-3 gap-y-1">
                        {med.frequency && (
                          <span className="flex items-center gap-1 font-medium text-[#243B5A]">
                            <Clock className="w-3.5 h-3.5 text-[#A84F70]" />
                            {med.frequency}
                          </span>
                        )}
                        {med.doctorName && (
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-[#0F766E]" />
                            Prescribed by Dr. {med.doctorName}
                          </span>
                        )}
                        {med.createdAt && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#525666]" />
                            Prescribed on {formatDate(med.createdAt)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      {isActive && (
                        <button
                          type="button"
                          onClick={() => handleToggleMedTaken(med)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            isTaken
                              ? 'bg-[#A84F70] text-white shadow-xs'
                              : 'bg-white border border-[#A84F70] text-[#A84F70] hover:bg-[#F8E8ED]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isTaken ? 'Dose Taken Today' : 'Mark Dose Taken'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="mt-3 pt-3 border-t border-[#E7E5E4] grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {med.startDate && (
                      <div className="text-[#525666]">
                        <span className="font-semibold text-[#243B5A]">Start Date: </span>
                        {formatDate(med.startDate)}
                      </div>
                    )}
                    {med.endDate && (
                      <div className="text-[#525666]">
                        <span className="font-semibold text-[#243B5A]">End Date: </span>
                        {formatDate(med.endDate)}
                      </div>
                    )}
                    {med.instructions && (
                      <div className="sm:col-span-3 text-[#525666] bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E7E5E4] mt-1">
                        <span className="font-bold text-[#243B5A]">Doctor Instructions: </span>
                        {med.instructions}
                      </div>
                    )}
                  </div>

                  {med.prescriptionUrl && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                      <FileText className="w-3.5 h-3.5 text-[#A84F70]" />
                      <a
                        href={med.prescriptionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-[#A84F70] hover:underline"
                      >
                        View Prescription Document / PDF
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 3: HYDRATION & VITALS TRACKING */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hydration Logger */}
        <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#0F766E]" />
              <span>Daily Hydration Tracker</span>
            </h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Target: {displayedPlan?.hydrationGoalMl ? `${displayedPlan.hydrationGoalMl} ml` : '8 Glasses (2.5L)'}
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
            <span className="text-[#525666]">Emergency Obstetric Helpline</span>
            <a href="tel:108" className="font-bold text-rose-700 hover:underline flex items-center gap-1">
              <PhoneCall className="w-3.5 h-3.5" /> 108 Emergency
            </a>
          </div>
        </div>

        {/* Nutritional Guidance Summary Card */}
        <div className="p-6 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-4">
          <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#A84F70]" />
            <span>Clinical Nutrition Essentials</span>
          </h2>

          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 space-y-1">
              <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
                <span>Doctor Recommendations & Safe Nutrition</span>
              </div>
              <p className="text-xs text-[#525666] leading-relaxed">
                Ensure all meals contain sufficient protein and dietary fiber. Hydrate regularly throughout the day.
                Notify your doctor or obstetrician immediately if experiencing severe nausea, dizziness or persistent heartburn.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#E0F2FE]/30 border border-[#0F766E]/20 space-y-1">
              <div className="text-xs font-bold text-[#243B5A] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#0F766E]" />
                <span>Prescription Synchronization Notice</span>
              </div>
              <p className="text-xs text-[#525666] leading-relaxed">
                Any modifications made to your medications, dosage schedules, or dietary requirements by your doctor in
                the Hospital Portal are immediately reflected here in real time.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
