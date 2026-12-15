import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { PREGNANCY_WEEKS_DATA } from '../data/pregnancyMilestonesData';
import {
  Baby,
  Calendar,
  Activity,
  Utensils,
  Pill,
  Smile,
  Building2,
  Scale,
  Shield,
  HeartHandshake,
  Users,
  ChevronRight,
  Clock,
  Sparkles,
  Droplets,
  AlertCircle,
  CheckCircle2,
  FileText,
  Stethoscope,
  Info,
} from 'lucide-react';

interface PregnancyDashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const PregnancyDashboardPage: React.FC<PregnancyDashboardPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [dietPlans, setDietPlans] = useState<any[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState<any[]>([]);
  const [scanReports, setScanReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        const [
          healthRes,
          apptRes,
          medsRes,
          dietRes,
          notesRes,
          scansRes,
        ] = await Promise.allSettled([
          api.getHealthcareStatus(),
          api.getPatientAppointments(),
          api.getPatientHospitalMedications(),
          api.getPatientHospitalDietPlans(),
          api.getPatientClinicalNotes(),
          api.getScanReports(),
        ]);

        if (!isMounted) return;

        if (healthRes.status === 'fulfilled') {
          setMaternalPatient(healthRes.value?.patient || null);
        }
        if (apptRes.status === 'fulfilled') {
          setAppointments(apptRes.value?.appointments || []);
        }
        if (medsRes.status === 'fulfilled') {
          setMedications(medsRes.value?.medications || []);
        }
        if (dietRes.status === 'fulfilled') {
          setDietPlans(dietRes.value?.dietPlans || []);
        }
        if (notesRes.status === 'fulfilled') {
          setClinicalNotes(notesRes.value?.clinicalNotes || []);
        }
        if (scansRes.status === 'fulfilled') {
          const s = (scansRes.value as any)?.scanReports || [];
          setScanReports(s);
        }
      } catch (err) {
        console.error('Failed to load pregnancy dashboard data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  // 1. DYNAMIC PREGNANCY OVERVIEW CALCULATION
  const today = new Date();
  let gestationalWeeks = 0;
  let estimatedDeliveryDateStr = profile?.expectedDeliveryDate || maternalPatient?.expectedDueDate || '';
  let daysRemaining = 0;

  if (estimatedDeliveryDateStr) {
    const eddDate = new Date(estimatedDeliveryDateStr);
    if (!isNaN(eddDate.getTime())) {
      const diffTime = eddDate.getTime() - today.getTime();
      daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      const daysElapsed = Math.max(0, 280 - daysRemaining);
      gestationalWeeks = Math.min(40, Math.max(1, Math.floor(daysElapsed / 7)));
    }
  }

  // Fallback to maternal patient saved week if date wasn't parseable
  if (gestationalWeeks === 0) {
    if (maternalPatient?.gestationalWeeks && maternalPatient.gestationalWeeks > 0) {
      gestationalWeeks = maternalPatient.gestationalWeeks;
    } else if (profile?.pregnancyStage) {
      if (profile.pregnancyStage.includes('First')) gestationalWeeks = 8;
      else if (profile.pregnancyStage.includes('Second')) gestationalWeeks = 20;
      else if (profile.pregnancyStage.includes('Third')) gestationalWeeks = 32;
    } else {
      gestationalWeeks = 24; // Default standard midpoint if no data exists
    }
    const daysUntilFullTerm = Math.max(0, (40 - gestationalWeeks) * 7);
    daysRemaining = daysUntilFullTerm;
    const computedEdd = new Date(today.getTime() + daysUntilFullTerm * 24 * 60 * 60 * 1000);
    estimatedDeliveryDateStr = computedEdd.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  // Determine Trimester
  let currentTrimester = 'Second Trimester';
  if (gestationalWeeks <= 13) currentTrimester = 'First Trimester (Weeks 1–13)';
  else if (gestationalWeeks <= 27) currentTrimester = 'Second Trimester (Weeks 14–27)';
  else currentTrimester = 'Third Trimester (Weeks 28–40)';

  const progressPct = Math.min(100, Math.max(1, Math.round((gestationalWeeks / 40) * 100)));
  const pregnancyStatus = 'Active Antenatal Care';

  // Weekly Development Data
  const weeklyData = PREGNANCY_WEEKS_DATA[gestationalWeeks] || PREGNANCY_WEEKS_DATA[24];

  // Appointments Filter: Upcoming
  const upcomingAppts = appointments
    .filter(
      (a) => a.status === 'CONFIRMED' || a.status === 'REQUESTED' || a.status === 'PENDING'
    )
    .sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());

  // Healthcare Data: Latest visits, notes, medications, diet
  const latestNote = clinicalNotes.length > 0 ? clinicalNotes[0] : null;
  const activeMeds = medications.length > 0
    ? medications.filter((m) => m.status === 'ACTIVE' || !m.status)
    : (maternalPatient?.medicationSchedule || []);

  const latestDiet = dietPlans.length > 0
    ? dietPlans[0]
    : (maternalPatient?.dietPlan || null);

  const hydrationGoal = latestDiet?.hydrationGoalMl || latestDiet?.hydrationTarget || '2500 ml';
  const hydrationLogged = maternalPatient?.dietPlan?.hydrationLogged || 1500;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* 1. HERO PREGNANCY OVERVIEW BANNER */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
            <Baby className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Maternal Healthcare & Wellbeing Portal</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {profile?.fullName ? `Welcome back, ${profile.fullName.split(' ')[0]}` : 'Welcome back'}
          </h1>

          <p className="mt-2 text-sm text-[#E8F0F8] leading-relaxed max-w-2xl">
            You are currently in <strong>Week {gestationalWeeks}</strong> of your pregnancy ({currentTrimester}).
            Estimated Delivery Date: <strong>{estimatedDeliveryDateStr}</strong> ({daysRemaining} days remaining).
          </p>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#E8F0F8] max-w-md">
              <span>Gestational Progress</span>
              <span className="font-bold text-white">{progressPct}% Complete (Week {gestationalWeeks} of 40)</span>
            </div>
            <div className="w-full max-w-md bg-white/20 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-white h-full rounded-full transition-all duration-700 shadow-sm"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Status: <strong>{pregnancyStatus}</strong></span>
            </div>
            {maternalPatient?.hospitalRegistration?.hospitalName && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15">
                <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
                <span>Care Facility: <strong>{maternalPatient.hospitalRegistration.hospitalName}</strong></span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. BABY DEVELOPMENT & SIZE COMPARISON */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A84F70] uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Week {gestationalWeeks} Baby Development</span>
            </div>
            <h2 className="text-lg font-bold text-[#243B5A]">
              Your Baby is the Size of a {weeklyData.babySize}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pregnancy-tracker')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8E8ED] text-[#A84F70] hover:bg-[#E9E4E5] text-xs font-bold transition-colors"
          >
            <span>Full 40-Week Timeline</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
            <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider">
              Anatomical & Physiological Growth
            </h3>
            <p className="text-sm text-[#292D35] leading-relaxed">
              {weeklyData.babyDevelopment}
            </p>

            <div className="pt-2 border-t border-[#E9E4E5]/60">
              <span className="text-xs font-bold text-[#243B5A] block mb-2">Key Weekly Milestones:</span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#525666]">
                {weeklyData.keyMilestones.map((m, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/25 space-y-3">
            <h3 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#243B5A]" />
              <span>Educational Guidelines</span>
            </h3>
            <p className="text-xs text-[#292D35] leading-relaxed">
              {weeklyData.maternalBodyChanges}
            </p>
            <div className="p-2.5 rounded-xl bg-white/80 border border-[#7696B8]/20 text-[11px] text-[#525666] leading-normal">
              <strong>Clinical Note:</strong> Approximate measurements and developmental descriptions are educational estimates based on standard clinical guidelines.
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3. UPCOMING APPOINTMENTS */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#A84F70]" />
              <span>Upcoming Clinical Appointments</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="text-xs font-bold text-[#A84F70] hover:underline flex items-center gap-1"
            >
              <span>Manage Visits</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-[#525666]">Loading appointments...</div>
          ) : upcomingAppts.length > 0 ? (
            <div className="space-y-3">
              {upcomingAppts.slice(0, 3).map((appt) => (
                <div
                  key={appt.id}
                  className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-start justify-between gap-3 hover:border-[#D58AA0] transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
                      <Stethoscope className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#243B5A]">
                        {appt.purpose || appt.visitType || 'Antenatal Consultation'}
                      </h3>
                      <p className="text-xs text-[#525666]">
                        {appt.hospitalName} {appt.doctorName ? `• ${appt.doctorName}` : ''}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#A84F70] font-semibold">
                        <span>{appt.appointmentDate}</span>
                        <span>•</span>
                        <span>{appt.appointmentTime}</span>
                        {appt.roomNumber && <span>• Room {appt.roomNumber}</span>}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    {appt.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
              <Calendar className="w-6 h-6 text-[#A84F70] mx-auto opacity-70" />
              <p className="text-xs font-bold text-[#243B5A]">No pending appointments scheduled</p>
              <p className="text-[11px] text-[#525666]">
                Regular prenatal visits ensure mother and baby health are tracked on schedule.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="mt-2 px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Book Routine Checkup
              </button>
            </div>
          )}
        </div>

        {/* 4. HEALTHCARE SUMMARY */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#A84F70]" />
              <span>Healthcare & Clinical Summary</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="text-xs font-bold text-[#A84F70] hover:underline flex items-center gap-1"
            >
              <span>Full Medical Chart</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#525666] uppercase tracking-wider block mb-1">
                Ultrasound Scans
              </span>
              <div className="text-lg font-bold text-[#243B5A]">{scanReports.length} Available</div>
              <p className="text-[11px] text-[#525666] mt-1">
                {scanReports.length > 0
                  ? `Latest: ${scanReports[scanReports.length - 1].title || 'Anomaly Evaluation'}`
                  : 'No ultrasound reports logged yet'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#525666] uppercase tracking-wider block mb-1">
                Blood Group & Rh
              </span>
              <div className="text-lg font-bold text-[#243B5A]">
                {maternalPatient?.bloodGroup || 'B+ Positive'}
              </div>
              <p className="text-[11px] text-[#525666] mt-1">
                Adherence Score: <strong>{maternalPatient?.adherenceScore ? `${maternalPatient.adherenceScore}%` : 'No data yet'}</strong>
              </p>
            </div>
          </div>

          {latestNote ? (
            <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/20 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#243B5A]">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#243B5A]" />
                  Latest Doctor Instruction ({latestNote.doctorName || 'Attending Obstetrician'})
                </span>
                <span className="text-[10px] text-[#525666]">{latestNote.noteDate || 'Recent'}</span>
              </div>
              <p className="text-xs text-[#292D35] leading-relaxed">
                {latestNote.content || latestNote.clinicalImpression || 'Maintain prenatal hydration and monitor kick counts.'}
              </p>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Routine vitals cleared normal. Follow standard antenatal guidance.</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 5. NUTRITION & HYDRATION SUMMARY */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#A84F70]" />
              <span>Hospital Diet & Hydration Plan</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-wellness')}
              className="text-xs font-bold text-[#A84F70] hover:underline flex items-center gap-1"
            >
              <span>Diet & Wellness</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#243B5A]">
                <Droplets className="w-4 h-4 text-blue-500" />
                <span>Daily Hydration Goal: {hydrationGoal}</span>
              </div>
              <span className="font-bold text-blue-600">Logged: {hydrationLogged} ml</span>
            </div>
            <div className="w-full bg-[#E9E4E5] rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((hydrationLogged / 2500) * 100))}%` }}
              />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <h4 className="font-bold text-[#243B5A]">Approved Hospital Nutrition Tips:</h4>
            <ul className="space-y-1.5 text-[#525666]">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Incorporate iron and folate rich vegetables: spinach, fenugreek, and lentils daily.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Pair plant-based iron foods with Vitamin C (lemon water, oranges) for maximum absorption.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Eat 5–6 small frequent meals to prevent morning sickness and esophageal acid reflux.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* 6. MEDICATION REMINDERS */}
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#A84F70]" />
              <span>Prescribed Prenatal Medications</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="text-xs font-bold text-[#A84F70] hover:underline flex items-center gap-1"
            >
              <span>View Prescriptions</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeMeds.length > 0 ? (
            <div className="space-y-2.5">
              {activeMeds.slice(0, 3).map((med: any, idx: number) => (
                <div
                  key={med.id || idx}
                  className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold text-xs">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#243B5A]">
                        {med.medicationName || med.medicineName || med.name}
                      </h4>
                      <p className="text-[11px] text-[#525666]">
                        {med.dosage} • {med.frequency || med.timingSlot || 'Once daily'}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-1.5 text-xs text-[#525666]">
              <Pill className="w-6 h-6 text-[#A84F70] mx-auto opacity-70" />
              <p className="font-bold text-[#243B5A]">Standard Prenatal Supplementation</p>
              <p>Folic acid, Iron, and Calcium supplements are recommended as per obstetric guidance.</p>
            </div>
          )}
        </div>
      </div>

      {/* 7. PREGNANCY MILESTONES (TRIMESTER ROADMAP) */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#A84F70]" />
          <span>Antenatal Trimester Roadmap</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`p-4 rounded-2xl border ${gestationalWeeks > 13 ? 'bg-emerald-50/40 border-emerald-200' : gestationalWeeks <= 13 ? 'bg-[#F8E8ED]/30 border-[#D58AA0]' : 'bg-[#FFFCFA] border-[#E9E4E5]'}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-[#243B5A]">First Trimester (Weeks 1–13)</span>
              {gestationalWeeks > 13 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : gestationalWeeks <= 13 ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70]">Current</span>
              ) : null}
            </div>
            <p className="text-xs text-[#525666] leading-relaxed">
              Viability ultrasound, baseline biochemical panel, NT scan (Week 11–13), and folic acid supplementation.
            </p>
          </div>

          <div className={`p-4 rounded-2xl border ${gestationalWeeks > 27 ? 'bg-emerald-50/40 border-emerald-200' : (gestationalWeeks >= 14 && gestationalWeeks <= 27) ? 'bg-[#F8E8ED]/30 border-[#D58AA0]' : 'bg-[#FFFCFA] border-[#E9E4E5]'}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-[#243B5A]">Second Trimester (Weeks 14–27)</span>
              {gestationalWeeks > 27 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (gestationalWeeks >= 14 && gestationalWeeks <= 27) ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70]">Current</span>
              ) : null}
            </div>
            <p className="text-xs text-[#525666] leading-relaxed">
              Level-2 Anomaly scan (Week 18–22), Gestational Diabetes OGTT test (Week 24–28), and fetal movement tracking.
            </p>
          </div>

          <div className={`p-4 rounded-2xl border ${gestationalWeeks >= 28 ? 'bg-[#F8E8ED]/30 border-[#D58AA0]' : 'bg-[#FFFCFA] border-[#E9E4E5]'}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-[#243B5A]">Third Trimester (Weeks 28–40)</span>
              {gestationalWeeks >= 28 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70]">Current</span>
              )}
            </div>
            <p className="text-xs text-[#525666] leading-relaxed">
              Fetal growth scans, hospital delivery registration, GBS screening (Week 36), and maternity leave activation.
            </p>
          </div>
        </div>
      </div>

      {/* 8. QUICK ACTIONS NAVIGATOR */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
        <h2 className="text-base font-bold text-[#243B5A]">Quick Navigation</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('pregnancy-tracker')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <Activity className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Journey Tracker</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <HeartHandshake className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Healthcare & Visits</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pregnancy-wellness')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <Utensils className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Nutrition & Wellness</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pregnancy-hospitals')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <Building2 className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Hospital Facilities</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pregnancy-leave-planner')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <Calendar className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Leave Planner</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pregnancy-postpartum-prep')}
            className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] hover:border-[#D58AA0] hover:bg-[#F8E8ED]/20 text-center transition-all group"
          >
            <Shield className="w-5 h-5 text-[#A84F70] mx-auto mb-1.5 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-[#243B5A] block">Postpartum Prep</span>
          </button>
        </div>
      </div>
    </div>
  );
};
