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
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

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

  useEffect(() => {
    loadStatus();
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
      await loadStatus();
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

  const handleMarkMeal = async (mealTime: string) => {
    try {
      await api.markMealEaten(mealTime);
      setActionMsg(`Updated meal check-in for ${mealTime}.`);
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

  const hydrationLogged = patient?.dietPlan?.hydrationLogged || 0;
  const hydrationPct = Math.min(100, Math.round((hydrationLogged / 8) * 100));
  const meals = patient?.dietPlan?.meals || [];
  const meds = patient?.medicationSchedule || [];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Utensils className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Nutrition & Daily Wellness</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              Daily Maternal Nutrition, Hydration & Supplements
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              {patient?.trimester || profile?.pregnancyStage || 'Maternal Health Baseline'} •{' '}
              {patient?.dietPlan?.hydrationTarget || '3.0 Liters daily target'}
            </p>
          </div>
          {!patient?.isEnrolled && !loading && (
            <button
              type="button"
              onClick={handleEnroll}
              className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shrink-0"
            >
              Activate Daily Wellness Plan
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#777985]">
          Loading wellness tracker...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Hydration & Vitals */}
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
                <span>Glasses Logged Today</span>
                <span className="text-[#A84F70]">{hydrationLogged} / 8</span>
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
                + Log 1 Glass of Water
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between text-xs">
              <span className="text-[#243B5A] font-semibold flex items-center gap-1.5">
                <Smile className="w-4 h-4 text-[#D58AA0]" /> Gestational Week
              </span>
              <span className="font-bold text-[#243B5A]">
                {patient?.gestationalWeeks ? `Week ${patient.gestationalWeeks}` : 'Not Specified'}
              </span>
            </div>

            <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between text-xs">
              <span className="text-[#777985]">Emergency Obstetric Line</span>
              <a href="tel:108" className="font-bold text-[#A84F70] hover:underline flex items-center gap-1">
                <PhoneCall className="w-3.5 h-3.5" /> 108 Emergency
              </a>
            </div>
          </div>

          {/* Daily Diet & Meal Plan */}
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#A84F70]" />
              Trimester Meal Plan
            </h2>
            {meals.length > 0 ? (
              <div className="space-y-3">
                {meals.map((meal: any, idx: number) => (
                  <div
                    key={meal.time || idx}
                    className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#243B5A]">{meal.time || 'Meal'}</div>
                      <p className="text-[11px] text-[#777985] mt-0.5">
                        {Array.isArray(meal.items) ? meal.items.join(', ') : meal.description || 'Balanced maternal nutrition'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMarkMeal(meal.time)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 ${
                        meal.completed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#F8E8ED] text-[#A84F70]'
                      }`}
                    >
                      {meal.completed ? 'Logged' : 'Mark Done'}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] space-y-2 text-center">
                <p className="font-bold text-[#243B5A]">No custom trimester diet plan active yet</p>
                <p>Activate your wellness plan above or open the full Maternal Healthcare Portal.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] font-bold"
                >
                  Open Healthcare & Visits
                </button>
              </div>
            )}
          </div>

          {/* Prescribed Regimen */}
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#243B5A]" />
              Prenatal Vitamins & Medications
            </h2>
            {meds.length > 0 ? (
              <div className="space-y-3">
                {meds.map((med: any) => (
                  <div
                    key={med.id}
                    className="p-3.5 rounded-2xl bg-[#E8F0F8]/35 border border-[#7696B8]/30 flex items-start justify-between gap-3"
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
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                        med.takenToday
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-white text-[#243B5A] border border-[#E9E4E5]'
                      }`}
                    >
                      {med.takenToday && <CheckCircle2 className="w-3 h-3" />}
                      <span>{med.takenToday ? 'Taken' : 'Take'}</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#777985] text-center">
                No active prescriptions recorded yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

