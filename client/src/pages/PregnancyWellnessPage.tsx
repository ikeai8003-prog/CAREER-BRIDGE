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
  const [doctorDietPlans, setDoctorDietPlans] = useState<any[]>([]);
  const [medFilter, setMedFilter] = useState<'ALL' | 'ACTIVE' | 'DISCONTINUED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [takenMeds, setTakenMeds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('careerbridge_taken_meds');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const loadAll = async () => {
    try {
      setLoading(true);
      const [statusRes, medsRes, dietRes] = await Promise.allSettled([
        api.getHealthcareStatus(),
        api.getPatientHospitalMedications(),
        api.getPatientHospitalDietPlans(),
      ]);

      if (statusRes.status === 'fulfilled') {
        setPatient(statusRes.value.patient || null);
      }
      if (medsRes.status === 'fulfilled') {
        setDoctorMedications(medsRes.value.medications || []);
      }
      if (dietRes.status === 'fulfilled') {
        setDoctorDietPlans(dietRes.value.dietPlans || []);
      }
    } catch (err) {
      console.error('Failed to load wellness data:', err);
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

  const handleMarkMeal = async (mealTime: string) => {
    try {
      await api.markMealEaten(mealTime);
      setActionMsg(`Updated meal check-in for ${mealTime}.`);
      const res = await api.getHealthcareStatus();
      setPatient(res.patient || null);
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
      setActionMsg(isNowTaken ? `Marked ${med.medicationName || med.name} as taken today.` : `Reset dose status for ${med.medicationName || med.name}.`);
    } catch (err: any) {
      setActionMsg(err?.message || 'Dose recorded locally.');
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

  const activeDietPlan = doctorDietPlans.length > 0 ? doctorDietPlans[0] : null;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Banner */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Utensils className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Nutrition & Daily Wellness</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Doctor-Prescribed Nutrition, Diet & Medications
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              {patient?.trimester || profile?.pregnancyStage || 'Maternal Health Baseline'} •{' '}
              {activeDietPlan?.hydrationGoalMl
                ? `${(activeDietPlan.hydrationGoalMl / 1000).toFixed(1)}L daily hydration goal`
                : patient?.dietPlan?.hydrationTarget || '3.0 Liters daily target'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!patient?.isEnrolled && !loading && (
              <button
                type="button"
                onClick={handleEnroll}
                className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shrink-0"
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
          <button type="button" onClick={() => setActionMsg(null)} className="text-emerald-600 font-bold hover:underline">Dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#777985]">
          Loading medical prescriptions and nutrition plans...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top row: Hydration & Adherence overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Hydration Card */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-[#7696B8]" />
                  Hydration & Vitals
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {patient?.isEnrolled ? 'Active' : 'Baseline'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#243B5A]">
                  <span>Water Intake Today</span>
                  <span className="text-[#A84F70]">{hydrationLogged} / 8 Glasses</span>
                </div>
                <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-[#E9E4E5]">
                  <div
                    className="h-full bg-[#A84F70] transition-all"
                    style={{ width: `${hydrationPct}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleLogHydration(1)}
                  className="w-full mt-2 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
                >
                  + Log 1 Glass of Water (250ml)
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between text-xs">
                <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
                  <Smile className="w-4 h-4 text-[#D58AA0]" /> Gestational Stage
                </span>
                <span className="font-bold text-[#243B5A]">
                  {patient?.gestationalWeeks ? `Week ${patient.gestationalWeeks}` : profile?.pregnancyStage || 'Active Pregnancy'}
                </span>
              </div>

              <div className="pt-2 border-t border-[#E9E4E5] flex items-center justify-between text-xs">
                <span className="text-[#777985]">Emergency Medical Line</span>
                <a href="tel:108" className="font-bold text-[#A84F70] hover:underline flex items-center gap-1">
                  <PhoneCall className="w-3.5 h-3.5" /> 108 Emergency
                </a>
              </div>
            </div>

            {/* Prescriptions Summary Card */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <Pill className="w-4 h-4 text-[#A84F70]" />
                  Prescriptions Status
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                  {doctorMedications.filter((m) => m.status === 'ACTIVE').length} Active
                </span>
              </div>
              <p className="text-xs text-[#777985]">
                Directly prescribed by your certified maternity care team. Patients cannot alter dosages; you can log your daily dose intake below.
              </p>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                  <div className="text-xl font-extrabold text-[#243B5A]">
                    {doctorMedications.filter((m) => m.status === 'ACTIVE').length}
                  </div>
                  <div className="text-[11px] font-bold text-[#777985]">Active Meds</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                  <div className="text-xl font-extrabold text-[#777985]">
                    {doctorMedications.filter((m) => m.status === 'DISCONTINUED').length}
                  </div>
                  <div className="text-[11px] font-bold text-[#777985]">Discontinued</div>
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Always take prenatal vitamins as instructed by your doctor. Discontinued medications should not be resumed without consultation.</span>
              </div>
            </div>

            {/* Diet Plan Summary Card */}
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-[#0F766E]" />
                  Active Clinical Diet
                </h2>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  {activeDietPlan ? 'Doctor Tailored' : 'Standard'}
                </span>
              </div>
              {activeDietPlan ? (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1">
                    <div className="font-bold text-[#243B5A]">{activeDietPlan.planTitle || 'Trimester Nutrition Plan'}</div>
                    <div className="text-[#777985] text-[11px]">
                      Prescribed by: <strong className="text-[#243B5A]">{activeDietPlan.prescribingDoctor || 'Hospital Maternity Team'}</strong>
                    </div>
                    <div className="text-[#777985] text-[11px]">
                      Caloric Target: <strong className="text-[#243B5A]">{activeDietPlan.dailyCaloriesTarget || 2200} kcal/day</strong>
                    </div>
                    {activeDietPlan.lastUpdatedDate && (
                      <div className="text-[#777985] text-[10px]">
                        Last updated: {activeDietPlan.lastUpdatedDate}
                      </div>
                    )}
                  </div>
                  {activeDietPlan.recommendations && (
                    <p className="text-[11px] text-[#243B5A] bg-[#F8E8ED]/30 p-2.5 rounded-xl border border-[#D58AA0]/30">
                      <strong>Doctor Note:</strong> {activeDietPlan.recommendations}
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#777985]">
                  No customized diet plan uploaded by your hospital yet. Contact your doctor or care coordinator to upload your personalized nutrition routine.
                </div>
              )}
            </div>
          </div>

          {/* Section: Doctor-Prescribed Medications */}
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#243B5A] flex items-center gap-2">
                  <Pill className="w-5 h-5 text-[#A84F70]" />
                  Doctor-Prescribed Medications & Supplements
                </h2>
                <p className="text-xs text-[#777985] mt-0.5">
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
                        : 'bg-[#FFFCFA] text-[#777985] border-[#E9E4E5] hover:text-[#243B5A]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {filteredMeds.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#777985] space-y-1">
                <Pill className="w-8 h-8 text-[#A84F70] mx-auto mb-2 opacity-50" />
                <p className="font-bold text-[#243B5A]">No medications found in this category</p>
                <p>When your doctor prescribes prenatal supplements or medications, they will automatically sync here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMeds.map((med) => {
                  const isTaken = Boolean(takenMeds[med.id || med.medicationName]);
                  const isDiscontinued = med.status === 'DISCONTINUED';

                  return (
                    <div
                      key={med.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isDiscontinued
                          ? 'bg-rose-50/40 border-rose-200/60 opacity-80'
                          : 'bg-white border-[#E9E4E5] hover:border-[#7696B8] shadow-2xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-sm text-[#243B5A]">{med.medicationName}</h3>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                isDiscontinued
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {isDiscontinued ? 'Discontinued' : 'Active'}
                            </span>
                          </div>
                          <p className="text-xs text-[#777985] mt-0.5">
                            Dosage: <strong className="text-[#243B5A]">{med.dosage}</strong> • Frequency:{' '}
                            <strong className="text-[#243B5A]">{med.frequency} ({med.timingSlot || 'Daily'})</strong>
                          </p>
                        </div>
                        {!isDiscontinued && (
                          <button
                            type="button"
                            onClick={() => handleToggleMedTaken(med)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 ${
                              isTaken
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-[#243B5A] text-white hover:bg-[#1B2E46]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isTaken ? 'Taken Today' : 'Mark Taken'}</span>
                          </button>
                        )}
                      </div>

                      {/* Details Grid */}
                      <div className="pt-2 border-t border-[#E9E4E5] grid grid-cols-2 gap-2 text-[11px] text-[#777985]">
                        <div>
                          <span className="font-semibold text-[#243B5A]">Start Date:</span> {med.startDate || 'Immediate'}
                        </div>
                        <div>
                          <span className="font-semibold text-[#243B5A]">End Date:</span> {med.endDate || 'Ongoing / Full Term'}
                        </div>
                        <div className="col-span-2">
                          <span className="font-semibold text-[#243B5A]">Prescribing Doctor:</span>{' '}
                          {med.prescribedByDoctorName || med.doctorName || 'Assigned Hospital Specialist'}
                        </div>
                        {med.prescriptionDate && (
                          <div className="col-span-2">
                            <span className="font-semibold text-[#243B5A]">Prescription Date:</span> {med.prescriptionDate}
                          </div>
                        )}
                      </div>

                      {med.instructions && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] text-[11px] text-[#243B5A]">
                          <strong>Doctor Instructions:</strong> {med.instructions}
                        </div>
                      )}

                      {med.prescriptionUrl && (
                        <div className="mt-2.5 flex items-center justify-between text-xs pt-2 border-t border-[#E9E4E5]">
                          <span className="text-[#777985] inline-flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-[#243B5A]" /> Prescription Document
                          </span>
                          <a
                            href={med.prescriptionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#A84F70] hover:underline"
                          >
                            View Prescription PDF
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section: Doctor-Prescribed Meal-Wise Diet Plan */}
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#243B5A] flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-[#0F766E]" />
                  Meal-Wise Dietary Plan
                </h2>
                <p className="text-xs text-[#777985] mt-0.5">
                  Detailed meal-wise recommendations tailored for your pregnancy stage by your attending doctor.
                </p>
              </div>
              {activeDietPlan && (
                <div className="text-xs text-[#777985] sm:text-right">
                  <div>Doctor: <strong className="text-[#243B5A]">{activeDietPlan.prescribingDoctor || 'Hospital Maternity Team'}</strong></div>
                  <div>Updated: <strong className="text-[#243B5A]">{activeDietPlan.lastUpdatedDate || 'Current Trimester'}</strong></div>
                </div>
              )}
            </div>

            {activeDietPlan ? (
              <div className="space-y-4">
                {/* 5 Meal Slots */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  {/* 1. Breakfast */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#A84F70]">Breakfast</div>
                      <div className="text-xs font-semibold text-[#243B5A] mt-1">08:00 AM – 09:00 AM</div>
                      <p className="text-xs text-[#777985] mt-2 leading-relaxed">
                        {activeDietPlan.breakfast || 'Ragi porridge, boiled egg / paneer, soaked almonds, milk'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal('Breakfast')}
                      className="mt-2 w-full py-1.5 rounded-xl text-[11px] font-bold bg-[#F8E8ED] text-[#A84F70] hover:bg-[#F8E8ED]/80 transition-colors"
                    >
                      Check-in
                    </button>
                  </div>

                  {/* 2. Morning Snacks */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Morning Snacks</div>
                      <div className="text-xs font-semibold text-[#243B5A] mt-1">11:00 AM – 11:30 AM</div>
                      <p className="text-xs text-[#777985] mt-2 leading-relaxed">
                        {activeDietPlan.morningSnacks || 'Fresh fruit bowl (apple/pomegranate), coconut water'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal('Morning Snacks')}
                      className="mt-2 w-full py-1.5 rounded-xl text-[11px] font-bold bg-teal-50 text-teal-800 hover:bg-teal-100 transition-colors"
                    >
                      Check-in
                    </button>
                  </div>

                  {/* 3. Lunch */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#243B5A]">Lunch</div>
                      <div className="text-xs font-semibold text-[#243B5A] mt-1">01:00 PM – 02:00 PM</div>
                      <p className="text-xs text-[#777985] mt-2 leading-relaxed">
                        {activeDietPlan.lunch || 'Brown rice / 2 whole wheat rotis, palak dal, seasonal salad, fresh curd'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal('Lunch')}
                      className="mt-2 w-full py-1.5 rounded-xl text-[11px] font-bold bg-[#E8F0F8] text-[#243B5A] hover:bg-[#E8F0F8]/80 transition-colors"
                    >
                      Check-in
                    </button>
                  </div>

                  {/* 4. Evening Snacks */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#D58AA0]">Evening Snacks</div>
                      <div className="text-xs font-semibold text-[#243B5A] mt-1">05:00 PM – 05:30 PM</div>
                      <p className="text-xs text-[#777985] mt-2 leading-relaxed">
                        {activeDietPlan.eveningSnacks || 'Roasted makhana, vegetable soup or herbal chamomile tea'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal('Evening Snacks')}
                      className="mt-2 w-full py-1.5 rounded-xl text-[11px] font-bold bg-[#F8E8ED] text-[#A84F70] hover:bg-[#F8E8ED]/80 transition-colors"
                    >
                      Check-in
                    </button>
                  </div>

                  {/* 5. Dinner */}
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col justify-between space-y-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#1B2E46]">Dinner</div>
                      <div className="text-xs font-semibold text-[#243B5A] mt-1">08:00 PM – 08:30 PM</div>
                      <p className="text-xs text-[#777985] mt-2 leading-relaxed">
                        {activeDietPlan.dinner || 'Vegetable khichdi with ghee, steamed greens, warm turmeric milk before sleep'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal('Dinner')}
                      className="mt-2 w-full py-1.5 rounded-xl text-[11px] font-bold bg-[#E8F0F8] text-[#243B5A] hover:bg-[#E8F0F8]/80 transition-colors"
                    >
                      Check-in
                    </button>
                  </div>
                </div>

                {/* Dietary Instructions & Doctor Recommendations */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                    <h3 className="font-bold text-xs text-[#243B5A] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#A84F70]" /> Dietary Instructions
                    </h3>
                    <p className="text-xs text-[#777985] leading-relaxed">
                      {activeDietPlan.dietaryInstructions ||
                        'Eat small frequent meals every 2-3 hours. Avoid deep fried, excessively spicy, or raw unpasteurized dairy foods. Maintain gentle walks after lunch and dinner.'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#D58AA0]/30 space-y-2">
                    <h3 className="font-bold text-xs text-[#243B5A] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#0F766E]" /> Doctor Recommendations & Cautions
                    </h3>
                    <p className="text-xs text-[#777985] leading-relaxed">
                      {activeDietPlan.recommendations ||
                        'Stay well hydrated with minimum 3.0 Liters daily. In case of nausea, have dry crackers or lemon water in the morning. Report any persistent heartburn to your obstetrician.'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#777985] space-y-1">
                <Utensils className="w-8 h-8 text-[#0F766E] mx-auto mb-2 opacity-50" />
                <p className="font-bold text-[#243B5A]">Standard Trimester Plan in Effect</p>
                <p>Your hospital specialist has not yet customized your 5-meal schedule. Contact your clinic to upload a personalized regimen.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
