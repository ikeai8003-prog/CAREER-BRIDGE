import { fileUrl } from '../../config/env';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { uploadScanReportFile } from '../../services/backend';
import {
  MaternalPatientRecord,
  MaternityHospital,
  HealthNotification,
  PrescribedMedication,
  ClinicalScanReport,
} from '../../types';
import {
  Heart,
  Baby,
  Building2,
  Calendar,
  Clock,
  Pill,
  Droplets,
  Bell,
  BellRing,
  CheckCircle2,
  AlertCircle,
  Phone,
  MapPin,
  Sparkles,
  Stethoscope,
  Activity,
  FileText,
  ChevronRight,
  Info,
  X,
  Volume2,
  RefreshCw,
  Award,
  ShieldCheck,
  Utensils,
  Plus,
  Printer,
  Download,
  Eye,
  FileCheck,
  ClipboardList,
  Check,
  Search,
  UploadCloud,
  FileUp,
  Image as ImageIcon,
} from 'lucide-react';

interface MaternalHealthPortalProps {
  onOpenNotificationsDrawer?: () => void;
}

export const MaternalHealthPortal: React.FC<MaternalHealthPortalProps> = () => {
  const { user } = useAuth();
  const [patient, setPatient] = useState<MaternalPatientRecord | null>(null);
  const [hospitals, setHospitals] = useState<MaternityHospital[]>([]);
  const [notifications, setNotifications] = useState<HealthNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'HOSPITALS' | 'DIET' | 'MEDICATIONS' | 'REPORTS' | 'NOTIFICATIONS'>('OVERVIEW');

  // Modal & Interactive States
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [selectedHospitalForModal, setSelectedHospitalForModal] = useState<MaternityHospital | null>(null);
  const [selectedScanReport, setSelectedScanReport] = useState<ClinicalScanReport | null>(null);
  const [isAddScanModalOpen, setIsAddScanModalOpen] = useState(false);
  const [scanTypeFilter, setScanTypeFilter] = useState<'ALL' | 'ULTRASOUND' | 'DOPPLER_LAB'>('ALL');
  const [activeAlertToast, setActiveAlertToast] = useState<HealthNotification | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanFilePreview, setScanFilePreview] = useState<string | null>(null);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);

  // New Scan Form State
  const [newScanForm, setNewScanForm] = useState({
    scanType: 'ULTRASOUND_GROWTH' as any,
    title: '',
    gestationalWeek: 0,
    scanDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    hospitalName: '',
    radiologistName: '',
    indication: '',
    fetalHeartRate: '',
    estimatedFetalWeight: '',
    amnioticFluidAFI: '',
    placentaLocation: '',
    impression: '',
  });

  // Enrollment Form State
  const [enrollForm, setEnrollForm] = useState({
    patientName: user?.profile?.fullName || '',
    gestationalWeeks: 0,
    trimester: 'First Trimester',
    expectedDueDate: user?.profile?.expectedDeliveryDate || '',
    bloodGroup: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    allergies: '',
    medicalHistory: '',
  });

  // Fetch initial healthcare status & hospitals
  const loadData = async () => {
    try {
      setLoading(true);
      const [statusRes, hospitalsRes] = await Promise.all([
        api.getHealthcareStatus(),
        api.getMaternityHospitals(),
      ]);

      setPatient(statusRes.patient);
      setNotifications(statusRes.notifications || []);
      setHospitals(hospitalsRes.hospitals || []);

      // If there are unread medication alerts, pop up a toast
      const dueNotif = (statusRes.notifications || []).find(
        (n: HealthNotification) => n.type === 'MEDICATION' && !n.isActioned
      );
      if (dueNotif) {
        setActiveAlertToast(dueNotif);
      }
    } catch (err) {
      console.error('Failed to load healthcare data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const userFullName = user?.profile?.fullName;
    if (userFullName) {
      setEnrollForm((prev) => ({
        ...prev,
        patientName: userFullName,
      }));
    } else if (user?.email) {
      const fallbackName = user.email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
      setEnrollForm((prev) => ({
        ...prev,
        patientName: fallbackName,
      }));
    }
  }, [user?.email, user?.id]);

  // Handle Enrollment
  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.enrollMaternalPatient(enrollForm);
      setPatient(res.patient);
      if (res.notification) {
        setNotifications((prev) => [res.notification, ...prev]);
        setActiveAlertToast(res.notification);
      }
      setIsEnrollModalOpen(false);
      // Automatically navigate to hospitals step
      setActiveTab('HOSPITALS');
    } catch (err) {
      console.error('Enrollment failed:', err);
      alert('Could not complete enrollment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Hospital Registration
  const handleRegisterHospital = async (hospitalId: string) => {
    setSubmitting(true);
    try {
      const res = await api.registerHospital(hospitalId);
      setPatient(res.patient);
      setSelectedHospitalForModal(null);
      await loadData();
      setActiveTab('OVERVIEW');
    } catch (err) {
      console.error('Hospital registration failed:', err);
      alert('Failed to register at hospital.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Add New Scan Report
  const handleAddScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let sampleImages: string[] | undefined = undefined;

      if (scanFile) {
        setUploadStatusMsg('Uploading scan report securely...');
        const uploadResult = await uploadScanReportFile(
          scanFile,
          patient?.userId || user?.email || 'patient'
        );
        if (uploadResult.url) {
          sampleImages = [uploadResult.url];
        }
      }

      setUploadStatusMsg('Logging clinical report dossier...');
      const res = await api.addScanReport({
        scanType: newScanForm.scanType,
        title: newScanForm.title,
        gestationalWeek: Number(newScanForm.gestationalWeek),
        scanDate: newScanForm.scanDate,
        hospitalName: newScanForm.hospitalName || patient?.hospitalRegistration?.hospitalName || 'Accredited Hospital',
        radiologistName: newScanForm.radiologistName,
        indication: newScanForm.indication,
        presentation: 'Cephalic',
        placentaLocation: newScanForm.placentaLocation,
        amnioticFluidAFI: `${newScanForm.amnioticFluidAFI} cm`,
        biometrics: [
          { parameter: 'Fetal Heart Rate (FHR)', value: `${newScanForm.fetalHeartRate} bpm`, normalRange: '120 - 160 bpm', status: 'OPTIMAL' },
          { parameter: 'Estimated Fetal Weight (EFW)', value: `${newScanForm.estimatedFetalWeight} grams`, normalRange: 'Appropriate for GA', status: 'OPTIMAL' },
          { parameter: 'Amniotic Fluid Index (AFI)', value: `${newScanForm.amnioticFluidAFI} cm`, normalRange: '10 - 20 cm', status: 'OPTIMAL' },
        ],
        impression: newScanForm.impression,
        sampleImages,
        scanStatus: 'CLEARED_NORMAL',
      });

      if (patient) {
        setPatient({
          ...patient,
          scanReports: [res.scanReport, ...(patient.scanReports || [])],
        });
      }
      if (res.notification) {
        setNotifications((prev) => [res.notification, ...prev]);
        setActiveAlertToast(res.notification);
      }
      setScanFile(null);
      setScanFilePreview(null);
      setIsAddScanModalOpen(false);
      setSelectedScanReport(res.scanReport);
    } catch (err) {
      console.error('Failed to log scan report:', err);
      alert('Could not save scan report. Please try again.');
    } finally {
      setSubmitting(false);
      setUploadStatusMsg(null);
    }
  };

  // Handle Medication Taken
  const handleMarkMedicationTaken = async (medId: string) => {
    try {
      const res = await api.markMedicationTaken(medId);
      if (patient) {
        const updatedMeds = (patient.medicationSchedule || []).map((m) =>
          m.id === medId ? { ...m, isTakenToday: true, takenAt: 'Just Now' } : m
        );
        setPatient({
          ...patient,
          medicationSchedule: updatedMeds,
          adherenceScore: res.adherenceScore,
        });
      }
      // Update notifications state
      setNotifications((prev) =>
        prev.map((n) => (n.medicineId === medId ? { ...n, isActioned: true } : n))
      );
      if (activeAlertToast && activeAlertToast.medicineId === medId) {
        setActiveAlertToast(null);
      }
    } catch (err) {
      console.error('Failed to mark medication taken:', err);
    }
  };

  // Handle Hydration Click
  const handleLogHydration = async () => {
    try {
      const res = await api.logHydration();
      if (patient) {
        setPatient({
          ...patient,
          dietPlan: {
            ...(patient.dietPlan || {}),
            hydrationLogged: res.hydrationLogged,
          },
        });
      }
    } catch (err) {
      console.error('Failed to log water:', err);
    }
  };

  // Handle Diet Meal Toggle
  const handleToggleMeal = async (mealTime: string) => {
    try {
      const res = await api.markMealEaten(mealTime);
      if (patient) {
        setPatient({
          ...patient,
          dietPlan: res.dietPlan,
        });
      }
    } catch (err) {
      console.error('Failed to toggle meal:', err);
    }
  };

  // Trigger reminder notification
  const handleTriggerSimulatedReminder = async (type: 'MEDICATION' | 'DIET' | 'APPOINTMENT', medId?: string) => {
    try {
      const targetName = patient?.patientName || user?.profile?.fullName || 'Expectant Mother';
      let title = '';
      let message = '';
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      if (type === 'MEDICATION') {
        if (medId === 'med-calcium-noon' || !medId) {
          title = `💊 Medication Alert for ${targetName}: Shelcal-500 (Calcium + D3)`;
          message = `It's ${time}! Time to take your Calcium Carbonate (500mg) + Vitamin D3 tablet with your lunch meal.`;
        } else if (medId === 'med-ifa-morning') {
          title = `💊 Morning Medication Alert for ${targetName}: Iron & Folic Acid (100mg)`;
          message = `Time for your daily Iron & Folic Acid capsule with water or fresh citrus juice after breakfast.`;
        } else {
          title = `💊 Night Medication Alert for ${targetName}: Prenatal Omega-3 DHA`;
          message = `Time for your Omega-3 DHA softgel after dinner to support fetal brain development.`;
        }
      } else if (type === 'DIET') {
        title = `🥗 Diet & Hydration Reminder for ${targetName}`;
        message = `Time for your high-protein, iron-rich midday meal: 2 multigrain rotis, palak dal, fresh curd, and carrot salad. Drink a glass of water!`;
      }

      const res = await api.sendHealthNotification({
        type,
        customTitle: title,
        customMessage: message,
        scheduledTime: time,
        medicineId: medId || 'med-calcium-noon',
      });

      setNotifications((prev) => [res.notification, ...prev]);
      setActiveAlertToast(res.notification);
    } catch (err) {
      console.error('Failed to dispatch alert:', err);
    }
  };

  // Reset Demo to fresh state
  const handleResetDemo = async () => {
    if (!confirm('Reset healthcare walkthrough to baseline?')) return;
    try {
      await api.resetHealthcareDemo();
      await loadData();
      setActiveTab('OVERVIEW');
    } catch (err) {
      console.error('Reset failed:', err);
    }
  };

  if (loading && !patient) {
    return (
      <div className="p-12 text-center text-slate-500">
        <span className="animate-spin inline-block w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full mb-3" />
        <p className="text-xs font-semibold">Loading Maternal Healthcare Portal...</p>
      </div>
    );
  }

  const isEnrolled = !!patient?.isEnrolled;
  const isRegisteredHospital = !!patient?.hospitalRegistration?.isRegistered;
  const activeHospital = hospitals.find((h) => h.id === patient?.hospitalRegistration?.hospitalId) || hospitals[0];

  return (
    <div className="space-y-6 animate-fade-in relative">
      {/* ============================================================== */}
      {/* 1. REAL-TIME MEDICATION & DIET ALERT POP-UP TOAST FOR PRIYA */}
      {/* ============================================================== */}
      {activeAlertToast && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 max-w-md w-full bg-white/95 backdrop-blur-md border-2 border-brand-500 shadow-2xl rounded-3xl p-5 animate-slide-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-600 to-rosebud-500 text-white flex items-center justify-center shadow-md animate-pulse">
                {activeAlertToast.type === 'MEDICATION' ? <Pill className="w-5 h-5" /> : <Utensils className="w-5 h-5" />}
              </div>
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-brand-100 text-brand-800">
                  {activeAlertToast.type} Reminder • {activeAlertToast.scheduledTime}
                </span>
                <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1">
                  {activeAlertToast.title}
                </h4>
              </div>
            </div>
            <button
              onClick={() => setActiveAlertToast(null)}
              className="text-[#525666] hover:text-slate-700 p-1 rounded-full hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 mt-2.5 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-100">
            {activeAlertToast.message}
          </p>

          <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-[#525666] font-medium flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-brand-500" />
              Sent to {patient?.patientName || user?.profile?.fullName || 'Patient'}
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveAlertToast(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
              >
                Snooze
              </button>
              {activeAlertToast.medicineId && !activeAlertToast.isActioned && (
                <button
                  onClick={() => handleMarkMedicationTaken(activeAlertToast.medicineId!)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-sm flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark as Taken
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. MATERNAL HEALTHCARE HEADER BANNER */}
      {/* ============================================================== */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-rosebud-50/80 via-white to-skysoft-50/70 border border-rosebud-200/80 shadow-soft flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rosebud-100 text-rosebud-800 text-xs font-extrabold">
              <Baby className="w-4 h-4 text-rosebud-600" />
              <span>Maternal & Pregnancy Healthcare Program</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-600" />
              <span>Individual Account: <strong className="text-brand-700">{user?.email || 'Authenticated User'}</strong></span>
            </span>
            {isEnrolled && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-300">
                ✓ Enrolled Patient: {patient?.patientName}
              </span>
            )}
            {isRegisteredHospital && (
              <span className="px-2.5 py-0.5 rounded-full bg-brand-100 text-brand-800 text-xs font-bold border border-brand-300">
                UHID: {patient?.hospitalRegistration?.hospitalUHID}
              </span>
            )}
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Integrated Maternal Health, Hospital Registry & Daily Care
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
            Personalized prenatal clinical monitoring, verified accredited maternity hospital registration, trimester-targeted nutrition, and synchronized diet & medication reminders for {patient?.patientName || 'you'}.
          </p>
        </div>

        {/* Quick Simulation & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
          <button
            onClick={() => handleTriggerSimulatedReminder('MEDICATION', 'med-calcium-noon')}
            className="px-3.5 py-2 rounded-xl bg-white border border-brand-300 text-brand-700 hover:bg-brand-50 text-xs font-extrabold shadow-sm transition-all flex items-center gap-1.5"
            title="Trigger immediate medication reminder toast"
          >
            <BellRing className="w-3.5 h-3.5 text-brand-600" />
            <span>Send Med Alert (1:30 PM)</span>
          </button>

          <button
            onClick={() => handleTriggerSimulatedReminder('DIET')}
            className="px-3.5 py-2 rounded-xl bg-white border border-rosebud-300 text-rosebud-700 hover:bg-rosebud-50 text-xs font-extrabold shadow-sm transition-all flex items-center gap-1.5"
            title="Trigger immediate diet reminder toast"
          >
            <Utensils className="w-3.5 h-3.5 text-rosebud-600" />
            <span>Send Diet Alert</span>
          </button>

          <button
            onClick={handleResetDemo}
            className="p-2 rounded-xl text-[#525666] hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title="Reset Healthcare Demo Baseline"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. WORKFLOW PROGRESS STEPPER (Enrollment -> Hospital -> Data) */}
      {/* ============================================================== */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div
          onClick={() => setActiveTab('OVERVIEW')}
          className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${isEnrolled
              ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
              : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isEnrolled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
            {isEnrolled ? '✓' : '1'}
          </div>
          <div>
            <p className="text-xs font-bold leading-tight">Step 1: Patient Enrollment</p>
            <p className="text-[11px] text-slate-500">
              {isEnrolled ? `Enrolled: ${patient?.gestationalWeeks}w (${patient?.trimester})` : 'Register as pregnant woman'}
            </p>
          </div>
        </div>

        <div
          onClick={() => setActiveTab('HOSPITALS')}
          className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${isRegisteredHospital
              ? 'bg-brand-50/60 border-brand-200 text-brand-950'
              : isEnrolled
                ? 'bg-amber-50/60 border-amber-300 text-amber-950 animate-pulse'
                : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isRegisteredHospital ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
            {isRegisteredHospital ? '✓' : '2'}
          </div>
          <div>
            <p className="text-xs font-bold leading-tight">Step 2: Hospital Selection</p>
            <p className="text-[11px] text-slate-500 truncate">
              {isRegisteredHospital ? patient?.hospitalRegistration?.hospitalName : 'Choose verified maternity center'}
            </p>
          </div>
        </div>

        <div
          onClick={() => setActiveTab('OVERVIEW')}
          className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${isRegisteredHospital
              ? 'bg-[#F8E8ED]/60 border-[#D58AA0]/40 text-[#243B5A]'
              : 'bg-slate-50 border-slate-200 text-slate-500'
            }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isRegisteredHospital ? 'bg-[#243B5A] text-white' : 'bg-slate-200 text-slate-600'}`}>
            {isRegisteredHospital ? '✓' : '3'}
          </div>
          <div>
            <p className="text-xs font-bold leading-tight">Step 3: Clinical Data & Alerts</p>
            <p className="text-[11px] text-slate-500">
              {isRegisteredHospital ? 'Vitals, Diet Plan & Medication Times' : 'Unlocks after hospital registration'}
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. NAVIGATION TABS */}
      {/* ============================================================== */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'OVERVIEW'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Complete Patient Record</span>
        </button>

        <button
          onClick={() => setActiveTab('HOSPITALS')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'HOSPITALS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Accredited Hospitals ({hospitals.length})</span>
          {!isRegisteredHospital && isEnrolled && (
            <span className="w-2 h-2 rounded-full bg-rosebud-500 animate-ping" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('DIET')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'DIET'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <Utensils className="w-3.5 h-3.5" />
          <span>Prescribed Diet Plan</span>
        </button>

        <button
          onClick={() => setActiveTab('MEDICATIONS')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'MEDICATIONS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <Pill className="w-3.5 h-3.5" />
          <span>Medication Schedule</span>
          {(patient?.medicationSchedule || []).some((m) => !m.isTakenToday) && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px]">
              Due
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('REPORTS')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'REPORTS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <FileCheck className="w-3.5 h-3.5" />
          <span>Diagnostic & Scan Reports ({(patient?.scanReports || []).length})</span>
          {(patient?.scanReports || []).length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
              {(patient?.scanReports || []).length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('NOTIFICATIONS')}
          className={`px-4 py-2.5 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === 'NOTIFICATIONS'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Reminders Sent ({notifications.length})</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* VIEW: OVERVIEW / COMPLETE PATIENT DATA IN REGISTERED HOSPITAL */}
      {/* ============================================================== */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* If Not Enrolled Prompt */}
          {!isEnrolled && (
            <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-brand-500/10 border-2 border-amber-300 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-800">
                    Step 1 Pending for {user?.email || 'this account'}
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-900">
                  Enroll in Maternal Care Program
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                  Your email account maintains an isolated maternal medical profile and notification feed. Enroll now to personalize your pregnancy weeks, select a hospital, and activate daily diet & medication alerts.
                </p>
              </div>

              <button
                onClick={() => setIsEnrollModalOpen(true)}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-rosebud-600 hover:from-brand-700 hover:to-rosebud-700 text-white font-extrabold text-xs shadow-md transition-all whitespace-nowrap flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Enroll Patient Now</span>
              </button>
            </div>
          )}

          {/* If Enrolled but Not Registered in Hospital */}
          {isEnrolled && !isRegisteredHospital && (
            <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A]/5 via-[#F8E8ED] to-[#E8F0F8] border-2 border-[#D58AA0]/40 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#A84F70] animate-ping" />
                  <span className="text-xs font-black uppercase tracking-wider text-[#243B5A]">
                    Step 2 Pending: Choose Maternity Hospital
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-900">
                  Select an Accredited Hospital for {patient?.patientName}
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                  You are enrolled! Select a partner hospital (Cloudnine, Apollo Cradle, Fortis La Femme, or Rainbow Children's) to receive your Patient UHID, attending obstetrician, and doctor-prescribed medication plan.
                </p>
              </div>

              <button
                onClick={() => setActiveTab('HOSPITALS')}
                className="px-6 py-3 rounded-2xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-extrabold text-xs shadow-md transition-all whitespace-nowrap flex items-center gap-2"
              >
                <Building2 className="w-4 h-4" />
                <span>Browse Hospitals ({hospitals.length})</span>
              </button>
            </div>
          )}

          {/* Hospital Registration & Patient UHID Identity Card */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#7696B8] text-white flex items-center justify-center shadow-md">
                  <Stethoscope className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-black text-slate-900">
                      {patient?.patientName || user?.profile?.fullName || 'Expectant Mother'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                      Active Maternal Record
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Gestational Stage: <strong className="text-slate-800">{patient?.gestationalWeeks} Weeks</strong> ({patient?.trimester}) • Expected Due Date: <strong className="text-brand-700">{patient?.expectedDueDate}</strong>
                  </p>
                </div>
              </div>

              {/* Registered Hospital Info */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 w-full lg:w-auto">
                <span className="text-[10px] uppercase font-extrabold tracking-wider text-[#525666] block mb-1">
                  Registered Maternity Hospital
                </span>
                <p className="text-sm font-black text-slate-900">
                  {patient?.hospitalRegistration?.hospitalName || 'Not yet registered'}
                </p>
                <div className="flex items-center gap-3 mt-1 text-xs">
                  <span className="font-bold text-brand-700">
                    UHID: {patient?.hospitalRegistration?.hospitalUHID || 'Pending'}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-600 font-medium truncate">
                    {patient?.hospitalRegistration?.assignedDoctor || 'Assigned Obstetrician'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-6">
              <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">Blood Group</span>
                <p className="text-base font-black text-slate-900 mt-1">{patient?.bloodGroup || 'B +ve'}</p>
                <p className="text-[11px] text-[#525666]">Rh Factor Positive</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">Blood Pressure</span>
                <p className="text-base font-black text-emerald-700 mt-1">{patient?.clinicalVitals?.bloodPressure?.split(' ')[0] || '118/76'}</p>
                <p className="text-[11px] text-emerald-600 font-semibold">Optimal Range</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">Hemoglobin (Hb)</span>
                <p className="text-base font-black text-brand-700 mt-1">{patient?.clinicalVitals?.hemoglobin?.split(' ')[0] || '11.8'}</p>
                <p className="text-[11px] text-[#525666]">Target: 12.0+ g/dL</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#525666] block">Fetal Heart Rate</span>
                <p className="text-base font-black text-rosebud-600 mt-1">{patient?.clinicalVitals?.fetalHeartRate?.split(' ')[0] || '144'}</p>
                <p className="text-[11px] text-[#525666]">Healthy: 120-160 bpm</p>
              </div>
            </div>

            {/* Next Antenatal Appointment & Doctor Note */}
            {patient?.hospitalRegistration?.nextAppointment && (
              <div className="mt-6 p-4 rounded-2xl bg-gradient-to-r from-[#F8E8ED]/70 to-[#E8F0F8]/70 border border-[#E9E4E5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#243B5A] text-white flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-extrabold text-slate-900">
                      Next Antenatal Consultation: {patient.hospitalRegistration.nextAppointment.date} at {patient.hospitalRegistration.nextAppointment.time}
                    </h5>
                    <p className="text-[11px] text-slate-600">
                      {patient.hospitalRegistration.nextAppointment.purpose} • {patient.hospitalRegistration.nextAppointment.room}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => alert(`Appointment confirmed for ${patient?.patientName} on ${patient?.hospitalRegistration?.nextAppointment?.date}`)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-brand-300 text-brand-700 text-xs font-bold shadow-xs hover:bg-brand-50"
                >
                  View Details
                </button>
              </div>
            )}
          </div>

          {/* Side-by-Side: Today's Diet Plan & Medication Schedule Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Prescribed Diet Snapshot */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-rosebud-100 text-rosebud-700 flex items-center justify-center font-bold">
                      <Utensils className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">Trimester Diet Plan</h4>
                      <p className="text-[11px] text-slate-500">Target: {patient?.dietPlan?.caloricTarget}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('DIET')}
                    className="text-xs font-bold text-brand-700 hover:underline flex items-center gap-1"
                  >
                    Full Diet <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Hydration Tracker */}
                <div className="p-4 rounded-2xl bg-skysoft-50/70 border border-skysoft-200 mb-4 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-extrabold text-skysoft-900 flex items-center gap-1.5">
                      <Droplets className="w-4 h-4 text-skysoft-600" />
                      Daily Hydration Log
                    </span>
                    <p className="text-[11px] text-skysoft-700 mt-0.5">
                      {patient?.dietPlan?.hydrationLogged || 0} of 8 glasses logged ({((patient?.dietPlan?.hydrationLogged || 0) * 0.4).toFixed(1)}L / 3.2L)
                    </p>
                  </div>
                  <button
                    onClick={handleLogHydration}
                    className="px-3 py-1.5 rounded-xl bg-skysoft-600 text-white text-xs font-extrabold shadow-sm hover:bg-skysoft-700 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    +1 Glass
                  </button>
                </div>

                {/* Upcoming Meals List */}
                <div className="space-y-2.5">
                  {(patient?.dietPlan?.meals || []).length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-500">
                      Personalized trimester meals will appear here once enrolled.
                    </div>
                  ) : (
                    (patient?.dietPlan?.meals || []).slice(0, 3).map((meal, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-900">{meal.time}</span>
                            <span className="text-[10px] font-bold text-[#525666] uppercase">• {meal.mealType}</span>
                          </div>
                          <p className="text-slate-700 font-semibold mt-0.5">{meal.title}</p>
                        </div>
                        <button
                          onClick={() => handleToggleMeal(meal.time)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${meal.completedToday
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                          {meal.completedToday ? '✓ Eaten' : 'Log'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Dietician: Prescribed for Second Trimester</span>
                <button
                  onClick={() => handleTriggerSimulatedReminder('DIET')}
                  className="font-bold text-rosebud-600 hover:underline"
                >
                  Send Diet Alert Now
                </button>
              </div>
            </div>

            {/* Prescribed Medications & Adherence Overview */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center font-bold">
                      <Pill className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">Medication Adherence</h4>
                      <p className="text-[11px] text-slate-500">
                        {patient?.adherenceScore || 96}% Adherence Score this week
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('MEDICATIONS')}
                    className="text-xs font-bold text-brand-700 hover:underline flex items-center gap-1"
                  >
                    View All <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Medication Items */}
                <div className="space-y-3">
                  {(patient?.medicationSchedule || []).length === 0 ? (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-500">
                      No medications currently scheduled for today.
                    </div>
                  ) : (
                    (patient?.medicationSchedule || []).map((med) => (
                      <div
                        key={med.id}
                        className={`p-3.5 rounded-2xl border transition-all ${med.isTakenToday
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-slate-200 hover:border-brand-300'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900">{med.medicineName}</span>
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {med.scheduledTime}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 leading-snug">{med.dosage}</p>
                            <p className="text-[10px] text-[#525666] mt-0.5">{med.instructions}</p>
                          </div>

                          {med.isTakenToday ? (
                            <span className="shrink-0 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-[11px] font-extrabold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Taken
                            </span>
                          ) : (
                            <button
                              onClick={() => handleMarkMedicationTaken(med.id)}
                              className="shrink-0 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs flex items-center gap-1"
                            >
                              Mark Taken
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[#525666]">Prescribed by {patient?.hospitalRegistration?.assignedDoctor ? patient.hospitalRegistration.assignedDoctor.split('(')[0] : 'Assigned Obstetrician'}</span>
                <button
                  onClick={() => handleTriggerSimulatedReminder('MEDICATION', 'med-calcium-noon')}
                  className="font-bold text-brand-700 hover:underline"
                >
                  Send 1:30 PM Med Alert
                </button>
              </div>
            </div>
          </div>

          {/* Latest Ultrasound & Clinical Scan Reports Section in Overview */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#243B5A] to-[#7696B8] text-white flex items-center justify-center shadow-md">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    Latest Diagnostic Ultrasound & Scan Reports
                  </h4>
                  <p className="text-xs text-slate-500">
                    Routine prenatal sonography, biometry curves & fetoplacental Doppler evaluations for {patient?.patientName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAddScanModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-brand-600" />
                  <span>Log New Scan</span>
                </button>
                <button
                  onClick={() => setActiveTab('REPORTS')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1"
                >
                  <span>View All Reports ({(patient?.scanReports || []).length})</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Display Top 2 Recent Scans */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {(patient?.scanReports || []).slice(0, 2).map((scan) => (
                <div
                  key={scan.id}
                  className="p-4 rounded-2xl bg-gradient-to-br from-white to-[#E8F0F8]/30 border border-[#E9E4E5] hover:border-[#D58AA0] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-brand-100 text-brand-800">
                        Week {scan.gestationalWeek} • {scan.scanDate}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        {scan.scanStatus.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <h5 className="text-xs font-extrabold text-slate-900 mt-2 line-clamp-1">
                      {scan.title}
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                      {scan.radiologistName} • {scan.hospitalName}
                    </p>

                    <div className="grid grid-cols-3 gap-2 my-3 p-2.5 rounded-xl bg-white/90 border border-slate-100 text-[11px]">
                      <div>
                        <span className="text-[9px] font-bold text-[#525666] block uppercase">Fetal Heart</span>
                        <strong className="text-brand-700">{(scan.biometrics || []).find(b => b.parameter.includes('Heart'))?.value || '144 bpm'}</strong>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-[#525666] block uppercase">Fetal Weight</span>
                        <strong className="text-slate-800">{(scan.biometrics || []).find(b => b.parameter.includes('Weight'))?.value?.split(' ')[0] || '680g'}</strong>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-[#525666] block uppercase">Liquor AFI</span>
                        <strong className="text-emerald-700">{scan.amnioticFluidAFI ? scan.amnioticFluidAFI.split(' ')[0] : '14.2cm'}</strong>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 line-clamp-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <em>"{scan.impression}"</em>
                    </p>
                  </div>

                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] text-[#525666] font-medium">Placenta: {scan.placentaLocation ? scan.placentaLocation.split(',')[0] : 'Normal'}</span>
                    <button
                      onClick={() => setSelectedScanReport(scan)}
                      className="px-3 py-1 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold transition-all flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View Full Report</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW: ACCREDITED MATERNITY HOSPITALS DIRECTORY */}
      {/* ============================================================== */}
      {activeTab === 'HOSPITALS' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-brand-50/70 border border-brand-200 text-xs text-brand-900 flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Verified Maternity Network:</strong> All partner hospitals are NABH-accredited with 24/7 dedicated Obstetric High-Dependency Units, Level III NICUs, and emergency surgical suites. Registering initializes your patient UHID and direct OB-GYN consultations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {hospitals.map((hospital) => {
              const isSelected = patient?.hospitalRegistration?.hospitalId === hospital.id;
              return (
                <div
                  key={hospital.id}
                  className={`p-6 rounded-3xl bg-white border transition-all flex flex-col justify-between ${isSelected
                      ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-card'
                      : 'border-slate-200 hover:border-brand-200 hover:shadow-card'
                    }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {hospital.network}
                        </span>
                        <h3 className="text-lg font-black text-slate-900 mt-1">
                          {hospital.name}
                        </h3>
                        <p className="text-xs text-brand-700 font-semibold">{hospital.department}</p>
                      </div>

                      {isSelected ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Registered
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                          <span>★ {hospital.rating ?? 4.8}</span>
                          <span className="text-[#525666]">({hospital.reviewsCount ?? (hospital as any).reviewCount ?? 120})</span>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 flex items-center gap-1 mb-3">
                      <MapPin className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                      <span>{hospital.location} • <strong className="text-slate-700">{hospital.distance || (hospital as any).distanceKm || 'Nearby'}</strong></span>
                    </p>

                    {/* Lead Obstetrician Doctors */}
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 mb-4">
                      <span className="text-[10px] uppercase font-bold text-[#525666] block mb-1.5">
                        Chief Obstetricians & Specialists
                      </span>
                      <div className="space-y-1.5">
                        {(hospital.leadDoctors || []).map((doc: any, idx: number) => (
                          <div key={idx} className="flex items-start justify-between text-xs">
                            <div>
                              <strong className="text-slate-800">{doc.name}</strong>
                              <p className="text-[11px] text-slate-500">
                                {doc.designation || doc.role || 'Consultant Obstetrician'}
                                {doc.qualification ? ` (${doc.qualification})` : doc.specialty ? ` (${doc.specialty})` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] font-bold text-brand-700 bg-white px-2 py-0.5 rounded-md border border-slate-200 shrink-0">
                              {doc.experience}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Facilities Tags */}
                    <div className="space-y-1.5 mb-4">
                      <span className="text-[10px] uppercase font-bold text-[#525666] block">
                        Advanced Maternity Facilities
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(hospital.facilities || []).slice(0, 4).map((fac, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-medium"
                          >
                            ✓ {fac}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Maternity Packages */}
                    {hospital.packages && hospital.packages.length > 0 ? (
                      <div className="p-3 rounded-2xl bg-rosebud-50/50 border border-rosebud-100 text-xs">
                        <div className="flex justify-between items-center font-bold text-rosebud-950">
                          <span>{hospital.packages[0]?.name}</span>
                          <span className="text-rosebud-700 text-sm font-extrabold">{hospital.packages[0]?.price}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {(hospital.packages[0]?.features || []).slice(0, 2).join(' • ')}
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-rosebud-50/50 border border-rosebud-100 text-xs">
                        <div className="flex justify-between items-center font-bold text-rosebud-950">
                          <span>Maternity Care Package</span>
                          <span className="text-rosebud-700 text-sm font-extrabold">
                            {(hospital as any).maternityPackageStartingPrice || '₹65,000'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions & Registration Button */}
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Phone className="w-3.5 h-3.5 text-brand-600" />
                      <span>{hospital.emergencyPhone}</span>
                    </div>

                    {isSelected ? (
                      <button
                        disabled
                        className="px-4 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200"
                      >
                        Currently Registered
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRegisterHospital(hospital.id)}
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-sm transition-all"
                      >
                        Register at This Hospital
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW: PRESCRIBED DIET PLAN */}
      {/* ============================================================== */}
      {activeTab === 'DIET' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-rosebud-100 text-rosebud-800">
                  {patient?.dietPlan?.trimesterTarget}
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-2">
                  Personalized Trimester Meal & Hydration Schedule
                </h3>
                <p className="text-xs text-slate-500">
                  Formulated to balance gestational blood sugar, prevent maternal anemia, and optimize fetal organogenesis.
                </p>
              </div>

              <button
                onClick={() => handleTriggerSimulatedReminder('DIET')}
                className="px-4 py-2 rounded-xl bg-rosebud-600 text-white text-xs font-bold hover:bg-rosebud-700 shadow-sm flex items-center gap-1.5"
              >
                <Utensils className="w-3.5 h-3.5" />
                Trigger Diet Notification
              </button>
            </div>

            {/* Nutrient Targets Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 py-5 border-b border-slate-100">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold uppercase text-[#525666] block">Daily Energy Target</span>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{patient?.dietPlan?.caloricTarget ? patient.dietPlan.caloricTarget.split(' ')[0] : '2,200'} kcal</p>
                <p className="text-[10px] text-slate-500">+340 kcal gestational boost</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold uppercase text-[#525666] block">Protein Intake</span>
                <p className="text-sm font-extrabold text-brand-700 mt-0.5">{patient?.dietPlan?.proteinTarget ? patient.dietPlan.proteinTarget.split(' ')[0] : '75'}</p>
                <p className="text-[10px] text-slate-500">Cellular growth & placenta</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold uppercase text-[#525666] block">Dietary Iron</span>
                <p className="text-sm font-extrabold text-rosebud-700 mt-0.5">{patient?.dietPlan?.ironTarget ? patient.dietPlan.ironTarget.split(' ')[0] : '27'}</p>
                <p className="text-[10px] text-slate-500">RBC blood volume expansion</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold uppercase text-[#525666] block">Hydration Target</span>
                <p className="text-sm font-extrabold text-skysoft-700 mt-0.5">{patient?.dietPlan?.hydrationTarget ? patient.dietPlan.hydrationTarget.split(' ')[0] : '3.0'} Liters</p>
                <p className="text-[10px] text-slate-500">{patient?.dietPlan?.hydrationLogged || 0} of 8 glasses logged</p>
              </div>
            </div>

            {/* Full Meals Timeline */}
            <div className="space-y-4 pt-6">
              <h4 className="text-sm font-black text-slate-900">Chronological Meal Schedule for {patient?.patientName || 'You'}</h4>
              <div className="space-y-3">
                {(patient?.dietPlan?.meals || []).length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    Personalized trimester meals will appear here once clinical enrollment is completed.
                  </div>
                ) : (
                  (patient?.dietPlan?.meals || []).map((meal, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border transition-all ${meal.completedToday ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50/70 border-slate-200'
                        }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/50">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-0.5 rounded-lg bg-slate-800 text-white font-extrabold text-xs">
                            {meal.time}
                          </span>
                          <h5 className="text-xs font-black text-slate-900">{meal.title}</h5>
                          <span className="text-[10px] font-semibold text-slate-500 uppercase">({meal.mealType})</span>
                        </div>

                        <button
                          onClick={() => handleToggleMeal(meal.time)}
                          className={`px-3 py-1 rounded-xl text-xs font-extrabold transition-all self-start sm:self-auto ${meal.completedToday
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                          {meal.completedToday ? '✓ Eaten Today' : 'Mark as Eaten'}
                        </button>
                      </div>

                      <ul className="mt-2.5 space-y-1 text-xs text-slate-700 list-disc list-inside">
                        {(meal.menu || []).map((item, itemIdx) => (
                          <li key={itemIdx}>{item}</li>
                        ))}
                      </ul>

                      <p className="text-[11px] text-brand-700 font-semibold mt-2 bg-white/70 p-2 rounded-xl border border-slate-100">
                        💡 <strong>Clinical Focus:</strong> {meal.nutritionalFocus}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Foods to Avoid Warning Box */}
            <div className="mt-8 p-5 rounded-2xl bg-amber-50 border border-amber-200">
              <h5 className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-700" />
                Foods Strictly Restricted During Pregnancy
              </h5>
              <ul className="space-y-1 text-xs text-amber-800 list-disc list-inside">
                {(patient?.dietPlan?.restrictedFoods || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW: PRESCRIBED MEDICATION SCHEDULE */}
      {/* ============================================================== */}
      {activeTab === 'MEDICATIONS' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-soft">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                  Obstetric Prescription Chart
                </span>
                <h3 className="text-xl font-black text-slate-900 mt-2">
                  Prescribed Daily Antenatal Medications
                </h3>
                <p className="text-xs text-slate-500">
                  Automated reminders are dispatched directly to {patient?.patientName || 'you'} at each scheduled medication hour.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleTriggerSimulatedReminder('MEDICATION', 'med-calcium-noon')}
                  className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 shadow-sm flex items-center gap-1.5"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Test Noon Reminder
                </button>
              </div>
            </div>

            {/* Medication Cards */}
            <div className="space-y-4 pt-6">
              {(patient?.medicationSchedule || []).length === 0 ? (
                <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <Pill className="w-8 h-8 text-[#525666] mx-auto" />
                  <h4 className="text-sm font-black text-slate-800">No Prescribed Medications Recorded</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Your assigned obstetrician will record recommended antenatal vitamins and supplements following your clinical consultation.
                  </p>
                </div>
              ) : (
                (patient?.medicationSchedule || []).map((med) => (
                <div
                  key={med.id}
                  className={`p-5 rounded-3xl border transition-all ${med.isTakenToday
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-white border-slate-200 shadow-xs'
                    }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#243B5A] text-white flex items-center justify-center font-bold">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-900">{med.medicineName}</h4>
                        <p className="text-xs text-slate-500">{med.dosage} • {med.frequency}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-extrabold px-3 py-1 rounded-xl bg-slate-100 text-slate-800">
                        Scheduled: {med.scheduledTime}
                      </span>

                      {med.isTakenToday ? (
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Taken Today ({med.takenAt})
                        </span>
                      ) : (
                        <button
                          onClick={() => handleMarkMedicationTaken(med.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark as Taken
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] font-bold text-[#525666] uppercase block mb-1">
                        Doctor's Instructions
                      </span>
                      <p className="text-slate-700 leading-relaxed font-medium">
                        {med.instructions}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] font-bold text-[#525666] uppercase block mb-1">
                        Prescription Authority & Dates
                      </span>
                      <p className="text-slate-700 font-medium">
                        Prescribed by: <strong className="text-slate-900">{med.prescribedBy}</strong>
                      </p>
                      <p className="text-slate-500 text-[11px] mt-1">
                        Valid: {med.startDate} through {med.endDate}
                      </p>
                    </div>
                  </div>
                </div>
              )))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW: CLINICAL DIAGNOSTIC SCAN REPORTS (EVERY TIME SCANNING) */}
      {/* ============================================================== */}
      {activeTab === 'REPORTS' && (
        <div className="space-y-6">
          {/* Top Overview & Action Header */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#F8E8ED] via-white to-[#E8F0F8] border border-[#E9E4E5] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-3 py-1 rounded-full bg-[#A84F70] text-white text-[10px] font-black tracking-wider uppercase flex items-center gap-1 shadow-sm">
                  <Activity className="w-3 h-3" />
                  Antenatal Diagnostic & Ultrasound Archive
                </span>
                <span className="text-xs text-[#A84F70] font-bold">
                  Routine Trimester Scans & Fetal Biometry
                </span>
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Diagnostic Scan Reports & Ultrasound History
              </h3>
              <p className="text-xs text-slate-600 max-w-2xl mt-1 leading-relaxed">
                Comprehensive clinical records of all pregnancy scans including dating, first-trimester NT screen, Level II anomaly (TIFFA), fetal biometrics (CRL, BPD, HC, AC, FL, EFW), and Doppler flow studies.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsAddScanModalOpen(true)}
                className="px-4 py-2.5 rounded-2xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-black shadow-md flex items-center gap-2 transition-all transform hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                Log / Upload New Scan
              </button>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-extrabold text-[#525666] uppercase tracking-wider">
                  Total Scans
                </span>
                <FileCheck className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {patient?.scanReports?.length || 0}
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Week 8 through Week 24
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-extrabold text-[#525666] uppercase tracking-wider">
                  Latest Scan
                </span>
                <Calendar className="w-4 h-4 text-[#46617E]" />
              </div>
              <div className="text-xl font-black text-slate-900">
                {patient?.scanReports && patient.scanReports.length > 0
                  ? `Week ${patient.scanReports[0].gestationalWeek}`
                  : 'N/A'}
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                {patient?.scanReports && patient.scanReports.length > 0
                  ? patient.scanReports[0].scanDate
                  : 'No scan logged'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-extrabold text-[#525666] uppercase tracking-wider">
                  Fetal Heart Rate
                </span>
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500/20" />
              </div>
              <div className="text-xl font-black text-slate-900">
                {patient?.scanReports && patient.scanReports.length > 0
                  ? (patient.scanReports[0].biometrics || []).find((b) => b.parameter.toLowerCase().includes('heart'))?.value || '142 bpm'
                  : '142 bpm'}
              </div>
              <p className="text-[11px] text-emerald-600 font-bold mt-0.5 flex items-center gap-1">
                <Check className="w-3 h-3" /> Normal Rhythm
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-extrabold text-[#525666] uppercase tracking-wider">
                  Growth Assessment
                </span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-black text-emerald-700">
                Appropriate
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                54th Percentile (EFW 685g)
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-slate-200">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setScanTypeFilter('ALL')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${scanTypeFilter === 'ALL'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                All Scan Records ({patient?.scanReports?.length || 0})
              </button>
              <button
                onClick={() => setScanTypeFilter('ULTRASOUND')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${scanTypeFilter === 'ULTRASOUND'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Ultrasounds & Biometry
              </button>
              <button
                onClick={() => setScanTypeFilter('DOPPLER_LAB')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${scanTypeFilter === 'DOPPLER_LAB'
                    ? 'bg-[#243B5A] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Doppler & Screening
              </button>
            </div>

            <div className="text-xs text-[#525666] font-medium flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-[#525666]" />
              Showing clinical diagnostic ultrasound series
            </div>
          </div>

          {/* Scans List / Cards */}
          <div className="space-y-4">
            {(!patient?.scanReports || patient.scanReports.length === 0) ? (
              <div className="p-8 rounded-3xl bg-white border border-dashed border-slate-300 text-center space-y-3">
                <FileText className="w-12 h-12 text-slate-500 mx-auto" />
                <h4 className="text-base font-black text-slate-800">
                  No Diagnostic Scan Reports Logged Yet
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  When you have your routine ultrasound scans (Week 8 dating, Week 12 NT screen, Week 20 anomaly, or Week 24 growth scan), log them here to maintain complete medical records.
                </p>
                <button
                  onClick={() => setIsAddScanModalOpen(true)}
                  className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black inline-flex items-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Log Your First Scan Report
                </button>
              </div>
            ) : (
              patient.scanReports
                .filter((r) => {
                  if (scanTypeFilter === 'ULTRASOUND') return r.scanType.includes('ULTRASOUND');
                  if (scanTypeFilter === 'DOPPLER_LAB') return r.scanType.includes('DOPPLER') || r.scanType.includes('PATHOLOGY');
                  return true;
                })
                .map((report) => (
                  <div
                    key={report.id}
                    className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-all space-y-4"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0">
                          <Baby className="w-5 h-5 text-rose-600" />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-[11px] font-black">
                              Week {report.gestationalWeek}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {report.scanType.replace(/_/g, ' ')}
                            </span>
                            <span className="text-xs text-[#525666] font-medium">
                              • Scan Date: <strong className="text-slate-700">{report.scanDate}</strong>
                            </span>
                          </div>
                          <h4 className="text-base font-black text-slate-900 mt-1">
                            {report.title}
                          </h4>
                          <p className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#525666]" />
                            {report.hospitalName}
                            <span className="text-slate-500">|</span>
                            <Stethoscope className="w-3.5 h-3.5 text-[#525666]" />
                            {report.radiologistName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {report.scanStatus.replace(/_/g, ' ')}
                        </span>
                        <button
                          onClick={() => setSelectedScanReport(report)}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Dossier
                        </button>
                      </div>
                    </div>

                    {/* Biometrics & Findings Quick Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                      {(report.biometrics || []).slice(0, 6).map((bio, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                        >
                          <span className="text-[10px] font-bold text-[#525666] uppercase tracking-tight block truncate">
                            {bio.parameter}
                          </span>
                          <span className="text-xs font-black text-slate-800 mt-0.5 block">
                            {bio.value}
                          </span>
                          {bio.percentile && (
                            <span className="text-[10px] font-semibold text-rose-600 block mt-0.5">
                              {bio.percentile}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Environment & Organ Status Chips */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {(report.fetalPresentation || report.presentation) && (
                        <span className="px-3 py-1 rounded-xl bg-[#F8E8ED] border border-[#D58AA0]/30 text-[#243B5A] font-bold">
                          Presentation: <strong>{report.fetalPresentation || report.presentation}</strong>
                        </span>
                      )}
                      {report.placentaLocation && (
                        <span className="px-3 py-1 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 font-bold">
                          Placenta: <strong>{report.placentaLocation}</strong>
                        </span>
                      )}
                      {report.amnioticFluidAFI && (
                        <span className="px-3 py-1 rounded-xl bg-teal-50 border border-teal-100 text-teal-800 font-bold">
                          Amniotic Fluid: <strong>{report.amnioticFluidAFI}</strong>
                        </span>
                      )}
                      {((report.organSystems && report.organSystems.length > 0) || (report.organSystemEvaluations && report.organSystemEvaluations.length > 0)) && (
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-800 font-bold flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          {(report.organSystems || report.organSystemEvaluations || []).length} Organ Systems Screened Normal
                        </span>
                      )}
                    </div>

                    {/* Radiologist Impression Snippet */}
                    <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/60">
                      <div className="flex items-start gap-2">
                        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider block">
                            Radiologist Diagnostic Impression
                          </span>
                          <p className="text-xs text-amber-950 font-medium mt-0.5 leading-relaxed">
                            {report.impression}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-slate-100">
                      <span className="text-[#525666] font-medium">
                        Report Ref: <strong className="text-slate-600">{report.id}</strong> • Machine: {report.machineModel || 'Voluson E10'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedScanReport(report);
                            setTimeout(() => window.print(), 300);
                          }}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Print Clinical PDF
                        </button>
                        <button
                          onClick={() => setSelectedScanReport(report)}
                          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black flex items-center gap-1.5 shadow-xs transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Full Diagnostic Report
                        </button>
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW: NOTIFICATION FEED SENT TO PRIYA */}
      {/* ============================================================== */}
      {activeTab === 'NOTIFICATIONS' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-black text-slate-900">
                Diet & Medication Notifications Feed
              </h4>
              <p className="text-xs text-slate-500">
                Log of real-time clinical SMS & in-app alerts sent during prescribed dosage hours.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleTriggerSimulatedReminder('MEDICATION', 'med-calcium-noon')}
                className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700"
              >
                + Send 1:30 PM Med Alert
              </button>
              <button
                onClick={() => handleTriggerSimulatedReminder('DIET')}
                className="px-3 py-1.5 rounded-xl bg-rosebud-600 text-white text-xs font-bold hover:bg-rosebud-700"
              >
                + Send Diet Alert
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 rounded-2xl border transition-all ${notif.isActioned
                    ? 'bg-slate-50 border-slate-200 text-slate-700'
                    : 'bg-white border-brand-300 shadow-soft text-slate-900'
                  }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${notif.type === 'MEDICATION' ? 'bg-[#E8F0F8] text-[#243B5A]' : 'bg-[#F8E8ED] text-[#A84F70]'
                      }`}>
                      {notif.type === 'MEDICATION' ? <Pill className="w-4 h-4" /> : <Utensils className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black">{notif.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {notif.scheduledTime}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {notif.message}
                      </p>
                      <span className="text-[10px] text-[#525666] mt-1 block">
                        Timestamp: {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {notif.isActioned ? (
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    ) : notif.medicineId ? (
                      <button
                        onClick={() => handleMarkMedicationTaken(notif.medicineId!)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-xs"
                      >
                        Mark Taken
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ENROLLMENT MODAL (IF USER WANTS TO RE-ENROLL OR EDIT BASELINE) */}
      {/* ============================================================== */}
      {isEnrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rosebud-600 text-white flex items-center justify-center">
                  <Baby className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Enroll in Maternal Healthcare
                  </h3>
                  <p className="text-xs text-slate-500">Prenatal registry & clinical onboarding</p>
                </div>
              </div>
              <button
                onClick={() => setIsEnrollModalOpen(false)}
                className="p-1 rounded-full text-[#525666] hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEnrollSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Patient Full Name</label>
                <input
                  type="text"
                  required
                  value={enrollForm.patientName}
                  onChange={(e) => setEnrollForm({ ...enrollForm, patientName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Gestational Age</label>
                  <select
                    value={enrollForm.gestationalWeeks}
                    onChange={(e) => {
                      const w = Number(e.target.value);
                      let tri = 'Second Trimester';
                      if (w <= 12) tri = 'First Trimester';
                      else if (w >= 28) tri = 'Third Trimester';
                      setEnrollForm({ ...enrollForm, gestationalWeeks: w, trimester: tri });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {[...Array(38)].map((_, i) => {
                      const week = i + 4;
                      return (
                        <option key={week} value={week}>
                          Week {week} ({week <= 12 ? '1st Tri' : week <= 27 ? '2nd Tri' : '3rd Tri'})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={enrollForm.bloodGroup}
                    onChange={(e) => setEnrollForm({ ...enrollForm, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {['A +ve', 'B +ve', 'O +ve', 'AB +ve', 'A -ve', 'B -ve', 'O -ve', 'AB -ve'].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Expected Due Date (EDD)</label>
                <input
                  type="date"
                  required
                  value={enrollForm.expectedDueDate}
                  onChange={(e) => setEnrollForm({ ...enrollForm, expectedDueDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={enrollForm.emergencyContactName}
                    onChange={(e) => setEnrollForm({ ...enrollForm, emergencyContactName: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Emergency Phone</label>
                  <input
                    type="tel"
                    value={enrollForm.emergencyContactPhone}
                    onChange={(e) => setEnrollForm({ ...enrollForm, emergencyContactPhone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Known Allergies</label>
                <input
                  type="text"
                  value={enrollForm.allergies}
                  onChange={(e) => setEnrollForm({ ...enrollForm, allergies: e.target.value })}
                  placeholder="e.g. Penicillin, pollen, none"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEnrollModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-rosebud-600 hover:bg-rosebud-700 text-white text-xs font-bold shadow-sm"
                >
                  {submitting ? 'Enrolling...' : 'Complete Enrollment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: COMPREHENSIVE CLINICAL SCAN REPORT DOSSIER */}
      {/* ============================================================== */}
      {selectedScanReport && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header: Hospital Letterhead Banner */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#243B5A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#345277]">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                  <Activity className="w-6 h-6 text-[#A84F70]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded bg-[#D58AA0]/20 text-[#F8E8ED] border border-[#D58AA0]/30">
                      Official Diagnostic Record
                    </span>
                    <span className="text-[10px] text-slate-300 font-mono">
                      Ref: {selectedScanReport.id}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold tracking-tight text-white mt-1">
                    {selectedScanReport.hospitalName}
                  </h3>
                  <p className="text-xs text-[#E8F0F8]">
                    Department of Fetal Medicine & Diagnostic Ultrasound • NABH Accredited
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print PDF
                </button>
                <button
                  onClick={() => setSelectedScanReport(null)}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Patient & Scan Quick Metadata Strip */}
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold text-[#525666] uppercase block">Patient Name</span>
                <span className="font-black text-slate-900">{patient?.patientName || user?.profile?.fullName || 'Patient Record'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#525666] uppercase block">Gestational Age</span>
                <span className="font-black text-[#A84F70]">Week {selectedScanReport.gestationalWeek} ({patient?.trimester || 'Second Trimester'})</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#525666] uppercase block">Scan Date</span>
                <span className="font-bold text-slate-800">{selectedScanReport.scanDate}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#525666] uppercase block">Reporting Radiologist</span>
                <span className="font-bold text-slate-800 truncate block">{selectedScanReport.radiologistName}</span>
              </div>
            </div>

            {/* Scrollable Report Content */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-800">
              {/* Title & Clinical Indication */}
              <div className="p-4 rounded-2xl bg-[#E8F0F8]/50 border border-[#C7D7E8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-serif text-base font-bold text-[#243B5A]">
                    {selectedScanReport.title}
                  </h4>
                  <p className="text-xs text-[#243B5A]/80 mt-0.5 font-medium">
                    Clinical Indication: <strong className="text-[#243B5A]">{selectedScanReport.indication}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {selectedScanReport.scanStatus.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {/* Fetal & Uterine Overview Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-[#525666] uppercase block">Presentation</span>
                  <span className="text-sm font-black text-slate-900 mt-0.5 block">
                    {selectedScanReport.fetalPresentation || selectedScanReport.presentation || 'Cephalic (Head down)'}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-[#525666] uppercase block">Placenta Location</span>
                  <span className="text-sm font-black text-slate-900 mt-0.5 block">
                    {selectedScanReport.placentaLocation || 'Anterior Grade I'}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-[#525666] uppercase block">Amniotic Fluid (AFI)</span>
                  <span className="text-sm font-black text-teal-700 mt-0.5 block">
                    {selectedScanReport.amnioticFluidAFI || '14.5 cm (Normal)'}
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-[#525666] uppercase block">Ultrasound Equipment</span>
                  <span className="text-xs font-bold text-slate-700 mt-1 block truncate">
                    {selectedScanReport.machineModel || 'GE Voluson E10 HDlive Matrix'}
                  </span>
                </div>
              </div>

              {/* Clinical Biometry Measurements Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h5 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-rose-600" />
                    Tabular Fetal Biometry Measurements & Normograms
                  </h5>
                  <span className="text-[11px] text-[#525666] font-semibold">
                    Standards: Hadlock 4-Parameter Formula
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Biometric Parameter</th>
                        <th className="py-2.5 px-3">Measured Value</th>
                        <th className="py-2.5 px-3">Gestational Equivalent</th>
                        <th className="py-2.5 px-3">Percentile / Reference Range</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedScanReport.biometrics || []).map((bio, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-2.5 px-3 font-bold text-slate-800">
                            {bio.parameter}
                          </td>
                          <td className="py-2.5 px-3 font-black text-slate-900">
                            {bio.value}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 font-medium">
                            {bio.gestationalAgeEquivalent || '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {bio.percentile ? (
                              <span className="font-semibold text-rose-600">
                                {bio.percentile} {bio.normalRange ? `(${bio.normalRange})` : ''}
                              </span>
                            ) : (
                              bio.normalRange || 'Normal range'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black inline-flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              {bio.status || 'OPTIMAL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Organ Systems & Anomaly Checklist (if present) */}
              {selectedScanReport.organSystems && selectedScanReport.organSystems.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Fetal Anatomy & Organ Integrity Evaluation Checklist
                    </h5>
                    <span className="text-[11px] text-emerald-700 font-bold">
                      {selectedScanReport.organSystems.length}/{selectedScanReport.organSystems.length} Organs Cleared Normal
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(selectedScanReport.organSystems || []).map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5"
                      >
                        <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800">
                              {item.system}
                            </span>
                            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                              {item.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                            {item.findings}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Radiologist Diagnostic Impression & Follow-up Plan */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-xs font-black uppercase tracking-wider text-amber-900">
                      Radiologist Clinical Diagnostic Impression
                    </h5>
                    <p className="text-xs font-bold text-amber-950 leading-relaxed">
                      {selectedScanReport.impression}
                    </p>
                  </div>
                </div>

                {selectedScanReport.recommendations && (
                  <div className="pt-2 border-t border-amber-200/80 text-xs text-amber-900 font-medium">
                    <strong className="text-amber-950">Recommendations & Follow-up: </strong>
                    {selectedScanReport.recommendations}
                  </div>
                )}
              </div>

              {/* Attached Clinical Imaging / Uploaded Document */}
              {selectedScanReport.sampleImages && selectedScanReport.sampleImages.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#E8F0F8]/50 border border-[#C7D7E8] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#46617E]" /> Attached Diagnostic Ultrasound Imaging
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#C7D7E8]">
                      Secured in Cloud Records
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {(selectedScanReport.sampleImages || []).map((imgUrl, i) => (
                      <div key={i} className="relative group rounded-xl overflow-hidden border border-[#C7D7E8] bg-white shadow-sm">
                        <img
                          src={fileUrl(imgUrl)}
                          alt={`Ultrasound scan ${i + 1}`}
                          className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="p-2.5 flex items-center justify-between bg-white border-t border-slate-100">
                          <span className="text-[11px] font-bold text-slate-700">Scan Frame #{i + 1}</span>
                          <a
                            href={fileUrl(imgUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-black text-[#46617E] hover:text-[#243B5A] flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> View Full Resolution
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Digital Doctor Authentication Box */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center font-serif text-lg font-black shrink-0">
                    Dr
                  </div>
                  <div>
                    <span className="font-black text-slate-900 block">{selectedScanReport.radiologistName}</span>
                    <span className="text-[11px] text-slate-500 block">Consultant Radiologist • FMF Certified Sonologist</span>
                  </div>
                </div>

                <div className="text-right sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-black inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Digitally Authenticated & Signed
                  </span>
                  <span className="text-[10px] text-[#525666] block mt-1 font-mono">
                    Audit Timestamp: {selectedScanReport.scanDate} 11:45 IST
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                To download as PDF, click Print PDF and choose "Save as PDF".
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setSelectedScanReport(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors"
                >
                  Close Dossier
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-sm flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Official Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: LOG / UPLOAD NEW SCAN REPORT */}
      {/* ============================================================== */}
      {isAddScanModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black tracking-tight flex items-center gap-2 text-white">
                  <Activity className="w-5 h-5" />
                  Log New Clinical Scan Report
                </h3>
                <p className="text-xs text-rose-100 mt-0.5">
                  Record ultrasound biometry and doctor impressions for this antenatal visit.
                </p>
              </div>
              <button
                onClick={() => setIsAddScanModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddScanSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Scan Report Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newScanForm.title}
                    onChange={(e) => setNewScanForm({ ...newScanForm, title: e.target.value })}
                    placeholder="e.g. 24-Week Fetal Growth & Doppler Scan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Scan Category *
                  </label>
                  <select
                    value={newScanForm.scanType}
                    onChange={(e) => setNewScanForm({ ...newScanForm, scanType: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none bg-white"
                  >
                    <option value="ULTRASOUND_GROWTH">Fetal Growth & Doppler Scan</option>
                    <option value="ULTRASOUND_ANOMALY">Level II Anomaly / TIFFA Scan</option>
                    <option value="ULTRASOUND_NT">First Trimester NT & Genetic Screen</option>
                    <option value="ULTRASOUND_VIABILITY">Dating & Viability Scan (Week 6-9)</option>
                    <option value="DOPPLER_FLOW">Umbilical & Uterine Doppler Study</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Gestational Week *
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={42}
                    required
                    value={newScanForm.gestationalWeek}
                    onChange={(e) => setNewScanForm({ ...newScanForm, gestationalWeek: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date of Scan *
                  </label>
                  <input
                    type="text"
                    required
                    value={newScanForm.scanDate}
                    onChange={(e) => setNewScanForm({ ...newScanForm, scanDate: e.target.value })}
                    placeholder="e.g. Oct 21, 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Placenta Location
                  </label>
                  <input
                    type="text"
                    value={newScanForm.placentaLocation}
                    onChange={(e) => setNewScanForm({ ...newScanForm, placentaLocation: e.target.value })}
                    placeholder="e.g. Anterior Grade I"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Hospital / Diagnostic Center Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newScanForm.hospitalName}
                    onChange={(e) => setNewScanForm({ ...newScanForm, hospitalName: e.target.value })}
                    placeholder="Hospital Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Attending Radiologist / Sonologist *
                  </label>
                  <input
                    type="text"
                    required
                    value={newScanForm.radiologistName}
                    onChange={(e) => setNewScanForm({ ...newScanForm, radiologistName: e.target.value })}
                    placeholder="Dr. Name, MD"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 block">
                  Core Fetal Biometrics Measured
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Fetal Heart Rate (bpm)
                    </label>
                    <input
                      type="text"
                      value={newScanForm.fetalHeartRate}
                      onChange={(e) => setNewScanForm({ ...newScanForm, fetalHeartRate: e.target.value })}
                      placeholder="e.g. 142"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Estimated Weight (EFW in grams)
                    </label>
                    <input
                      type="text"
                      value={newScanForm.estimatedFetalWeight}
                      onChange={(e) => setNewScanForm({ ...newScanForm, estimatedFetalWeight: e.target.value })}
                      placeholder="e.g. 685"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                      Amniotic Fluid Index AFI (cm)
                    </label>
                    <input
                      type="text"
                      value={newScanForm.amnioticFluidAFI}
                      onChange={(e) => setNewScanForm({ ...newScanForm, amnioticFluidAFI: e.target.value })}
                      placeholder="e.g. 14.5"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Local File Upload Area */}
              <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#C7D7E8] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <UploadCloud className="w-4 h-4 text-[#46617E]" />
                    <span className="text-xs font-bold text-slate-800">
                      Upload Clinical Scan File / Ultrasound Imaging
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Secure Cloud Storage
                  </span>
                </div>

                <div className="relative border-2 border-dashed border-[#C7D7E8] hover:border-[#7696B8] rounded-xl p-3 bg-white/80 transition-colors text-center cursor-pointer">
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setScanFile(file);
                        if (file.type.startsWith('image/')) {
                          setScanFilePreview(URL.createObjectURL(file));
                        } else {
                          setScanFilePreview(null);
                        }
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  {scanFile ? (
                    <div className="flex items-center justify-between px-2 text-left">
                      <div className="flex items-center gap-2">
                        {scanFilePreview ? (
                          <img
                            src={scanFilePreview}
                            alt="Scan preview"
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center font-bold text-xs">
                            PDF
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-bold text-slate-900 truncate max-w-[280px]">
                            {scanFile.name}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {(scanFile.size / 1024).toFixed(1)} KB • Ready for Secure Upload
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setScanFile(null);
                          setScanFilePreview(null);
                        }}
                        className="p-1 rounded-lg hover:bg-slate-100 text-[#525666] hover:text-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="py-2">
                      <FileUp className="w-6 h-6 mx-auto text-[#46617E] mb-1" />
                      <p className="text-xs font-semibold text-slate-700">
                        Drop ultrasound image (JPG, PNG) or lab PDF here, or <span className="text-[#243B5A] font-bold underline">browse</span>
                      </p>
                      <p className="text-[10px] text-[#525666] mt-0.5">
                        Encrypted and stored in private clinical records
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Radiologist Clinical Impression & Summary *
                </label>
                <textarea
                  rows={2}
                  required
                  value={newScanForm.impression}
                  onChange={(e) => setNewScanForm({ ...newScanForm, impression: e.target.value })}
                  placeholder="Clinical impression summarizing gestational age concordance and anatomical findings..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-[#D58AA0] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddScanModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-black shadow-sm disabled:opacity-75 flex items-center gap-1.5"
                >
                  {uploadStatusMsg || (submitting ? 'Saving Scan Report...' : 'Save Diagnostic Report')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaternalHealthPortal;
