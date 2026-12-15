import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { HealthcareFacility, DoctorSummary, HospitalPatientMessage, HospitalMessageAcknowledgement } from '../types';
import { generateDiagnosticReportPdf } from '../utils/pdfReportGenerator';
import {
  HeartHandshake,
  Calendar,
  Clock,
  MapPin,
  Pill,
  FileText,
  Activity,
  Plus,
  RefreshCw,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PhoneCall,
  Stethoscope,
  X,
  XCircle,
  CalendarDays,
  Info,
  Check,
  Printer,
  ChevronRight,
  Copy,
  MessageSquare,
  Send,
  CheckCheck,
  Download,
  Eye,
  Search,
  Sunrise,
  Sun,
  Moon,
  ShieldCheck,
  CornerUpLeft,
  AlertTriangle,
  History,
  ArrowRightLeft,
} from 'lucide-react';

interface PregnancyHealthcareVisitsPageProps {
  onNavigate: (tab: string) => void;
  viewMode?: 'healthcare' | 'appointments' | 'all';
  defaultSubTab?: 'appointments' | 'prescriptions' | 'scans' | 'clinical-notes' | 'history' | 'messages' | 'records';
}

type AppointmentStatusFilter = 'ALL' | 'UPCOMING' | 'PENDING' | 'COMPLETED' | 'CANCELLED';

const isSameCalendarDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const formatMessageDateSeparator = (dateStr: string) => {
  const d = new Date(dateStr);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);

  if (isSameCalendarDay(d, now)) return 'Today';
  if (isSameCalendarDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const renderWhatsAppTicks = (m: HospitalPatientMessage, isMyMessage: boolean) => {
  if (!isMyMessage) return null;

  // Patient sent the message: recipient is HOSPITAL care desk. Double blue ticks only when hospital read receipt is confirmed.
  const isRead = m.senderType === 'PATIENT' ? Boolean(m.isReadByHospital) : Boolean(m.isReadByPatient);
  const isDelivered = isRead || m.status === 'DELIVERED' || m.deliveredAt != null;

  if (isRead) {
    return (
      <span
        title={m.readAt ? `Read ${new Date(m.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Read (Double Blue Ticks)'}
        className="inline-flex items-center text-sky-400 ml-1 shrink-0"
      >
        <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
    );
  }

  if (isDelivered) {
    return (
      <span
        title={m.deliveredAt ? `Delivered ${new Date(m.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Delivered (Double Grey Ticks)'}
        className="inline-flex items-center text-slate-300 ml-1 shrink-0"
      >
        <CheckCheck className="w-3.5 h-3.5 stroke-[2]" />
      </span>
    );
  }

  return (
    <span title="Sent to server (Single Grey Tick)" className="inline-flex items-center text-slate-300 ml-1 shrink-0">
      <Check className="w-3.5 h-3.5 stroke-[2]" />
    </span>
  );
};

export const PregnancyHealthcareVisitsPage: React.FC<PregnancyHealthcareVisitsPageProps> = ({
  onNavigate,
  viewMode = 'all',
  defaultSubTab,
}) => {
  const { user } = useAuth();
  const profile = user?.profile;

  const [activeSubTab, setActiveSubTab] = useState<
    'appointments' | 'prescriptions' | 'scans' | 'clinical-notes' | 'history' | 'messages' | 'records'
  >(defaultSubTab || (viewMode === 'healthcare' ? 'prescriptions' : 'appointments'));

  useEffect(() => {
    if (viewMode === 'appointments') {
      setActiveSubTab('appointments');
    } else if (defaultSubTab) {
      setActiveSubTab(defaultSubTab);
    } else if (viewMode === 'healthcare' && activeSubTab === 'appointments') {
      setActiveSubTab('prescriptions');
    }
  }, [viewMode, defaultSubTab]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState<any[]>([]);
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Status Filter for Appointments
  const [statusFilter, setStatusFilter] = useState<AppointmentStatusFilter>('ALL');

  // 5. Prescriptions Filter & Modal State
  const [prescriptionFilter, setPrescriptionFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');

  // 6. Detailed View Modals for Scans and Notes
  const [selectedScanForDetails, setSelectedScanForDetails] = useState<any | null>(null);
  const [selectedClinicalNoteForDetails, setSelectedClinicalNoteForDetails] = useState<any | null>(null);

  // 7. Unified Medical History Filters State
  const [historyTypeFilter, setHistoryTypeFilter] = useState<
    'ALL' | 'APPOINTMENTS' | 'PRESCRIPTIONS' | 'SCANS' | 'CLINICAL_NOTES'
  >('ALL');
  const [historyHospitalFilter, setHistoryHospitalFilter] = useState<string>('ALL');
  const [historySearchQuery, setHistorySearchQuery] = useState<string>('');

  // Facilities cache for booking
  const [facilities, setFacilities] = useState<HealthcareFacility[]>([]);

  // Strict One Patient - One Assigned Hospital State
  const [maternalPatient, setMaternalPatient] = useState<any | null>(null);
  const [showRegisterHospitalModal, setShowRegisterHospitalModal] = useState(false);
  const [registerHospitalId, setRegisterHospitalId] = useState('');
  const [registerNotes, setRegisterNotes] = useState('');
  const [registerSubmitting, setRegisterSubmitting] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferTargetHospitalId, setTransferTargetHospitalId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [transferConfirm, setTransferConfirm] = useState(false);
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [showTransferHistoryModal, setShowTransferHistoryModal] = useState(false);
  const [transferHistory, setTransferHistory] = useState<any[]>([]);
  const [loadingTransferHistory, setLoadingTransferHistory] = useState(false);

  // 1. In-Page Booking Modal State
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookingFacilityId, setBookingFacilityId] = useState<string>('');
  const [bookingFacility, setBookingFacility] = useState<HealthcareFacility | null>(null);
  const [facilityDoctors, setFacilityDoctors] = useState<DoctorSummary[]>([]);
  const [facilitySlots, setFacilitySlots] = useState<any[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingDoctorStaffId, setBookingDoctorStaffId] = useState('');
  const [bookingDate, setBookingDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [bookingTime, setBookingTime] = useState('');
  const [bookingVisitType, setBookingVisitType] = useState('ANTENATAL_CHECKUP');
  const [bookingPurpose, setBookingPurpose] = useState('Routine Trimester Antenatal Visit');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingConfirmation, setBookingConfirmation] = useState<any | null>(null);

  // Doctor Details & Print Slip Modals
  const [selectedDoctorForDetails, setSelectedDoctorForDetails] = useState<DoctorSummary | null>(null);
  const [printSlipAppt, setPrintSlipAppt] = useState<any | null>(null);
  const [copiedApptId, setCopiedApptId] = useState(false);

  // 2. Cancellation Confirmation Modal State
  const [cancelTargetAppt, setCancelTargetAppt] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancellingSubmitting, setCancellingSubmitting] = useState(false);

  // 3. Rescheduling Modal State
  const [rescheduleTargetAppt, setRescheduleTargetAppt] = useState<any | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<any[]>([]);
  const [loadingRescheduleSlots, setLoadingRescheduleSlots] = useState(false);
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // 4. Hospital Messages & Care Team State
  const [selectedHospitalForMessages, setSelectedHospitalForMessages] = useState<HealthcareFacility | null>(null);
  const [hospitalMessages, setHospitalMessages] = useState<HospitalPatientMessage[]>([]);
  const [patientAcknowledgements, setPatientAcknowledgements] = useState<HospitalMessageAcknowledgement[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [acknowledgingMsgId, setAcknowledgingMsgId] = useState<string | null>(null);
  const [messageInputText, setMessageInputText] = useState('');
  const [replyingToMessage, setReplyingToMessage] = useState<HospitalPatientMessage | null>(null);
  const [messageFilter, setMessageFilter] = useState<'ALL' | 'RECEIVED' | 'SENT' | 'UNREAD' | 'PENDING_ACK'>('ALL');
  const [selectedMessageForDetails, setSelectedMessageForDetails] = useState<HospitalPatientMessage | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [messageSuccess, setMessageSuccess] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadMessagesForHospital = async (hospitalId: string) => {
    if (!hospitalId) return;
    if (maternalPatient && maternalPatient.hospitalRegistrationStatus !== 'APPROVED') {
      setHospitalMessages([]);
      return;
    }
    try {
      setLoadingMessages(true);
      setMessageError(null);
      const res = await api.getPatientHospitalMessages(hospitalId);
      setHospitalMessages(res.messages || []);
      setPatientAcknowledgements(res.acknowledgements || []);
    } catch (err: any) {
      setMessageError(err?.message || 'Unable to load conversation with care team.');
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (selectedHospitalForMessages?.id) {
      loadMessagesForHospital(selectedHospitalForMessages.id);
    }
  }, [selectedHospitalForMessages?.id]);

  // Real-time polling for messages without clearing unread badges automatically
  useEffect(() => {
    if (!selectedHospitalForMessages?.id) return;

    const pollInterval = activeSubTab === 'messages' ? 2500 : 8000;

    const pollTimer = setInterval(async () => {
      try {
        const refreshed = await api.getPatientHospitalMessages(selectedHospitalForMessages.id);
        const msgs = refreshed.messages || [];
        setHospitalMessages(msgs);
        if (refreshed.acknowledgements) {
          setPatientAcknowledgements(refreshed.acknowledgements);
        }
      } catch (err) {
        // silent fail on background poll
      }
    }, pollInterval);

    return () => clearInterval(pollTimer);
  }, [activeSubTab, selectedHospitalForMessages?.id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (maternalPatient?.hospitalRegistrationStatus !== 'APPROVED') {
      setMessageError(`Clinical messaging is restricted until your registration is approved by ${maternalPatient?.assignedHospitalName || 'your hospital'}.`);
      return;
    }
    const trimmed = messageInputText.trim();
    if (!trimmed || !selectedHospitalForMessages?.id) return;

    try {
      setSendingMessage(true);
      setMessageError(null);
      setMessageSuccess(null);
      await api.sendPatientHospitalMessage(
        selectedHospitalForMessages.id,
        trimmed,
        replyingToMessage?.id || undefined
      );
      setMessageInputText('');
      setReplyingToMessage(null);
      setMessageSuccess('Message delivered to hospital care team.');
      const refreshed = await api.getPatientHospitalMessages(selectedHospitalForMessages.id);
      setHospitalMessages(refreshed.messages || []);
      setPatientAcknowledgements(refreshed.acknowledgements || []);
      setTimeout(() => setMessageSuccess(null), 3500);
    } catch (err: any) {
      setMessageError(err?.message || 'Unable to send message to hospital.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleAcknowledgeMessage = async (msg: HospitalPatientMessage) => {
    try {
      setAcknowledgingMsgId(msg.id);
      setMessageError(null);
      setMessageSuccess(null);
      await api.acknowledgeHospitalMessage(msg.id, 'Acknowledged by expectant mother');
      setMessageSuccess('Notification acknowledged with hospital care team.');
      if (selectedHospitalForMessages?.id) {
        const refreshed = await api.getPatientHospitalMessages(selectedHospitalForMessages.id);
        setHospitalMessages(refreshed.messages || []);
        setPatientAcknowledgements(refreshed.acknowledgements || []);
      }
      setTimeout(() => setMessageSuccess(null), 3500);
    } catch (err: any) {
      setMessageError(err?.message || 'Unable to acknowledge message.');
    } finally {
      setAcknowledgingMsgId(null);
    }
  };

  const handleMarkMessageRead = async (msg: HospitalPatientMessage) => {
    if (msg.isReadByPatient) return;
    try {
      await api.markPatientHospitalMessageRead(msg.id);
      if (selectedHospitalForMessages?.id) {
        const refreshed = await api.getPatientHospitalMessages(selectedHospitalForMessages.id);
        setHospitalMessages(refreshed.messages || []);
        setPatientAcknowledgements(refreshed.acknowledgements || []);
      }
    } catch (err: any) {
      console.error('Failed to mark message read:', err);
    }
  };

  const handleMarkAllMessagesRead = async () => {
    if (!selectedHospitalForMessages?.id) return;
    try {
      await api.markAllPatientHospitalMessagesRead(selectedHospitalForMessages.id);
      const refreshed = await api.getPatientHospitalMessages(selectedHospitalForMessages.id);
      setHospitalMessages(refreshed.messages || []);
      setPatientAcknowledgements(refreshed.acknowledgements || []);
      setMessageSuccess('All unread hospital messages marked as read.');
      setTimeout(() => setMessageSuccess(null), 3500);
    } catch (err: any) {
      setMessageError(err?.message || 'Failed to mark messages as read.');
    }
  };

  const loadAllData = async () => {
    try {
      setActionError(null);
      const [apptRes, medRes, noteRes, scanRes, facRes, statusRes] = await Promise.allSettled([
        api.getPatientAppointments(),
        api.getPatientHospitalMedications(),
        api.getPatientClinicalNotes(),
        api.getScanReports(),
        api.getHealthcareFacilities(),
        api.getHealthcareStatus(),
      ]);

      if (apptRes.status === 'fulfilled') setAppointments(apptRes.value?.appointments || []);
      if (medRes.status === 'fulfilled') setMedications(medRes.value?.medications || []);
      if (noteRes.status === 'fulfilled') setClinicalNotes(noteRes.value?.clinicalNotes || []);
      if (scanRes.status === 'fulfilled') setScans((scanRes.value as any)?.scanReports || []);

      let currentPatient: any = null;
      if (statusRes.status === 'fulfilled') {
        currentPatient = statusRes.value?.patient || null;
        setMaternalPatient(currentPatient);
      }

      if (facRes.status === 'fulfilled') {
        const facs = facRes.value?.facilities || [];
        setFacilities(facs);
        if (facs.length > 0) {
          // If patient is assigned to a hospital, lock selection to that hospital
          const assignedFac = currentPatient?.assignedHospitalId
            ? facs.find((f: any) => f.id === currentPatient.assignedHospitalId)
            : null;

          const appts = apptRes.status === 'fulfilled' ? apptRes.value?.appointments || [] : [];
          const apptHosp = facs.find((f: any) => appts.some((a: any) => a.hospitalId === f.id));
          const pref = facs.find(
            (f: any) =>
              f.id === user?.profile?.preferredHospitalId ||
              f.name.toLowerCase().includes(user?.profile?.preferredHospitalName?.toLowerCase() || '___')
          );
          const defaultHosp = assignedFac || apptHosp || pref || facs[0];

          setBookingFacilityId(defaultHosp.id);
          setBookingFacility(defaultHosp);
          setSelectedHospitalForMessages(defaultHosp);
        }
      }
    } catch (err: any) {
      setActionError(err?.message || 'Unable to load clinical records.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleExecuteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerHospitalId) {
      setRegisterError('Please select a maternity hospital to register with.');
      return;
    }
    try {
      setRegisterSubmitting(true);
      setRegisterError(null);
      await api.registerHospital(registerHospitalId, undefined, registerNotes);
      setShowRegisterHospitalModal(false);
      setRegisterHospitalId('');
      setRegisterNotes('');
      setActionSuccess('Hospital registration request submitted! Hospital staff will verify and approve your registration.');
      await loadAllData();
    } catch (err: any) {
      setRegisterError(err?.message || 'Failed to submit hospital registration.');
    } finally {
      setRegisterSubmitting(false);
    }
  };

  const handleExecuteTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTargetHospitalId || !transferConfirm) {
      setTransferError('Please select a target hospital and confirm the transfer request.');
      return;
    }
    const reasonText = (transferReason || '').trim();
    if (reasonText.length < 5) {
      setTransferError('Transfer reason is required (please enter at least 5 characters explaining why you are switching hospitals).');
      return;
    }
    try {
      setTransferSubmitting(true);
      setTransferError(null);
      await api.createHospitalTransferRequest({
        toHospitalId: transferTargetHospitalId,
        transferReason: reasonText,
        medicalRecordConsent: true,
      });
      const destHospital = facilities.find((f) => f.id === transferTargetHospitalId)?.name || 'destination hospital';
      setShowTransferModal(false);
      setTransferTargetHospitalId('');
      setTransferReason('');
      setTransferConfirm(false);
      setActionSuccess(
        `Transfer request submitted to ${destHospital} for approval! Your existing care at ${
          maternalPatient?.assignedHospitalName || 'your current hospital'
        } remains active until approved.`
      );
      await loadAllData();
      window.dispatchEvent(new CustomEvent('careerbridge:sync', { detail: { scope: 'healthcare' } }));
    } catch (err: any) {
      setTransferError(err?.message || 'Failed to submit hospital transfer request.');
    } finally {
      setTransferSubmitting(false);
    }
  };

  const handleOpenTransferHistory = async () => {
    try {
      setLoadingTransferHistory(true);
      setShowTransferHistoryModal(true);
      const res = await api.getHospitalTransferHistory();
      setTransferHistory(res.history || []);
    } catch (err: any) {
      console.error('Failed to load transfer history:', err);
    } finally {
      setLoadingTransferHistory(false);
    }
  };

  useEffect(() => {
    loadAllData();
    const onSync = () => {
      loadAllData();
    };
    window.addEventListener('careerbridge:sync', onSync);
    const interval = window.setInterval(() => {
      loadAllData();
    }, 15000);
    return () => {
      window.removeEventListener('careerbridge:sync', onSync);
      window.clearInterval(interval);
    };
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadAllData();
    if (selectedHospitalForMessages?.id) {
      loadMessagesForHospital(selectedHospitalForMessages.id);
    }
  };

  // Helper: Timing Slot Badge Info (🌅 Morning, ☀️ Afternoon, 🌙 Night)
  const getTimingSlotInfo = (timingSlot?: string, frequency?: string) => {
    const slot = (timingSlot || '').toUpperCase();
    const freq = (frequency || '').toUpperCase();

    const morning =
      slot.includes('MORN') ||
      slot.includes('TWICE') ||
      slot.includes('THRICE') ||
      slot.includes('BREAKFAST') ||
      freq.includes('TWICE') ||
      freq.includes('THRICE') ||
      freq.includes('BD') ||
      freq.includes('TDS');

    const afternoon =
      slot.includes('AFTER') ||
      slot.includes('NOON') ||
      slot.includes('THRICE') ||
      slot.includes('LUNCH') ||
      freq.includes('THRICE') ||
      freq.includes('TDS') ||
      freq.includes('TID');

    const night =
      slot.includes('NIGHT') ||
      slot.includes('EVEN') ||
      slot.includes('TWICE') ||
      slot.includes('THRICE') ||
      slot.includes('DINNER') ||
      slot.includes('BED') ||
      freq.includes('TWICE') ||
      freq.includes('THRICE') ||
      freq.includes('BD') ||
      freq.includes('HS') ||
      freq.includes('TDS');

    const isOnlyMorning = slot === 'MORNING' && !freq.includes('TWICE') && !freq.includes('THRICE');
    const isOnlyAfternoon =
      (slot === 'AFTERNOON' || slot === 'NOON') && !freq.includes('TWICE') && !freq.includes('THRICE');
    const isOnlyNight =
      (slot === 'NIGHT' || slot === 'EVENING' || slot === 'BEDTIME') &&
      !freq.includes('TWICE') &&
      !freq.includes('THRICE');

    return {
      morning: isOnlyMorning ? true : isOnlyAfternoon || isOnlyNight ? false : morning,
      afternoon: isOnlyAfternoon ? true : isOnlyMorning || isOnlyNight ? false : afternoon,
      night: isOnlyNight ? true : isOnlyMorning || isOnlyAfternoon ? false : night,
      slotLabel: timingSlot ? timingSlot.replace(/_/g, ' ') : 'Scheduled Regimen',
    };
  };

  // Helper: Prescription Duration Formatter
  const getPrescriptionDuration = (startDate?: string, endDate?: string) => {
    if (!startDate && !endDate) return null;
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
      return {
        label: `${diffDays} days (${startDate} to ${endDate})`,
        diffDays,
      };
    }
    if (startDate) {
      return {
        label: `Started ${startDate}`,
        diffDays: null,
      };
    }
    return {
      label: `Until ${endDate}`,
      diffDays: null,
    };
  };

  // Helper: Download Clinical Scan Report Summary as Genuine PDF
  const downloadScanSummary = (scan: any) => {
    if (!scan) return;
    try {
      generateDiagnosticReportPdf(scan, user);
      setActionSuccess('Diagnostic report downloaded successfully as PDF.');
    } catch (err: any) {
      console.error('Failed to generate PDF report:', err);
      setActionError('Unable to generate PDF report. Please try printing or refreshing.');
    }
  };

  // Helper: Trigger Print for Scan Report
  const handlePrintScanReport = (scan: any) => {
    setSelectedScanForDetails(scan);
    setTimeout(() => {
      window.print();
    }, 300);
  };

  // Filtered Medications (ALL / ACTIVE / COMPLETED)
  const filteredMedications = React.useMemo(() => {
    if (prescriptionFilter === 'ALL') return medications;
    if (prescriptionFilter === 'ACTIVE') {
      return medications.filter((m) => m.status === 'ACTIVE');
    }
    return medications.filter((m) => m.status === 'COMPLETED' || m.status === 'DISCONTINUED');
  }, [medications, prescriptionFilter]);

  // Unified Chronological Medical History List
  const unifiedHistoryItems = React.useMemo(() => {
    const list: Array<{
      id: string;
      type: 'APPOINTMENT' | 'PRESCRIPTION' | 'SCAN' | 'CLINICAL_NOTE';
      eventDate: string;
      title: string;
      hospitalName: string;
      doctorName: string;
      badgeText: string;
      badgeColor: string;
      summary: string;
      rawItem: any;
    }> = [];

    // Appointments
    appointments.forEach((appt) => {
      const fallbackDate = new Date().toLocaleDateString('en-CA');
      list.push({
        id: `appt-${appt.id}`,
        type: 'APPOINTMENT',
        eventDate: appt.appointmentDate || appt.createdAt?.slice(0, 10) || fallbackDate,
        title: appt.purpose || appt.visitType || 'Antenatal Consultation',
        hospitalName: appt.hospitalName || 'Maternity Hospital',
        doctorName: appt.doctorName || 'Consultant Obstetrician',
        badgeText: `Appointment â€¢ ${appt.status}`,
        badgeColor:
          appt.status === 'CONFIRMED'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : appt.status === 'COMPLETED'
            ? 'bg-blue-50 text-blue-700 border-blue-200'
            : appt.status === 'CANCELLED'
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-amber-50 text-amber-700 border-amber-200',
        summary: `${appt.appointmentTime ? appt.appointmentTime + ' â€¢ ' : ''}${appt.notes || 'Routine checkup scheduled with attending doctor.'}`,
        rawItem: appt,
      });
    });

    // Prescriptions
    medications.forEach((med) => {
      list.push({
        id: `med-${med.id}`,
        type: 'PRESCRIPTION',
        eventDate: med.startDate || med.createdAt?.slice(0, 10) || new Date().toLocaleDateString('en-CA'),
        title: `Prescription: ${med.medicationName || med.medicineName}`,
        hospitalName: med.hospitalName || 'Maternity Hospital',
        doctorName: med.prescribedByName || 'Prescribing Physician',
        badgeText: `Prescription â€¢ ${med.status || 'ACTIVE'}`,
        badgeColor:
          med.status === 'ACTIVE'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-slate-100 text-slate-700 border-slate-200',
        summary: `Dosage: ${med.dosage} (${med.frequency}). Timing: ${med.timingSlot ? med.timingSlot.replace(/_/g, ' ') : 'Scheduled'}.${med.instructions ? ' Note: ' + med.instructions : ''}`,
        rawItem: med,
      });
    });

    // Scans
    scans.forEach((scan) => {
      list.push({
        id: `scan-${scan.id}`,
        type: 'SCAN',
        eventDate: scan.scanDate || scan.createdAt?.slice(0, 10) || new Date().toLocaleDateString('en-CA'),
        title: scan.title || 'Diagnostic Ultrasound Scan',
        hospitalName: scan.hospitalName || 'Imaging Center',
        doctorName: scan.radiologistName || 'Attending Radiologist',
        badgeText: `Scan â€¢ Week ${scan.gestationalWeek || ''}`,
        badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
        summary: scan.impression || scan.findingsSummary || 'Ultrasound scan evaluated.',
        rawItem: scan,
      });
    });

    // Clinical Notes
    clinicalNotes.forEach((note) => {
      list.push({
        id: `note-${note.id}`,
        type: 'CLINICAL_NOTE',
        eventDate: note.recordedDate || note.createdAt?.slice(0, 10) || new Date().toLocaleDateString('en-CA'),
        title: note.title || 'Clinical Antenatal Note',
        hospitalName: note.hospitalName || 'Maternity Hospital',
        doctorName: note.authorName || 'Attending Obstetrician',
        badgeText: `Note â€¢ ${note.recordType?.replace(/_/g, ' ') || 'Consultation'}`,
        badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
        summary: note.summary || note.observations || 'Clinical consultation recorded.',
        rawItem: note,
      });
    });

    // Sort descending by eventDate
    return list.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  }, [appointments, medications, scans, clinicalNotes]);

  // Unique hospitals for history filter
  const historyHospitals = React.useMemo(() => {
    const set = new Set<string>();
    unifiedHistoryItems.forEach((item) => {
      if (item.hospitalName) set.add(item.hospitalName);
    });
    return Array.from(set);
  }, [unifiedHistoryItems]);

  // Filtered Medical History
  const filteredHistoryItems = React.useMemo(() => {
    return unifiedHistoryItems.filter((item) => {
      // Type filter
      if (historyTypeFilter === 'APPOINTMENTS' && item.type !== 'APPOINTMENT') return false;
      if (historyTypeFilter === 'PRESCRIPTIONS' && item.type !== 'PRESCRIPTION') return false;
      if (historyTypeFilter === 'SCANS' && item.type !== 'SCAN') return false;
      if (historyTypeFilter === 'CLINICAL_NOTES' && item.type !== 'CLINICAL_NOTE') return false;

      // Hospital filter
      if (historyHospitalFilter !== 'ALL' && item.hospitalName !== historyHospitalFilter) return false;

      // Search query
      if (historySearchQuery.trim()) {
        const q = historySearchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesDoc = item.doctorName.toLowerCase().includes(q);
        const matchesHosp = item.hospitalName.toLowerCase().includes(q);
        const matchesSummary = item.summary.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDoc && !matchesHosp && !matchesSummary) return false;
      }

      return true;
    });
  }, [unifiedHistoryItems, historyTypeFilter, historyHospitalFilter, historySearchQuery]);

  // Two-Way Hospital Messaging filters & counts
  const filteredHospitalMessages = React.useMemo(() => {
    return hospitalMessages.filter((m) => {
      if (messageFilter === 'RECEIVED') return m.senderType === 'HOSPITAL';
      if (messageFilter === 'SENT') return m.senderType === 'PATIENT';
      if (messageFilter === 'UNREAD') return m.senderType === 'HOSPITAL' && !m.isReadByPatient;
      if (messageFilter === 'PENDING_ACK') return m.senderType === 'HOSPITAL' && !m.isAcknowledged;
      return true;
    });
  }, [hospitalMessages, messageFilter]);

  const unreadHospitalCount = React.useMemo(() => {
    return hospitalMessages.filter((m) => m.senderType === 'HOSPITAL' && !m.isReadByPatient).length;
  }, [hospitalMessages]);

  const pendingAckHospitalCount = React.useMemo(() => {
    return hospitalMessages.filter((m) => m.senderType === 'HOSPITAL' && !m.isAcknowledged).length;
  }, [hospitalMessages]);

  // Doctors & Slots Loader for Booking
  const loadDoctorsAndSlotsForBooking = async (facilityId: string, date: string, doctorStaffId?: string) => {
    if (!facilityId) return;
    try {
      setLoadingSlots(true);
      setBookingError(null);
      const [docRes, slotRes] = await Promise.all([
        api.getFacilityDoctors(facilityId),
        api.getFacilitySlots(facilityId, date, doctorStaffId || undefined),
      ]);
      setFacilityDoctors(docRes.doctors || []);
      const slots = slotRes.slots || [];
      setFacilitySlots(slots);
      const firstAvailable = slots.find((s: any) => s.available);
      setBookingTime(firstAvailable ? firstAvailable.time : '');
    } catch (err: any) {
      setBookingError(err?.message || 'Unable to load available slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  // Open In-Page Booking Modal
  const openBookConsultationModal = () => {
    if (!maternalPatient?.assignedHospitalId || maternalPatient?.hospitalRegistrationStatus === 'UNREGISTERED') {
      setActionError('Hospital registration required. Please select and register with an accredited hospital first.');
      setShowRegisterHospitalModal(true);
      return;
    }
    if (maternalPatient?.hospitalRegistrationStatus === 'PENDING_APPROVAL') {
      setActionError(`Appointment booking is restricted until your registration is approved by ${maternalPatient?.assignedHospitalName || 'your hospital'}.`);
      return;
    }
    if (maternalPatient?.hospitalRegistrationStatus === 'REJECTED') {
      setActionError(`Your previous registration was rejected. Please select and register with an accredited hospital.`);
      setShowRegisterHospitalModal(true);
      return;
    }
    const today = new Date().toLocaleDateString('en-CA');
    const targetFac = bookingFacility || facilities[0] || null;
    setShowBookModal(true);
    setBookingConfirmation(null);
    setBookingError(null);
    setBookingDate(today);
    setBookingDoctorStaffId('');
    setBookingVisitType('ANTENATAL_CHECKUP');
    setBookingPurpose('Routine Trimester Antenatal Visit');
    setBookingNotes('');
    if (targetFac) {
      setBookingFacilityId(targetFac.id);
      setBookingFacility(targetFac);
      loadDoctorsAndSlotsForBooking(targetFac.id, today);
    }
  };

  // Submit Booking
  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingFacilityId || !bookingDate) {
      setBookingError('Please choose a facility and appointment date.');
      return;
    }
    if (!bookingTime) {
      setBookingError('Please choose an available time slot.');
      return;
    }

    try {
      setBookingSubmitting(true);
      setBookingError(null);
      const selectedDoc = facilityDoctors.find((d) => d.id === bookingDoctorStaffId);
      const res = await api.bookPatientAppointment({
        hospitalId: bookingFacilityId,
        doctorStaffId: bookingDoctorStaffId || undefined,
        doctorName: selectedDoc?.fullName || undefined,
        appointmentDate: bookingDate,
        appointmentTime: bookingTime,
        visitType: bookingVisitType,
        purpose: bookingPurpose,
        notes: bookingNotes || undefined,
      });

      const apptData = res.appointment || {};
      const apptId = res.appointmentId || apptData.id || 'CONFIRMED';
      const confData = {
        id: apptId,
        hospitalId: bookingFacilityId,
        hospitalName: apptData.hospitalName || bookingFacility?.name || 'Selected Maternity Facility',
        hospitalAddress: apptData.hospitalAddress || bookingFacility?.location || bookingFacility?.city || 'Hospital Campus OPD Wing',
        hospitalCity: apptData.hospitalCity || bookingFacility?.city || 'Bengaluru',
        doctorStaffId: bookingDoctorStaffId || apptData.doctorStaffId,
        doctorName: apptData.doctorName || selectedDoc?.fullName || 'Consultant Obstetrician',
        doctorSpecialization: selectedDoc?.specialization || 'Obstetrics & Gynecology',
        appointmentDate: bookingDate,
        appointmentTime: bookingTime,
        date: bookingDate,
        time: bookingTime,
        visitType: bookingVisitType,
        purpose: bookingPurpose,
        status: apptData.status || 'CONFIRMED',
        roomNumber: apptData.roomNumber || null,
        patientName: apptData.patientName || user?.profile?.fullName || user?.email || 'Maternal Patient',
        patientPhone: apptData.patientPhone || user?.profile?.phone || 'On file',
        gestationalWeeks: apptData.gestationalWeeks || (user?.profile as any)?.gestationalWeeks || null,
        trimester: apptData.trimester || (user?.profile as any)?.trimester || null,
      };
      setBookingConfirmation(confData);
      setActionSuccess(`Consultation #${apptId} requested successfully.`);
      await loadAllData();
    } catch (err: any) {
      setBookingError(err?.message || 'Unable to book consultation.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  // Open Printable Slip Modal
  const openPrintSlipModal = (appt: any) => {
    const matchingFac = facilities.find((f) => f.id === appt.hospitalId || f.name === appt.hospitalName);
    const slipData = {
      id: appt.id || 'CONFIRMED',
      hospitalName: appt.hospitalName || matchingFac?.name || 'Maternity Care Hospital',
      hospitalAddress: appt.hospitalAddress || matchingFac?.location || matchingFac?.city || 'Hospital Campus OPD Wing',
      hospitalCity: appt.hospitalCity || matchingFac?.city || 'Bengaluru',
      hospitalPhone: matchingFac?.phone || '+91-80-4567-8900',
      hospitalEmergencyPhone: matchingFac?.emergencyPhone || '108 / +91-80-4567-8999',
      doctorName: appt.doctorName || 'Consultant Obstetrician',
      doctorSpecialization:
        appt.doctorSpecialization ||
        (appt.doctorName?.includes('Obstetric') || appt.doctorName?.includes('Dr.')
          ? 'Obstetrics & Gynecology'
          : 'Consultant Obstetrician'),
      appointmentDate: appt.appointmentDate || appt.date || new Date().toLocaleDateString('en-CA'),
      appointmentTime: appt.appointmentTime || appt.time || '10:00 AM',
      visitType: appt.visitType || appt.purpose || 'Antenatal Checkup',
      purpose: appt.purpose || 'Routine Maternal Clinical Consultation',
      status: appt.status || 'CONFIRMED',
      roomNumber: appt.roomNumber || null,
      patientName: appt.patientName || user?.profile?.fullName || user?.email || 'Maternal Patient',
      patientPhone: appt.patientPhone || user?.profile?.phone || 'On file',
      gestationalWeeks: appt.gestationalWeeks || (user?.profile as any)?.gestationalWeeks || null,
      trimester: appt.trimester || (user?.profile as any)?.trimester || null,
      notes: appt.notes || null,
    };
    setPrintSlipAppt(slipData);
  };

  // Open Cancel Modal
  const openCancelModal = (appt: any) => {
    setCancelTargetAppt(appt);
    setCancelReason('');
    setActionError(null);
  };

  // Execute Cancellation
  const handleConfirmCancel = async () => {
    if (!cancelTargetAppt) return;
    try {
      setCancellingSubmitting(true);
      await api.cancelPatientAppointment(
        cancelTargetAppt.id,
        cancelReason.trim() || 'Cancelled by patient via Healthcare Visits hub'
      );
      setActionSuccess(`Appointment #${cancelTargetAppt.id.slice(0, 8)} cancelled successfully.`);
      setCancelTargetAppt(null);
      await loadAllData();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to cancel appointment.');
    } finally {
      setCancellingSubmitting(false);
    }
  };

  // Open Reschedule Modal
  const openRescheduleModal = async (appt: any) => {
    const today = new Date().toLocaleDateString('en-CA');
    setRescheduleTargetAppt(appt);
    setRescheduleDate(appt.appointmentDate || today);
    setRescheduleTime('');
    setRescheduleNotes('');
    setRescheduleError(null);

    try {
      setLoadingRescheduleSlots(true);
      const slotRes = await api.getFacilitySlots(
        appt.hospitalId,
        appt.appointmentDate || today,
        appt.doctorStaffId || undefined
      );
      const slots = slotRes.slots || [];
      setRescheduleSlots(slots);
      const openSlot = slots.find((s: any) => s.available);
      setRescheduleTime(openSlot ? openSlot.time : '');
    } catch (err: any) {
      setRescheduleError(err?.message || 'Unable to load available slots.');
    } finally {
      setLoadingRescheduleSlots(false);
    }
  };

  // Load slots for new reschedule date
  const handleRescheduleDateChange = async (newDate: string) => {
    setRescheduleDate(newDate);
    if (!rescheduleTargetAppt) return;
    try {
      setLoadingRescheduleSlots(true);
      const slotRes = await api.getFacilitySlots(
        rescheduleTargetAppt.hospitalId,
        newDate,
        rescheduleTargetAppt.doctorStaffId || undefined
      );
      const slots = slotRes.slots || [];
      setRescheduleSlots(slots);
      const openSlot = slots.find((s: any) => s.available);
      setRescheduleTime(openSlot ? openSlot.time : '');
    } catch (err: any) {
      setRescheduleError(err?.message || 'Unable to load slots.');
    } finally {
      setLoadingRescheduleSlots(false);
    }
  };

  // Submit Reschedule
  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTargetAppt || !rescheduleDate || !rescheduleTime) {
      setRescheduleError('Please select both a new date and an available time slot.');
      return;
    }

    try {
      setRescheduleSubmitting(true);
      setRescheduleError(null);
      await api.requestReschedulePatientAppointment(rescheduleTargetAppt.id, {
        appointmentDate: rescheduleDate,
        appointmentTime: rescheduleTime,
        notes: rescheduleNotes.trim() || undefined,
      });
      setActionSuccess(`Reschedule request submitted for ${rescheduleDate} at ${rescheduleTime}. Your original appointment remains ${rescheduleTargetAppt.status} until the hospital approves.`);
      setRescheduleTargetAppt(null);
      await loadAllData();
      window.dispatchEvent(new CustomEvent('careerbridge:sync', { detail: { scope: 'healthcare' } }));
    } catch (err: any) {
      setRescheduleError(err?.message || 'Failed to reschedule appointment.');
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  // Status Filter Calculations
  const todayStr = new Date().toLocaleDateString('en-CA');
  const filteredAppointments = appointments.filter((appt) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'UPCOMING') {
      const isPendingOrConfirmed =
        appt.status === 'CONFIRMED' ||
        appt.status === 'REQUESTED' ||
        appt.status === 'PENDING' ||
        appt.status === 'RESCHEDULE_REQUESTED';
      const isFutureOrToday = appt.appointmentDate >= todayStr;
      return isPendingOrConfirmed && isFutureOrToday;
    }
    if (statusFilter === 'PENDING') {
      return (
        appt.status === 'REQUESTED' ||
        appt.status === 'PENDING' ||
        appt.status === 'RESCHEDULE_REQUESTED'
      );
    }
    if (statusFilter === 'COMPLETED') {
      return appt.status === 'COMPLETED';
    }
    if (statusFilter === 'CANCELLED') {
      return appt.status === 'CANCELLED' || appt.status === 'REJECTED';
    }
    return true;
  });

  const countUpcoming = appointments.filter((a) => {
    return (
      (a.status === 'CONFIRMED' ||
        a.status === 'REQUESTED' ||
        a.status === 'PENDING' ||
        a.status === 'RESCHEDULE_REQUESTED') &&
      a.appointmentDate >= todayStr
    );
  }).length;

  const countPending = appointments.filter(
    (a) => a.status === 'REQUESTED' || a.status === 'PENDING' || a.status === 'RESCHEDULE_REQUESTED'
  ).length;

  const countCompleted = appointments.filter((a) => a.status === 'COMPLETED').length;
  const countCancelled = appointments.filter((a) => a.status === 'CANCELLED' || a.status === 'REJECTED').length;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
              <HeartHandshake className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>{viewMode === 'appointments' ? 'Appointments & Slot Booking' : 'Healthcare & Wellness Hub'}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {viewMode === 'appointments'
                ? 'Doctor Appointments & Consultation Schedule'
                : 'Healthcare, Hospital Care & Medical Records'}
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8] max-w-2xl">
              {viewMode === 'appointments'
                ? 'View bookable doctor time slots, track appointment confirmations, and request rescheduling safely.'
                : 'Manage your assigned hospital, prescriptions, diagnostic scans, clinical notes, and hospital messaging.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors border border-white/20"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {viewMode === 'healthcare' ? (
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shadow-md"
              >
                <Calendar className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Go to Appointments</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openBookConsultationModal}
                className="px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all flex items-center gap-1.5 shadow-md"
              >
                <Plus className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Book Consultation</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Global Alerts */}
      {actionSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button type="button" onClick={() => setActionSuccess(null)} className="text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {actionError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Assigned Maternity Facility Card (One Patient, One Hospital Policy) */}
      {(!maternalPatient?.assignedHospitalId || maternalPatient?.hospitalRegistrationStatus === 'UNREGISTERED') ? (
        <div className="p-6 rounded-3xl bg-amber-50 border-2 border-amber-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-300">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-amber-700" />
                  <span>Mandatory Hospital Onboarding</span>
                </span>
                <span className="text-[10px] font-bold text-amber-700 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                  Step 1 Required
                </span>
              </div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A]">
                Hospital Registration Required Before Appointments
              </h2>
              <p className="text-xs text-[#525666] max-w-2xl">
                Under the One-Patient-One-Hospital policy, you must register with one accredited maternity hospital before scheduling consultations, receiving prescriptions, or contacting specialist care teams.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRegisterError(null);
              setShowRegisterHospitalModal(true);
            }}
            className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors shrink-0 self-start md:self-center"
          >
            <Building2 className="w-4 h-4" />
            <span>Select & Register Hospital</span>
          </button>
        </div>
      ) : maternalPatient?.hospitalRegistrationStatus === 'PENDING_APPROVAL' ? (
        <div className="p-6 rounded-3xl bg-amber-50/80 border-2 border-amber-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-300">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900 bg-amber-200/70 px-2.5 py-0.5 rounded-full border border-amber-300">
                  Registration Awaiting Verification
                </span>
              </div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A]">
                {maternalPatient?.assignedHospitalName}
              </h2>
              <p className="text-xs text-[#525666] max-w-2xl">
                Your hospital registration request is currently being verified by staff at <strong>{maternalPatient?.assignedHospitalName}</strong>. Consultation booking, verified prescriptions, and direct care-team messaging will be unlocked once hospital staff verify your registration.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start md:self-center shrink-0">
            <span className="px-3.5 py-2 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-700" />
              <span>Pending Hospital Approval</span>
            </span>
          </div>
        </div>
      ) : maternalPatient?.hospitalRegistrationStatus === 'REJECTED' ? (
        <div className="p-6 rounded-3xl bg-rose-50 border-2 border-rose-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 border border-rose-300">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800 bg-rose-200/70 px-2.5 py-0.5 rounded-full border border-rose-300">
                  Registration Not Approved
                </span>
              </div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A]">
                {maternalPatient?.assignedHospitalName}
              </h2>
              <p className="text-xs text-rose-800 max-w-2xl">
                Reason: {maternalPatient?.hospitalRejectionReason || 'Verification requirements could not be confirmed.'}. Please select another facility or resubmit your registration.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRegisterError(null);
              setShowRegisterHospitalModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors shrink-0 self-start md:self-center"
          >
            <span>Select Another Hospital</span>
          </button>
        </div>
      ) : (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center shrink-0 border border-[#0F766E]/20">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F766E] bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#0F766E]" />
                  <span>Verified Assigned Facility</span>
                </span>
                {maternalPatient?.hospitalUhid && (
                  <span className="text-[10px] font-mono text-[#243B5A] bg-[#F8F9FA] px-2.5 py-0.5 rounded-full border border-[#E9E4E5]">
                    UHID: <strong>{maternalPatient.hospitalUhid}</strong>
                  </span>
                )}
              </div>
              <h2 className="font-serif text-lg font-bold text-[#243B5A]">
                {maternalPatient?.assignedHospitalName || selectedHospitalForMessages?.name || 'Maternity Healthcare Facility'}
              </h2>
              <p className="text-xs text-[#525666]">
                Attending Specialist:{' '}
                <strong className="text-[#243B5A]">
                  {maternalPatient?.assignedDoctorName || 'Senior Consultant Obstetrician'}
                </strong>
                {maternalPatient?.hospitalAssignedAt && (
                  <span>
                    {' '}• Assigned on {new Date(maternalPatient.hospitalAssignedAt).toLocaleDateString()}
                  </span>
                )}
                {' '}• Prescriptions, clinical notes, and messages are exclusively managed with this facility.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={handleOpenTransferHistory}
              className="px-3.5 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED] transition-colors flex items-center gap-1.5"
            >
              <History className="w-3.5 h-3.5 text-[#525666]" />
              <span>Transfer History</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTransferError(null);
                setTransferConfirm(false);
                setTransferReason('');
                setShowTransferModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Transfer Hospital</span>
            </button>
          </div>
        </div>
      )}

      {/* Navigation Sub-Tabs (Hidden on dedicated Appointments-only view) */}
      {viewMode !== 'appointments' && (
      <div className="flex border-b border-[#E9E4E5] gap-2 sm:gap-4 text-xs font-bold text-[#525666] overflow-x-auto pb-0.5">
        {viewMode === 'all' && (
        <button
          type="button"
          onClick={() => setActiveSubTab('appointments')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'appointments'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Appointments ({appointments.length})</span>
        </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubTab('prescriptions')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'prescriptions'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <Pill className="w-4 h-4" />
          <span>Prescriptions ({medications.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('scans')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'scans' || activeSubTab === 'records'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Diagnostic Scans ({scans.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('clinical-notes')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'clinical-notes'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Clinical Notes ({clinicalNotes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('history')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'history'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Medical History ({unifiedHistoryItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('messages')}
          className={`pb-3 transition-colors flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'messages'
              ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
              : 'hover:text-[#243B5A]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Hospital Messages</span>
          {hospitalMessages.filter((m) => !m.isReadByPatient && m.senderType === 'HOSPITAL').length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
              {hospitalMessages.filter((m) => !m.isReadByPatient && m.senderType === 'HOSPITAL').length}
            </span>
          )}
        </button>
      </div>
      )}

      {/* Main Tab Content */}
      {loading ? (
        <div className="py-12 text-center text-[#525666]">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#A84F70] mb-2" />
          <p className="text-xs">Loading healthcare records...</p>
        </div>
      ) : activeSubTab === 'appointments' ? (
        <div className="space-y-4">
          {/* Status Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-[#E9E4E5]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'ALL'
                    ? 'bg-[#243B5A] text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:bg-[#F8E8ED] hover:text-[#243B5A]'
                }`}
              >
                All ({appointments.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('UPCOMING')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'UPCOMING'
                    ? 'bg-[#A84F70] text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:bg-[#F8E8ED] hover:text-[#A84F70]'
                }`}
              >
                Upcoming ({countUpcoming})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('PENDING')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'PENDING'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:bg-amber-50 hover:text-amber-800'
                }`}
              >
                Pending ({countPending})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('COMPLETED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'COMPLETED'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:bg-emerald-50 hover:text-emerald-800'
                }`}
              >
                Completed ({countCompleted})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('CANCELLED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  statusFilter === 'CANCELLED'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                Cancelled ({countCancelled})
              </button>
            </div>

            <button
              type="button"
              onClick={openBookConsultationModal}
              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1 self-start sm:self-auto shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Appointment</span>
            </button>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="p-8 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] space-y-3">
              <Calendar className="w-8 h-8 text-[#A84F70] mx-auto opacity-60" />
              <p className="font-bold text-[#243B5A] text-sm">
                {statusFilter === 'ALL'
                  ? 'No appointments on record yet'
                  : `No ${statusFilter.toLowerCase()} appointments found`}
              </p>
              <p className="max-w-md mx-auto">
                Schedule your next routine trimester checkup, anomaly ultrasound, or consultation with verified obstetric specialists.
              </p>
              <button
                type="button"
                onClick={openBookConsultationModal}
                className="px-5 py-2.5 rounded-xl bg-[#A84F70] text-white font-bold text-xs hover:bg-[#8E3F5C] transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Book Consultation</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAppointments.map((appt) => {
                const isConfirmed = appt.status === 'CONFIRMED';
                const isPending = appt.status === 'REQUESTED' || appt.status === 'PENDING';
                const isRescheduled = appt.status === 'RESCHEDULE_REQUESTED' || appt.status === 'RESCHEDULED';
                const isCompleted = appt.status === 'COMPLETED';
                const isCancelled = appt.status === 'CANCELLED' || appt.status === 'REJECTED';

                return (
                  <div
                    key={appt.id}
                    className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-3 hover:border-[#D58AA0] transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="text-[10px] font-mono text-[#A84F70] font-bold">
                            #{appt.id ? appt.id.slice(0, 8) : 'APPT'}
                          </span>
                          <h4 className="font-bold text-sm text-[#243B5A]">{appt.hospitalName}</h4>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isPending
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : isRescheduled
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : isCompleted
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {isConfirmed && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          {isPending && <Clock className="w-3 h-3 text-amber-600" />}
                          {isRescheduled && <RefreshCw className="w-3 h-3 text-indigo-600" />}
                          {isCancelled && <XCircle className="w-3 h-3 text-slate-500" />}
                          <span>{appt.status}</span>
                        </span>
                      </div>

                      <p className="text-xs text-[#525666] mb-2">{appt.purpose || appt.visitType || 'Antenatal Consultation'}</p>

                      <div className="space-y-1.5 text-xs text-[#243B5A] bg-[#FFFCFA] p-3 rounded-2xl border border-[#E9E4E5]">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span className="font-semibold">
                            {appt.appointmentDate} at {appt.appointmentTime}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Stethoscope className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>{appt.doctorName || 'Consultant Obstetrician'}</span>
                        </div>
                        {appt.roomNumber && (
                          <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Room: {appt.roomNumber}</span>
                          </div>
                        )}
                        {appt.notes && (
                          <div className="text-[11px] text-[#525666] pt-1 border-t border-[#E9E4E5]/60">
                            <strong>Note:</strong> {appt.notes}
                          </div>
                        )}
                        {appt.rescheduleRequestStatus === 'RESCHEDULE_REQUEST_PENDING' && (
                          <div className="mt-1.5 p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                            <strong>Reschedule Pending:</strong> Requested{' '}
                            <strong>{appt.pendingRescheduleDate}</strong> at{' '}
                            <strong>{appt.pendingRescheduleTime}</strong>. Your original confirmed slot remains active until approved.
                          </div>
                        )}
                        {appt.rescheduleRequestStatus === 'REJECTED' && appt.rescheduleRejectionReason && (
                          <div className="mt-1.5 p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
                            <strong>Previous Reschedule Declined:</strong> {appt.rescheduleRejectionReason}. Original confirmed appointment kept active.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#E9E4E5] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openPrintSlipModal(appt)}
                        className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1"
                        title="Print official appointment confirmation slip"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#A84F70]" />
                        <span>Print Slip</span>
                      </button>

                      {!isCancelled && !isCompleted && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openRescheduleModal(appt)}
                            className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED] hover:border-[#D58AA0] transition-colors flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3 text-[#A84F70]" />
                            <span>Reschedule</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCancelModal(appt)}
                            className="px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-bold text-rose-800 hover:bg-rose-50 transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeSubTab === 'prescriptions' ? (
        /* =========================================================================
           SUB-TAB 2: PRESCRIPTION MANAGEMENT
           ========================================================================= */
        <div className="space-y-4">
          {/* Header & Filter Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-[#E9E4E5] shadow-xs">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Hospital Prescriptions & Regimens</h3>
              <p className="text-xs text-[#525666]">
                Prescribed by authorized hospital obstetricians and specialists with scheduled dosages.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPrescriptionFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  prescriptionFilter === 'ALL'
                    ? 'bg-[#243B5A] text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:text-[#243B5A] border border-[#E9E4E5]'
                }`}
              >
                All ({medications.length})
              </button>
              <button
                type="button"
                onClick={() => setPrescriptionFilter('ACTIVE')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  prescriptionFilter === 'ACTIVE'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:text-emerald-700 border border-[#E9E4E5]'
                }`}
              >
                Active ({medications.filter((m) => m.status === 'ACTIVE').length})
              </button>
              <button
                type="button"
                onClick={() => setPrescriptionFilter('COMPLETED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  prescriptionFilter === 'COMPLETED'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'bg-[#FFFCFA] text-[#525666] hover:text-slate-800 border border-[#E9E4E5]'
                }`}
              >
                Completed / Past ({medications.filter((m) => m.status === 'COMPLETED' || m.status === 'DISCONTINUED').length})
              </button>
            </div>
          </div>

          {filteredMedications.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] space-y-2">
              <Pill className="w-10 h-10 text-[#A84F70] mx-auto opacity-60" />
              <p className="font-bold text-[#243B5A] text-sm">No prescriptions found</p>
              <p>
                {prescriptionFilter === 'ACTIVE'
                  ? 'You currently have no active hospital medications on file.'
                  : prescriptionFilter === 'COMPLETED'
                  ? 'No completed or past prescriptions found.'
                  : 'When your hospital care team assigns medications or supplements, they will appear here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMedications.map((med) => {
                const isActive = med.status === 'ACTIVE';
                const isCompleted = med.status === 'COMPLETED';
                const timing = getTimingSlotInfo(med.timingSlot, med.frequency);
                const duration = getPrescriptionDuration(med.startDate, med.endDate);

                return (
                  <div
                    key={med.id}
                    className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-3.5 hover:border-[#D58AA0] transition-colors"
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <span className="text-[10px] font-mono font-bold text-[#A84F70]">
                            #{med.id ? med.id.slice(0, 8) : 'MED'}
                          </span>
                          <h4 className="font-bold text-base text-[#243B5A]">
                            {med.medicationName || med.medicineName}
                          </h4>
                          <p className="text-xs text-[#525666] font-medium">Antenatal Maternal Care Regimen</p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isCompleted
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {isActive && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          {isCompleted && <Check className="w-3 h-3 text-blue-600" />}
                          <span>{isActive ? 'Active Regimen' : isCompleted ? 'Completed Course' : med.status}</span>
                        </span>
                      </div>

                      {/* Doctor, Hospital & Date details */}
                      <div className="space-y-1.5 text-xs text-[#243B5A] bg-[#FFFCFA] p-3 rounded-2xl border border-[#E9E4E5]">
                        <div className="flex items-center gap-2">
                          <Stethoscope className="w-3.5 h-3.5 text-[#A84F70] shrink-0" />
                          <span>
                            Prescribed by{' '}
                            <strong>{med.prescribedByName || 'Attending Obstetrician'}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                          <span>{med.hospitalName || 'Maternity Center'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#525666]">
                          <Calendar className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                          <span>
                            Prescribed on:{' '}
                            <strong className="text-[#243B5A]">
                              {med.startDate || med.createdAt?.slice(0, 10) || 'Routine schedule'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Dosage, Frequency & Duration */}
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-[#F8E8ED]/40 border border-[#F8E8ED]">
                          <span className="block text-[10px] uppercase font-bold text-[#A84F70]">Dosage</span>
                          <span className="font-semibold text-[#243B5A]">{med.dosage || 'Standard dose'}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#F8E8ED]/40 border border-[#F8E8ED]">
                          <span className="block text-[10px] uppercase font-bold text-[#A84F70]">Frequency</span>
                          <span className="font-semibold text-[#243B5A]">{med.frequency || 'As directed'}</span>
                        </div>
                      </div>

                      {duration && (
                        <div className="mt-2 text-xs text-[#525666] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>
                            Duration: <strong className="text-[#243B5A]">{duration.label}</strong>
                          </span>
                        </div>
                      )}

                      {/* Timing Indicators (Morning 🌅, Afternoon ☀️, Night 🌙) */}
                      <div className="mt-3 pt-3 border-t border-[#E9E4E5]/70 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#243B5A]">Scheduled Dose Times:</span>
                          <span className="text-[11px] text-[#525666] font-semibold">{timing.slotLabel}</span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div
                            className={`p-2 rounded-xl text-center border text-xs flex flex-col items-center justify-center gap-1 transition-all ${
                              timing.morning
                                ? 'bg-amber-50 text-amber-900 border-amber-300 font-bold shadow-xs'
                                : 'bg-slate-50 text-[#525666] border-slate-200 opacity-60'
                            }`}
                          >
                            <span className="text-sm">🌅</span>
                            <span className="text-[11px]">Morning</span>
                            <span className="text-[9px] font-mono">
                              {timing.morning ? 'Scheduled' : 'Off'}
                            </span>
                          </div>

                          <div
                            className={`p-2 rounded-xl text-center border text-xs flex flex-col items-center justify-center gap-1 transition-all ${
                              timing.afternoon
                                ? 'bg-amber-50 text-amber-900 border-amber-300 font-bold shadow-xs'
                                : 'bg-slate-50 text-[#525666] border-slate-200 opacity-60'
                            }`}
                          >
                            <span className="text-sm">☀️</span>
                            <span className="text-[11px]">Afternoon</span>
                            <span className="text-[9px] font-mono">
                              {timing.afternoon ? 'Scheduled' : 'Off'}
                            </span>
                          </div>

                          <div
                            className={`p-2 rounded-xl text-center border text-xs flex flex-col items-center justify-center gap-1 transition-all ${
                              timing.night
                                ? 'bg-indigo-50 text-indigo-900 border-indigo-300 font-bold shadow-xs'
                                : 'bg-slate-50 text-[#525666] border-slate-200 opacity-60'
                            }`}
                          >
                            <span className="text-sm">🌙</span>
                            <span className="text-[11px]">Night</span>
                            <span className="text-[9px] font-mono">
                              {timing.night ? 'Scheduled' : 'Off'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Doctor Instructions */}
                      {med.instructions && (
                        <div className="mt-3 p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold">
                            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                            <span>Doctor's Instructions</span>
                          </div>
                          <p className="text-[11px] leading-relaxed pl-5">{med.instructions}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeSubTab === 'scans' || activeSubTab === 'records' ? (
        /* =========================================================================
           SUB-TAB 3: DIAGNOSTIC SCANS & ULTRASOUND REPORTS
           ========================================================================= */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-[#E9E4E5] shadow-xs">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Diagnostic Scans & Ultrasound Reports</h3>
              <p className="text-xs text-[#525666]">
                Comprehensive clinical ultrasound evaluations, fetal biometric indices, and radiology impressions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold border border-[#F8E8ED]">
                {scans.length} {scans.length === 1 ? 'Scan Report' : 'Scan Reports'}
              </span>
            </div>
          </div>

          {scans.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] space-y-2">
              <Activity className="w-10 h-10 text-[#A84F70] mx-auto opacity-60" />
              <p className="font-bold text-[#243B5A] text-sm">No ultrasound scan reports on file</p>
              <p>
                When your healthcare provider uploads your dating, nuchal translucency, Level II anomaly, or growth scan,
                it will appear here with full biometrics and print options.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scans.map((scan) => {
                const hasDetailedContent = Boolean(
                  scan.impression || (Array.isArray(scan.biometrics) && scan.biometrics.length > 0)
                );

                return (
                  <div
                    key={scan.id}
                    className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-3.5 hover:border-[#D58AA0] transition-colors"
                  >
                    <div>
                      {/* Header */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F8E8ED] text-[#A84F70]">
                              Week {scan.gestationalWeek || 'N/A'}
                            </span>
                            <span className="text-[10px] font-mono text-[#525666]">
                              {scan.scanType?.replace(/_/g, ' ') || 'Ultrasound'}
                            </span>
                          </div>
                          <h4 className="font-bold text-base text-[#243B5A] mt-1">{scan.title}</h4>
                        </div>
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                          {scan.scanStatus?.replace(/_/g, ' ') || 'Report Cleared'}
                        </span>
                      </div>

                      {/* Hospital, Radiologist & Date Details */}
                      <div className="space-y-1.5 text-xs text-[#243B5A] bg-[#FFFCFA] p-3 rounded-2xl border border-[#E9E4E5]">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-[#A84F70] shrink-0" />
                          <span>
                            {scan.hospitalName} {scan.department ? `• ${scan.department}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Stethoscope className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                          <span>
                            Radiologist:{' '}
                            <strong>{scan.radiologistName || 'Attending Radiologist'}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[#525666]">
                          <Calendar className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                          <span>
                            Scan Date: <strong className="text-[#243B5A]">{scan.scanDate}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Clinical Impression */}
                      {scan.impression && (
                        <div className="mt-3 p-3 rounded-2xl bg-teal-50/60 border border-teal-200 text-xs text-teal-900 space-y-1">
                          <span className="block font-bold text-teal-950">Clinical Impression:</span>
                          <p className="text-[11px] leading-relaxed">{scan.impression}</p>
                        </div>
                      )}

                      {/* Quick Parameters */}
                      {(scan.presentation || scan.placentaLocation || scan.amnioticFluidAFI) && (
                        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                          {scan.presentation && (
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="block text-[9px] font-bold text-[#525666] uppercase">Presentation</span>
                              <span className="font-semibold text-[#243B5A] text-[11px]">{scan.presentation}</span>
                            </div>
                          )}
                          {scan.placentaLocation && (
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="block text-[9px] font-bold text-[#525666] uppercase">Placenta</span>
                              <span className="font-semibold text-[#243B5A] text-[11px]">{scan.placentaLocation}</span>
                            </div>
                          )}
                          {scan.amnioticFluidAFI && (
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="block text-[9px] font-bold text-[#525666] uppercase">Amniotic Fluid</span>
                              <span className="font-semibold text-[#243B5A] text-[11px]">{scan.amnioticFluidAFI}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Actions: View Details, Print, Download */}
                    <div className="pt-3 border-t border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedScanForDetails(scan)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Detailed Report</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!hasDetailedContent}
                          onClick={() => handlePrintScanReport(scan)}
                          className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1 disabled:opacity-40"
                          title="Print official ultrasound scan report"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          disabled={!hasDetailedContent}
                          onClick={() => downloadScanSummary(scan)}
                          className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1 disabled:opacity-40"
                          title="Download summary report file"
                        >
                          <Download className="w-3.5 h-3.5 text-[#A84F70]" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : activeSubTab === 'clinical-notes' ? (
        /* =========================================================================
           SUB-TAB 4: CLINICAL NOTES & CONSULTATION SUMMARIES
           ========================================================================= */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-[#E9E4E5] shadow-xs">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Clinical Notes & Doctor Summaries</h3>
              <p className="text-xs text-[#525666]">
                Attending physician observations, physical exams, and structured follow-up recommendations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold border border-[#F8E8ED]">
                {clinicalNotes.length} {clinicalNotes.length === 1 ? 'Clinical Note' : 'Clinical Notes'}
              </span>
            </div>
          </div>

          {clinicalNotes.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] space-y-2">
              <FileText className="w-10 h-10 text-[#A84F70] mx-auto opacity-60" />
              <p className="font-bold text-[#243B5A] text-sm">No clinical notes recorded</p>
              <p>
                When your attending obstetrician records notes during antenatal consultations, they will be securely
                documented here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {clinicalNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-3.5 hover:border-[#D58AA0] transition-colors"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F8E8ED] text-[#A84F70]">
                            {note.gestationalWeek ? `Week ${note.gestationalWeek}` : 'Antenatal Visit'}
                          </span>
                          <span className="text-[10px] font-mono text-[#525666]">
                            {note.recordType?.replace(/_/g, ' ') || 'Consultation Note'}
                          </span>
                        </div>
                        <h4 className="font-bold text-base text-[#243B5A] mt-1">{note.title}</h4>
                      </div>
                      <span className="text-[10px] font-semibold text-[#525666]">
                        {note.recordedDate || 'Recent'}
                      </span>
                    </div>

                    {/* Doctor & Hospital Details */}
                    <div className="space-y-1.5 text-xs text-[#243B5A] bg-[#FFFCFA] p-3 rounded-2xl border border-[#E9E4E5]">
                      <div className="flex items-center gap-2">
                        <Stethoscope className="w-3.5 h-3.5 text-[#A84F70] shrink-0" />
                        <span>
                          Doctor: <strong>{note.authorName || 'Attending Obstetrician'}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#525666] shrink-0" />
                        <span>{note.hospitalName || 'Maternity Center'}</span>
                      </div>
                    </div>

                    {/* Observations Preview */}
                    {note.observations && (
                      <div className="mt-3 text-xs text-[#243B5A] space-y-1">
                        <span className="font-bold text-[#243B5A]">Clinical Observations:</span>
                        <p className="text-[11px] text-[#525666] leading-relaxed line-clamp-3">
                          {note.observations}
                        </p>
                      </div>
                    )}

                    {/* Recommendations Preview */}
                    {note.recommendations && (
                      <div className="mt-2.5 p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs space-y-1">
                        <span className="font-bold text-[#A84F70]">Recommendations & Follow-up:</span>
                        <p className="text-[11px] text-[#243B5A] leading-relaxed line-clamp-2">
                          {note.recommendations}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex justify-end">
                    <button
                      type="button"
                      onClick={() => setSelectedClinicalNoteForDetails(note)}
                      className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Complete Clinical Note</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeSubTab === 'history' ? (
        /* =========================================================================
           SUB-TAB 5: UNIFIED CHRONOLOGICAL MEDICAL HISTORY
           ========================================================================= */
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-3.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#243B5A]">Chronological Medical History</h3>
                <p className="text-xs text-[#525666]">
                  A unified timeline combining all appointments, prescriptions, ultrasound scans, and clinical notes.
                </p>
              </div>

              {/* Hospital Dropdown Filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#525666]">Hospital:</span>
                <select
                  value={historyHospitalFilter}
                  onChange={(e) => setHistoryHospitalFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-bold text-[#243B5A]"
                >
                  <option value="ALL">All Hospitals ({historyHospitals.length})</option>
                  {historyHospitals.map((hosp) => (
                    <option key={hosp} value={hosp}>
                      {hosp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Type Filters & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E9E4E5]/70">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyTypeFilter === 'ALL'
                      ? 'bg-[#243B5A] text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] hover:text-[#243B5A] border border-[#E9E4E5]'
                  }`}
                >
                  All ({unifiedHistoryItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter('APPOINTMENTS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyTypeFilter === 'APPOINTMENTS'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] hover:text-blue-700 border border-[#E9E4E5]'
                  }`}
                >
                  Appointments ({appointments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter('PRESCRIPTIONS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyTypeFilter === 'PRESCRIPTIONS'
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] hover:text-rose-700 border border-[#E9E4E5]'
                  }`}
                >
                  Prescriptions ({medications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter('SCANS')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyTypeFilter === 'SCANS'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] hover:text-teal-700 border border-[#E9E4E5]'
                  }`}
                >
                  Scans ({scans.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTypeFilter('CLINICAL_NOTES')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    historyTypeFilter === 'CLINICAL_NOTES'
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] hover:text-purple-700 border border-[#E9E4E5]'
                  }`}
                >
                  Clinical Notes ({clinicalNotes.length})
                </button>
              </div>

              {/* Keyword Search */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearchQuery}
                  onChange={(e) => setHistorySearchQuery(e.target.value)}
                  placeholder="Search history by doctor or keyword..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] placeholder:text-[#5E6475]"
                />
              </div>
            </div>
          </div>

          {/* Timeline List */}
          {filteredHistoryItems.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] space-y-2">
              <Clock className="w-10 h-10 text-[#A84F70] mx-auto opacity-60" />
              <p className="font-bold text-[#243B5A] text-sm">No medical records match your criteria</p>
              <p>Try resetting filters or adjusting your search keywords.</p>
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-[#E9E4E5]">
              {filteredHistoryItems.map((item) => {
                const isAppt = item.type === 'APPOINTMENT';
                const isMed = item.type === 'PRESCRIPTION';
                const isScan = item.type === 'SCAN';
                const isNote = item.type === 'CLINICAL_NOTE';

                return (
                  <div key={item.id} className="relative group">
                    {/* Node Dot / Icon */}
                    <div
                      className={`absolute -left-6 sm:-left-8 top-3.5 w-6 h-6 rounded-full border-2 border-white shadow-xs flex items-center justify-center text-white ${
                        isAppt
                          ? 'bg-blue-600'
                          : isMed
                          ? 'bg-rose-500'
                          : isScan
                          ? 'bg-teal-600'
                          : 'bg-purple-600'
                      }`}
                    >
                      {isAppt && <Calendar className="w-3 h-3" />}
                      {isMed && <Pill className="w-3 h-3" />}
                      {isScan && <Activity className="w-3 h-3" />}
                      {isNote && <FileText className="w-3 h-3" />}
                    </div>

                    {/* Timeline Item Card */}
                    <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:border-[#D58AA0] transition-colors">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#A84F70] font-mono">
                            {item.eventDate}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}>
                            {item.badgeText}
                          </span>
                        </div>

                        <h4 className="font-bold text-sm text-[#243B5A]">{item.title}</h4>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#525666]">
                          <span className="flex items-center gap-1">
                            <Stethoscope className="w-3.5 h-3.5 text-[#A84F70]" />
                            <span>{item.doctorName}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-[#525666]" />
                            <span>{item.hospitalName}</span>
                          </span>
                        </div>

                        <p className="text-xs text-[#243B5A] bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E9E4E5]">
                          {item.summary}
                        </p>
                      </div>

                      {/* Item Quick Action */}
                      <div className="self-end sm:self-center shrink-0">
                        {isScan && (
                          <button
                            type="button"
                            onClick={() => setSelectedScanForDetails(item.rawItem)}
                            className="px-3.5 py-1.5 rounded-xl bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold hover:bg-teal-100 transition-colors flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Scan</span>
                          </button>
                        )}
                        {isNote && (
                          <button
                            type="button"
                            onClick={() => setSelectedClinicalNoteForDetails(item.rawItem)}
                            className="px-3.5 py-1.5 rounded-xl bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold hover:bg-purple-100 transition-colors flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Note</span>
                          </button>
                        )}
                        {isAppt && (
                          <button
                            type="button"
                            onClick={() => openPrintSlipModal(item.rawItem)}
                            className="px-3.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED] transition-colors flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#A84F70]" />
                            <span>Slip</span>
                          </button>
                        )}
                        {isMed && (
                          <button
                            type="button"
                            onClick={() => setActiveSubTab('prescriptions')}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1"
                          >
                            <Pill className="w-3.5 h-3.5" />
                            <span>Regimen</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* =========================================================================
           TAB 4: HOSPITAL MESSAGES & CARE TEAM COMMUNICATION
           ========================================================================= */
        <div className="space-y-4">
          {/* Hospital Selection & Care Team Header */}
          <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">
                    {selectedHospitalForMessages ? selectedHospitalForMessages.name : 'Maternity Care Team'}
                  </h3>
                  <p className="text-xs text-[#525666] flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#A84F70]" />
                    <span>{selectedHospitalForMessages ? (selectedHospitalForMessages.location || selectedHospitalForMessages.city) : 'Connected Hospital'}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {facilities.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#525666]">Hospital:</span>
                  <select
                    value={selectedHospitalForMessages?.id || ''}
                    onChange={(e) => {
                      const f = facilities.find((item) => item.id === e.target.value) || null;
                      setSelectedHospitalForMessages(f);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-bold text-[#243B5A]"
                  >
                    {facilities.map((fac) => {
                      const hasAppt = appointments.some((a) => a.hospitalId === fac.id);
                      return (
                        <option key={fac.id} value={fac.id}>
                          {fac.name} {hasAppt ? '(Appointment Booked)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {unreadHospitalCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllMessagesRead}
                  className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1 shadow-xs"
                  title="Mark all hospital messages as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Read ({unreadHospitalCount})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (selectedHospitalForMessages?.id) {
                    loadMessagesForHospital(selectedHospitalForMessages.id);
                  }
                }}
                disabled={loadingMessages}
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED] transition-colors flex items-center gap-1"
                title="Refresh conversation"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#A84F70] ${loadingMessages ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            </div>
          </div>

          {/* Confidential Relationship Banner */}
          <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/20 flex items-center justify-between text-xs text-[#243B5A]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Confidential Care Channel:</strong> Communicating directly with accredited hospital obstetricians and antenatal nurse desks.
              </span>
            </div>
            {selectedHospitalForMessages?.phone && (
              <span className="text-[11px] text-[#525666] hidden sm:inline">
                Care Desk: <strong>{selectedHospitalForMessages.phone}</strong>
              </span>
            )}
          </div>

          {/* Filter Pills for Messages */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ALL', label: `All (${hospitalMessages.length})` },
                { id: 'RECEIVED', label: `Received (${hospitalMessages.filter((m) => m.senderType === 'HOSPITAL').length})` },
                { id: 'SENT', label: `Sent by Me (${hospitalMessages.filter((m) => m.senderType === 'PATIENT').length})` },
                {
                  id: 'UNREAD',
                  label: `Unread`,
                  count: unreadHospitalCount,
                },
                {
                  id: 'PENDING_ACK',
                  label: `Needs Acknowledgement`,
                  count: pendingAckHospitalCount,
                },
              ].map((tab) => {
                const isActive = messageFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMessageFilter(tab.id as any)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#243B5A] text-white shadow-xs'
                        : 'bg-white border border-[#E9E4E5] text-[#243B5A] hover:bg-[#F8E8ED]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && tab.count > 0 && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                          isActive
                            ? 'bg-rose-500 text-white'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-[#525666] flex items-center gap-1.5 font-medium">
              <span>Showing {filteredHospitalMessages.length} of {hospitalMessages.length} messages</span>
            </div>
          </div>

          {/* Conversation Feed */}
          {loadingMessages ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] space-y-2">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#A84F70]" />
              <p className="text-xs text-[#525666]">Loading conversation with hospital care team...</p>
            </div>
          ) : hospitalMessages.length === 0 ? (
            <div className="p-8 text-center rounded-3xl bg-white border border-[#E9E4E5] space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-serif text-base font-bold text-[#243B5A]">Direct Care Team Communication</h4>
                <p className="text-xs text-[#525666] max-w-md mx-auto">
                  Send a message to your clinical team at {selectedHospitalForMessages?.name || 'your hospital'}. Inquire about ultrasound preparation, report reviews, visit timing, or follow-up instructions.
                </p>
              </div>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedHospitalForMessages) {
                      setBookingFacilityId(selectedHospitalForMessages.id);
                      setBookingFacility(selectedHospitalForMessages);
                    }
                    openBookConsultationModal();
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#A84F70] hover:bg-[#933D5E] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book Consultation with {selectedHospitalForMessages ? selectedHospitalForMessages.name : 'Hospital'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('appointments')}
                  className="px-4 py-2.5 rounded-2xl border border-[#E9E4E5] hover:bg-[#FFFCFA] text-[#243B5A] text-xs font-bold transition-all flex items-center gap-1.5"
                >
                  <CalendarDays className="w-4 h-4 text-[#A84F70]" />
                  <span>View Existing Appointments</span>
                </button>
              </div>

              <div className="pt-3 border-t border-[#E9E4E5]/60">
                <span className="text-[11px] font-bold text-[#525666] uppercase tracking-wider block mb-2">
                  Or Send Quick Clinical Inquiry:
                </span>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto">
                  {[
                    'What reports should I bring for my upcoming antenatal visit?',
                    'Do I need to fast before my scheduled scan / blood test?',
                    'Please confirm my appointment preparation guidelines.',
                    'I have mild nausea, should I adjust my prenatal vitamins?',
                  ].map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMessageInputText(prompt)}
                      className="text-xs px-3.5 py-1.5 rounded-full bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A] hover:border-[#A84F70] hover:bg-[#F8E8ED] transition-all text-left"
                    >
                      💬 {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : filteredHospitalMessages.length === 0 ? (
            <div className="p-8 text-center rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                <Search className="w-5 h-5" />
              </div>
              <h4 className="text-xs font-bold text-[#243B5A]">No messages match this filter</h4>
              <p className="text-[11px] text-[#525666]">There are no messages in the "{messageFilter}" category.</p>
              <button
                type="button"
                onClick={() => setMessageFilter('ALL')}
                className="px-4 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
              >
                Show All Messages
              </button>
            </div>
          ) : (
            <div className="space-y-3 p-5 rounded-3xl bg-[#FBFBFC] border border-[#E9E4E5] max-h-[520px] overflow-y-auto">
              {filteredHospitalMessages.map((m, idx) => {
                const isPatient = m.senderType === 'PATIENT';
                const formattedTime = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const quotedMsg = m.replyToMessageId ? hospitalMessages.find((x) => x.id === m.replyToMessageId) : null;
                const showDateSeparator =
                  idx === 0 ||
                  !isSameCalendarDay(
                    new Date(m.createdAt),
                    new Date(filteredHospitalMessages[idx - 1].createdAt)
                  );

                return (
                  <React.Fragment key={m.id}>
                    {/* Date Separator Pill */}
                    {showDateSeparator && (
                      <div className="flex justify-center my-3 select-none">
                        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#EAE8E6] text-[#555A64] shadow-2xs">
                          {formatMessageDateSeparator(m.createdAt)}
                        </span>
                      </div>
                    )}

                    <div className={`flex flex-col ${isPatient ? 'items-end' : 'items-start'} my-1`}>
                      {/* WhatsApp Speech Bubble Container */}
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] rounded-2xl shadow-xs p-3.5 space-y-1.5 ${
                          isPatient
                            ? 'bg-[#243B5A] text-white rounded-tr-xs'
                            : !m.isReadByPatient
                            ? 'bg-rose-50/70 text-[#243B5A] border-2 border-rose-300 rounded-tl-xs'
                            : 'bg-white text-[#243B5A] border border-[#E9E4E5] rounded-tl-xs'
                        }`}
                      >
                        {/* Sender info header for received hospital message */}
                        {!isPatient && (
                          <div className="flex items-center gap-1.5 pb-1 border-b border-[#E9E4E5]/60">
                            <span className="text-[11px] font-bold text-[#A84F70]">{m.senderName}</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                              Hospital Care Desk
                            </span>
                            {!m.isReadByPatient && (
                              <span className="ml-auto px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-rose-500 text-white animate-pulse">
                                NEW
                              </span>
                            )}
                          </div>
                        )}

                        {/* Quoted Reply context if this message is a response to another */}
                        {m.replyToMessageId && (
                          <div
                            className={`p-2 rounded-xl text-[11px] border leading-snug ${
                              isPatient
                                ? 'bg-[#1B2E46]/80 border-[#7696B8]/40 text-slate-200'
                                : 'bg-slate-100 border-slate-200 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-1 font-semibold text-[10px] opacity-80 mb-0.5">
                              <CornerUpLeft className="w-3 h-3" />
                              <span>In reply to {quotedMsg ? (quotedMsg.senderType === 'HOSPITAL' ? 'Hospital Care Desk' : 'Your message') : 'earlier message'}:</span>
                            </div>
                            <p className="italic line-clamp-2 break-words">
                              "{quotedMsg ? quotedMsg.messageText : 'Earlier message content'}"
                            </p>
                          </div>
                        )}

                        {/* Message text */}
                        <p className="text-xs leading-relaxed whitespace-pre-wrap select-text">{m.messageText}</p>

                        {/* Bottom Timestamp & WhatsApp Ticks inside bubble */}
                        <div
                          className={`flex items-center justify-end gap-1 pt-0.5 text-[10px] select-none ${
                            isPatient ? 'text-slate-300' : 'text-[#525666]'
                          }`}
                        >
                          <span>{formattedTime}</span>
                          {renderWhatsAppTicks(m, isPatient)}
                        </div>
                      </div>

                      {/* Interactive Action & Status Bar below bubble */}
                      <div className={`flex flex-wrap items-center gap-2 mt-1 text-[10px] ${isPatient ? 'justify-end text-[#525666]' : 'justify-start text-[#243B5A]'}`}>
                        {isPatient ? (
                          <>
                            {m.status === 'REPLIED' ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                ↩ Care Team Replied
                              </span>
                            ) : m.isAcknowledged ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-100 text-blue-800 border border-blue-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-blue-600" />
                                <span>Acknowledged by Hospital</span>
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <>
                            {/* Hospital message acknowledgement button / status */}
                            {m.isAcknowledged ? (
                              <span className="text-emerald-700 font-semibold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span>You acknowledged {m.acknowledgedAt ? `on ${new Date(m.acknowledgedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAcknowledgeMessage(m)}
                                disabled={acknowledgingMsgId === m.id}
                                className="px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold flex items-center gap-1 transition-colors shadow-xs"
                              >
                                {acknowledgingMsgId === m.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin text-amber-800" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3 text-amber-700" />
                                )}
                                <span>{acknowledgingMsgId === m.id ? 'Acknowledging...' : 'Acknowledge Receipt'}</span>
                              </button>
                            )}

                            {/* Mark as read if not already */}
                            {!m.isReadByPatient && (
                              <button
                                type="button"
                                onClick={() => handleMarkMessageRead(m)}
                                className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold hover:bg-blue-100 transition-colors flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Mark Read</span>
                              </button>
                            )}
                          </>
                        )}

                        {/* Reply direct action */}
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingToMessage(m);
                            const el = document.getElementById('patient-message-input');
                            if (el) el.focus();
                          }}
                          className="text-[#A84F70] hover:text-[#933D5E] font-bold flex items-center gap-1 hover:underline ml-1"
                        >
                          <CornerUpLeft className="w-3 h-3" />
                          <span>Reply</span>
                        </button>

                        {/* Message Details / Audit modal trigger */}
                        <button
                          type="button"
                          onClick={() => {
                            if (!m.isReadByPatient && m.senderType === 'HOSPITAL') {
                              handleMarkMessageRead(m);
                            }
                            setSelectedMessageForDetails(m);
                          }}
                          className="text-[#525666] hover:text-[#243B5A] flex items-center gap-1 hover:underline ml-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Message Input & Action Bar */}
          <div className="p-4 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
            {messageError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between font-medium">
                <span>{messageError}</span>
                <button type="button" onClick={() => setMessageError(null)}>
                  <X className="w-4 h-4 text-rose-700" />
                </button>
              </div>
            )}
            {messageSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between font-medium">
                <span>{messageSuccess}</span>
                <button type="button" onClick={() => setMessageSuccess(null)}>
                  <X className="w-4 h-4 text-emerald-700" />
                </button>
              </div>
            )}

            {/* Replying-to context banner */}
            {replyingToMessage && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between animate-fade-in shadow-xs">
                <div className="flex items-center gap-2 overflow-hidden mr-2">
                  <CornerUpLeft className="w-4 h-4 text-amber-700 shrink-0" />
                  <div className="truncate">
                    <span className="font-bold">
                      Replying to {replyingToMessage.senderType === 'HOSPITAL' ? (replyingToMessage.senderName || 'Hospital Care Desk') : 'your previous message'}:
                    </span>{' '}
                    <span className="italic text-amber-800">
                      "{replyingToMessage.messageText.slice(0, 90)}{replyingToMessage.messageText.length > 90 ? '...' : ''}"
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyingToMessage(null)}
                  className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] shrink-0"
                >
                  Cancel Reply
                </button>
              </div>
            )}

            <form onSubmit={handleSendMessage} className="space-y-2.5">
              <div className="relative">
                <textarea
                  id="patient-message-input"
                  rows={2}
                  value={messageInputText}
                  onChange={(e) => setMessageInputText(e.target.value)}
                  placeholder={
                    replyingToMessage
                      ? `Type your reply to ${replyingToMessage.senderType === 'HOSPITAL' ? 'Hospital Care Desk' : 'earlier message'}...`
                      : `Write a message to ${selectedHospitalForMessages?.name || 'hospital'} care team (e.g. ask about scan prep, report review, appointment timings)...`
                  }
                  className="w-full p-3.5 pr-28 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] placeholder:text-[#5E6475] focus:outline-none focus:border-[#A84F70] focus:ring-1 focus:ring-[#A84F70] shadow-xs resize-none"
                />
                <button
                  type="submit"
                  disabled={sendingMessage || !messageInputText.trim() || !selectedHospitalForMessages?.id}
                  className="absolute right-2.5 bottom-3.5 px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  {sendingMessage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{sendingMessage ? 'Sending...' : replyingToMessage ? 'Send Reply' : 'Send'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#525666]">
                <span className="flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Routine queries are typically answered within hospital OPD operating hours.</span>
                </span>
                {selectedHospitalForMessages?.emergencyPhone && (
                  <span className="text-rose-600 font-semibold hidden md:inline">
                    Emergency: {selectedHospitalForMessages.emergencyPhone}
                  </span>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: IN-PAGE BOOK CONSULTATION MODAL
         ========================================================================= */}
      {showBookModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  {bookingConfirmation ? 'Booking Confirmation' : 'Book Clinical Consultation'}
                </h3>
                <p className="text-xs text-[#525666]">
                  {bookingConfirmation ? 'Registered with Hospital Care Desk' : 'Direct scheduling with accredited maternity hospital'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBookModal(false);
                  setBookingConfirmation(null);
                }}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingConfirmation ? (
              <div className="space-y-4 py-2 animate-fade-in">
                {/* Success Banner */}
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="font-serif text-base font-bold text-emerald-900">
                    Consultation Successfully Booked!
                  </h4>
                  <p className="text-xs text-emerald-700">
                    Your appointment has been registered in the hospital management database.
                  </p>
                </div>

                {/* Enhanced Confirmation Card */}
                <div className="bg-[#FFFCFA] rounded-2xl border border-[#E9E4E5] p-5 text-xs space-y-3.5 text-[#243B5A]">
                  <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2.5">
                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Appointment ID</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono font-bold text-sm text-[#A84F70]">
                          #{bookingConfirmation.id ? bookingConfirmation.id.slice(0, 8).toUpperCase() : 'CONFIRMED'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (bookingConfirmation.id) {
                              navigator.clipboard?.writeText(bookingConfirmation.id);
                              setCopiedApptId(true);
                              setTimeout(() => setCopiedApptId(false), 2000);
                            }
                          }}
                          className="text-[#525666] hover:text-[#A84F70] p-0.5"
                          title="Copy ID"
                        >
                          {copiedApptId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                      <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                      {bookingConfirmation.status || 'CONFIRMED'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Maternity Facility</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">{bookingConfirmation.hospitalName}</span>
                      <span className="text-[11px] text-[#525666] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#A84F70] shrink-0" />
                        <span>{bookingConfirmation.hospitalAddress || bookingConfirmation.hospitalCity || 'Hospital OPD Wing'}</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Doctor / Specialist</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">
                        {bookingConfirmation.doctorName || 'Consultant Obstetrician'}
                      </span>
                      <span className="text-[11px] text-[#A84F70] font-semibold">
                        {bookingConfirmation.doctorSpecialization || 'Obstetrics & Gynecology'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Appointment Date & Time</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">
                        {bookingConfirmation.appointmentDate || bookingConfirmation.date} at {bookingConfirmation.appointmentTime || bookingConfirmation.time}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Consultation Type</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">
                        {bookingConfirmation.visitType || 'Antenatal Checkup'}
                      </span>
                      <span className="text-[11px] text-[#525666]">{bookingConfirmation.purpose}</span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">OPD Room / Counter</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">
                        {bookingConfirmation.roomNumber ? `Room ${bookingConfirmation.roomNumber}` : 'To be assigned at reception'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Patient Details</span>
                      <span className="font-semibold text-xs text-[#243B5A] block">
                        {bookingConfirmation.patientName}
                      </span>
                      <span className="text-[11px] text-[#525666]">
                        {bookingConfirmation.gestationalWeeks ? `Week ${bookingConfirmation.gestationalWeeks}` : 'Antenatal OPD'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Preparation Instructions */}
                <div className="p-4 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/25 text-xs text-[#243B5A] space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#243B5A]">
                    <Info className="w-4 h-4 text-[#46617E]" />
                    <span>Booking Preparation & Instructions</span>
                  </div>
                  <ul className="text-[11px] text-[#556980] space-y-1 list-disc list-inside">
                    <li><strong>Arrival Time:</strong> Please arrive 15 minutes before your scheduled slot for blood pressure and weight checks.</li>
                    <li><strong>Medical Records:</strong> Bring previous ultrasound scans, blood group reports, and maternal health card.</li>
                    <li><strong>Identification:</strong> Carry a valid Government Photo ID (Aadhaar / Voter ID / Passport) for registration.</li>
                    <li><strong>Medication Review:</strong> Bring your current prenatal supplements and prescription list.</li>
                  </ul>
                </div>

                {/* Actions */}
                <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => openPrintSlipModal(bookingConfirmation)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#243B5A] text-[#243B5A] hover:bg-[#F8E8ED] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Printer className="w-4 h-4 text-[#A84F70]" />
                    <span>Print Appointment Slip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBookModal(false);
                      setBookingConfirmation(null);
                      setStatusFilter('UPCOMING');
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors"
                  >
                    View in My Appointments
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookSubmit} className="space-y-4">
                {bookingError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                    {bookingError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Select Maternity Facility *</label>
                  <select
                    value={bookingFacilityId}
                    onChange={(e) => {
                      const facId = e.target.value;
                      setBookingFacilityId(facId);
                      const f = facilities.find((item) => item.id === facId) || null;
                      setBookingFacility(f);
                      setBookingDoctorStaffId('');
                      loadDoctorsAndSlotsForBooking(facId, bookingDate, '');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    required
                  >
                    {facilities.map((fac) => (
                      <option key={fac.id} value={fac.id}>
                        {fac.name} ({fac.city})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor Selection with Profile Cards */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <label className="block text-xs font-bold text-[#243B5A]">Available Obstetricians & Specialists</label>
                      <p className="text-[11px] text-[#525666]">Select a verified specialist to view their real-time schedule</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBookingDoctorStaffId('');
                        loadDoctorsAndSlotsForBooking(bookingFacilityId, bookingDate, '');
                      }}
                      className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all ${
                        bookingDoctorStaffId === ''
                          ? 'bg-[#243B5A] text-white border-[#243B5A]'
                          : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:border-[#A84F70]'
                      }`}
                    >
                      Any Available Doctor
                    </button>
                  </div>

                  {loadingSlots ? (
                    <div className="p-6 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666] text-center flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#A84F70]" />
                      <span>Loading doctors and schedule...</span>
                    </div>
                  ) : facilityDoctors.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666] text-center">
                      No dedicated obstetricians registered for this facility. A senior consultant will be assigned upon arrival.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto p-1">
                      {facilityDoctors.map((doc) => {
                        const isSelected = bookingDoctorStaffId === doc.id;
                        const initials = (doc.fullName || 'Doctor')
                          .replace(/^Dr\.\s*/i, '')
                          .split(' ')
                          .filter(Boolean)
                          .map((n: string) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase() || 'DR';

                        return (
                          <div
                            key={doc.id}
                            className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between space-y-2.5 ${
                              isSelected
                                ? 'bg-[#FFF8FA] border-[#A84F70] ring-2 ring-[#D58AA0]/40 shadow-xs'
                                : 'bg-white border-[#E9E4E5] hover:border-[#D58AA0]'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              {doc.photoUrl ? (
                                <img
                                  src={doc.photoUrl}
                                  alt={doc.fullName}
                                  className="w-11 h-11 rounded-full object-cover border border-[#E9E4E5] shrink-0"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F8E8ED] to-[#E8F0F8] border border-[#D58AA0]/30 text-[#A84F70] font-bold text-xs flex items-center justify-center shrink-0">
                                  {initials}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-1">
                                  <h4 className="font-bold text-xs text-[#243B5A] truncate">{doc.fullName}</h4>
                                  {isSelected && (
                                    <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#A84F70] text-white flex items-center gap-1">
                                      <Check className="w-2.5 h-2.5" /> Selected
                                    </span>
                                  )}
                                </div>
                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F8E8ED] text-[#A84F70] mt-0.5">
                                  {doc.specialization || 'Obstetrics & Gynecology'}
                                </span>
                                <p className="text-[11px] text-[#525666] mt-1 truncate">
                                  Dept: {doc.department || 'Not specified'}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-[#556980] bg-[#FFFCFA] p-2 rounded-xl border border-[#E9E4E5]/70">
                              <div className="truncate">
                                <span className="text-[#525666] text-[10px] block">Qualifications:</span>
                                <span className="font-medium text-[#243B5A]">{doc.qualifications || 'Not specified'}</span>
                              </div>
                              <div className="truncate">
                                <span className="text-[#525666] text-[10px] block">Experience:</span>
                                <span className="font-medium text-[#243B5A]">
                                  {doc.experienceYears ? `${doc.experienceYears} Years` : 'Not specified'}
                                </span>
                              </div>
                              <div className="truncate">
                                <span className="text-[#525666] text-[10px] block">Schedule:</span>
                                <span className="font-medium text-[#243B5A]">{doc.consultationDays || doc.availability || 'Not specified'}</span>
                              </div>
                              <div className="truncate">
                                <span className="text-[#525666] text-[10px] block">Consultation Fee:</span>
                                <span className="font-medium text-[#243B5A]">{doc.consultationFee || 'Not specified'}</span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-[#E9E4E5]/60 gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedDoctorForDetails(doc)}
                                className="text-[11px] font-semibold text-[#A84F70] hover:underline flex items-center gap-0.5"
                              >
                                <span>View Profile</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingDoctorStaffId(doc.id);
                                  loadDoctorsAndSlotsForBooking(bookingFacilityId, bookingDate, doc.id);
                                }}
                                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                                  isSelected
                                    ? 'bg-[#A84F70] text-white shadow-xs'
                                    : 'bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5] hover:border-[#A84F70]'
                                }`}
                              >
                                {isSelected ? 'Selected' : 'Select Doctor'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Appointment Date *</label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    min={new Date().toLocaleDateString('en-CA')}
                    onChange={(e) => {
                      const dt = e.target.value;
                      setBookingDate(dt);
                      loadDoctorsAndSlotsForBooking(bookingFacilityId, dt, bookingDoctorStaffId);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-[#243B5A]">
                      Select Available Time Slot *
                    </label>
                    {loadingSlots && (
                      <span className="text-[10px] text-[#A84F70] flex items-center gap-1 font-semibold">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Checking real-time slots...</span>
                      </span>
                    )}
                  </div>
                  {facilitySlots.filter((s) => s.available).length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      No available bookable slots on this date. Please choose another date or doctor.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {facilitySlots
                        .filter((slot) => slot.available)
                        .map((slot) => (
                          <button
                            key={slot.time}
                            type="button"
                            onClick={() => setBookingTime(slot.time)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                              bookingTime === slot.time
                                ? 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs'
                                : 'bg-[#FFFCFA] text-[#243B5A] border-[#E9E4E5] hover:border-[#A84F70]'
                            }`}
                          >
                            {slot.time}
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Type</label>
                    <select
                      value={bookingVisitType}
                      onChange={(e) => setBookingVisitType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                    >
                      <option value="ANTENATAL_CHECKUP">Routine Antenatal Checkup</option>
                      <option value="ULTRASOUND_SCAN">Ultrasound / Anomaly Scan</option>
                      <option value="DOCTOR_CONSULTATION">Doctor Consultation</option>
                      <option value="HIGH_RISK_REVIEW">High-Risk Pregnancy Review</option>
                      <option value="POSTPARTUM_FOLLOWUP">Postpartum / Lactation Follow-up</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">Reason / Chief Purpose</label>
                    <input
                      type="text"
                      value={bookingPurpose}
                      onChange={(e) => setBookingPurpose(e.target.value)}
                      placeholder="e.g., Routine second trimester checkup"
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Notes for Hospital (Optional)</label>
                  <textarea
                    rows={2}
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="Mention any symptoms, gestational week, or special assistance needed..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBookModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting || !bookingTime}
                    className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                  >
                    {bookingSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{bookingSubmitting ? 'Requesting...' : 'Confirm Appointment Request'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1.1: DOCTOR PROFILE DETAILS MODAL
         ========================================================================= */}
      {selectedDoctorForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">Doctor Profile</h3>
                  <p className="text-xs text-[#525666]">Accredited Clinical Specialist</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoctorForDetails(null)}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Doctor Bio Card */}
            <div className="flex items-start gap-4 p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              {selectedDoctorForDetails.photoUrl ? (
                <img
                  src={selectedDoctorForDetails.photoUrl}
                  alt={selectedDoctorForDetails.fullName}
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#D58AA0]/40 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F8E8ED] to-[#E8F0F8] border-2 border-[#D58AA0]/40 text-[#A84F70] font-bold text-lg flex items-center justify-center shrink-0">
                  {(selectedDoctorForDetails.fullName || 'DR')
                    .replace(/^Dr\.\s*/i, '')
                    .split(' ')
                    .filter(Boolean)
                    .map((n: string) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-serif text-lg font-bold text-[#243B5A]">{selectedDoctorForDetails.fullName}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-0.5">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#A84F70]">
                  {selectedDoctorForDetails.specialization || 'Obstetrics & Gynecology'}
                </p>
                <p className="text-xs text-[#525666]">
                  Department: {selectedDoctorForDetails.department || 'Not specified'}
                </p>
                <p className="text-[11px] font-mono text-[#556980]">
                  License: {selectedDoctorForDetails.licenseNumber || 'Not specified'}
                </p>
              </div>
            </div>

            {/* Clinical Details List */}
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Qualifications</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.qualifications || 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Experience</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.experienceYears
                      ? `${selectedDoctorForDetails.experienceYears} Years of Clinical Practice`
                      : 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Consultation Days</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.consultationDays || selectedDoctorForDetails.availability || 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Consultation Timings</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.consultationTimings || selectedDoctorForDetails.availability || 'Consultation hours available'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Languages Spoken</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.languages || 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Consultation Fee</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedDoctorForDetails.consultationFee || 'Not specified'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] space-y-1">
                  <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Hospital Affiliation</span>
                  <span className="font-semibold text-[#243B5A]">
                    {bookingFacility?.name || 'Maternity Hospital'} ({bookingFacility?.city || 'Bengaluru'})
                  </span>
                </div>
              </div>
            </div>

            {/* Clinical Scope Notice */}
            <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/20 text-[11px] text-[#243B5A] space-y-1">
              <strong>Specialist Antenatal Care:</strong>
              <p className="text-[#556980]">
                Provides comprehensive antenatal reviews, gestational age assessment, anomaly scan evaluation, and high-risk pregnancy management under hospital clinical safety protocols.
              </p>
            </div>

            {/* Action Footer */}
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedDoctorForDetails(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setBookingDoctorStaffId(selectedDoctorForDetails.id);
                  loadDoctorsAndSlotsForBooking(bookingFacilityId, bookingDate, selectedDoctorForDetails.id);
                  setSelectedDoctorForDetails(null);
                }}
                className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Select {selectedDoctorForDetails.fullName}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1.2: PRINTABLE APPOINTMENT SLIP MODAL
         ========================================================================= */}
      {printSlipAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] space-y-5 max-h-[92vh] overflow-y-auto">
            {/* Header controls (hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5] no-print">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">Appointment Confirmation Slip</h3>
                  <p className="text-xs text-[#525666]">Official clinical appointment pass for hospital reception</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSlipAppt(null)}
                  className="text-[#525666] hover:text-[#243B5A] p-1.5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* PRINTABLE SLIP CONTENT */}
            <div id="appointment-print-slip" className="p-6 sm:p-7 rounded-2xl bg-white border-2 border-[#243B5A] space-y-5 text-[#243B5A]">
              {/* Slip Header */}
              <div className="flex items-start justify-between border-b-2 border-[#243B5A] pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#A84F70]">
                    Maternity Healthcare Network
                  </span>
                  <h2 className="font-serif text-xl font-bold text-[#243B5A] mt-0.5">
                    {printSlipAppt.hospitalName}
                  </h2>
                  <p className="text-xs text-[#556980] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#A84F70]" />
                    <span>{printSlipAppt.hospitalAddress || printSlipAppt.hospitalCity || 'Hospital Campus OPD Wing'}</span>
                  </p>
                  <p className="text-[11px] text-[#525666] mt-0.5">
                    Emergency Desk: {printSlipAppt.hospitalEmergencyPhone || '108'} • Helpdesk: {printSlipAppt.hospitalPhone || '+91-80-4567-8900'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs uppercase tracking-wide">
                    {printSlipAppt.status}
                  </span>
                  <div className="mt-2 font-mono text-xs font-bold text-[#243B5A]">
                    SLIP REF: #{printSlipAppt.id ? printSlipAppt.id.slice(0, 8).toUpperCase() : 'CONFIRMED'}
                  </div>
                  <div className="text-[10px] text-[#525666]">
                    Issued: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </div>
                </div>
              </div>

              {/* Patient & Gestational Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E9E4E5] text-xs">
                <div>
                  <span className="text-[10px] text-[#525666] uppercase block font-semibold">Patient Name</span>
                  <span className="font-bold text-[#243B5A]">{printSlipAppt.patientName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#525666] uppercase block font-semibold">Gestational Week</span>
                  <span className="font-bold text-[#243B5A]">
                    {printSlipAppt.gestationalWeeks ? `Week ${printSlipAppt.gestationalWeeks}` : 'Recorded on file'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#525666] uppercase block font-semibold">Trimester</span>
                  <span className="font-bold text-[#243B5A]">{printSlipAppt.trimester || 'Current'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#525666] uppercase block font-semibold">Contact</span>
                  <span className="font-mono text-[#243B5A]">{printSlipAppt.patientPhone || 'On file'}</span>
                </div>
              </div>

              {/* Appointment Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Attending Specialist</span>
                    <span className="font-serif text-sm font-bold text-[#243B5A] block">{printSlipAppt.doctorName}</span>
                    <span className="text-xs text-[#A84F70] font-semibold">{printSlipAppt.doctorSpecialization}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Consultation Type</span>
                    <span className="font-medium text-[#243B5A] block">{printSlipAppt.visitType}</span>
                    <span className="text-[11px] text-[#525666]">{printSlipAppt.purpose}</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Scheduled Date & Time</span>
                    <span className="text-sm font-bold text-[#243B5A] block">
                      {printSlipAppt.appointmentDate} at {printSlipAppt.appointmentTime}
                    </span>
                    <span className="text-[11px] text-[#525666]">Please report 15 mins prior</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">OPD Room / Counter</span>
                    <span className="font-bold text-[#243B5A] block">
                      {printSlipAppt.roomNumber ? `Room ${printSlipAppt.roomNumber}` : 'To be assigned at reception'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Clinical Checklist & Instructions */}
              <div className="p-4 rounded-xl bg-[#FFFBF7] border border-[#F3D7B5] text-xs space-y-1.5 text-[#243B5A]">
                <h4 className="font-bold text-xs flex items-center gap-1.5 text-[#B45309]">
                  <CheckCircle2 className="w-4 h-4 text-[#B45309]" />
                  <span>Maternity OPD Checklist & Instructions for Patient</span>
                </h4>
                <ul className="text-[11px] text-[#78350F] space-y-1 list-disc list-inside">
                  <li><strong>Report Time:</strong> Arrive 15 minutes before your scheduled slot for blood pressure and weight vitals check.</li>
                  <li><strong>Required Documents:</strong> Present this slip, valid Government Photo ID, and previous Antenatal scan folder.</li>
                  <li><strong>Prescriptions:</strong> Bring all ongoing prenatal vitamin, iron, and calcium supplements for doctor review.</li>
                  <li><strong>Ultrasound Scans:</strong> If having an anomaly or growth scan, drink 2-3 glasses of water 1 hour prior unless advised otherwise.</li>
                </ul>
              </div>

              {/* Verification Barcode & Footer */}
              <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between text-[10px] text-[#525666]">
                <div className="space-y-0.5">
                  <span className="font-mono font-bold tracking-widest text-[#243B5A]">
                    * {printSlipAppt.id ? printSlipAppt.id.replace(/-/g, '').slice(0, 16).toUpperCase() : 'CAREERBRIDGE-PASS'} *
                  </span>
                  <p>CareerBridge Antenatal Integrated Network • Validated at Hospital Registration Desk</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[#243B5A] block">Official Reception Pass</span>
                  <span>Signature / Stamp on Arrival</span>
                </div>
              </div>
            </div>

            {/* Screen action footer */}
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E9E4E5] no-print">
              <button
                type="button"
                onClick={() => setPrintSlipAppt(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Pass</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Print CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #appointment-print-slip,
          #appointment-print-slip *,
          #scan-report-print-view,
          #scan-report-print-view * {
            visibility: visible !important;
          }
          #appointment-print-slip,
          #scan-report-print-view {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 24px !important;
            background: white !important;
            border: 2px solid #243B5A !important;
            border-radius: 8px !important;
            z-index: 9999999 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* =========================================================================
          MODAL 2: CANCEL CONFIRMATION MODAL
         ========================================================================= */}
      {cancelTargetAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-base font-bold text-[#243B5A]">Cancel Appointment?</h3>
                <p className="text-xs text-[#525666]">Please confirm if you want to cancel this visit.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs space-y-1.5 text-[#243B5A]">
              <div><strong>Hospital:</strong> {cancelTargetAppt.hospitalName}</div>
              <div><strong>Doctor:</strong> {cancelTargetAppt.doctorName || 'Consultant Obstetrician'}</div>
              <div><strong>Date & Time:</strong> {cancelTargetAppt.appointmentDate} at {cancelTargetAppt.appointmentTime}</div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Reason for Cancellation (Optional)
              </label>
              <textarea
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g., Schedule conflict, feeling unwell, or doctor advised another date..."
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTargetAppt(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancellingSubmitting}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 flex items-center gap-1.5"
              >
                {cancellingSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{cancellingSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: RESCHEDULE MODAL
         ========================================================================= */}
      {rescheduleTargetAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">Reschedule Consultation</h3>
                <p className="text-xs text-[#525666]">{rescheduleTargetAppt.hospitalName}</p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTargetAppt(null)}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {rescheduleError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                {rescheduleError}
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/20 text-xs space-y-1 text-[#243B5A]">
              <div><strong>Current Appointment:</strong> {rescheduleTargetAppt.appointmentDate} at {rescheduleTargetAppt.appointmentTime}</div>
              <div><strong>Doctor:</strong> {rescheduleTargetAppt.doctorName || 'Consultant Obstetrician'}</div>
            </div>

            <form onSubmit={handleConfirmReschedule} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Select New Date *</label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  min={new Date().toLocaleDateString('en-CA')}
                  onChange={(e) => handleRescheduleDateChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-[#243B5A]">
                    Select New Time Slot *
                  </label>
                  {loadingRescheduleSlots && (
                    <span className="text-[10px] text-[#A84F70] flex items-center gap-1 font-semibold">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Loading slots...</span>
                    </span>
                  )}
                </div>
                {rescheduleSlots.filter((s) => s.available).length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    No available time slots remain for this date. Please pick a future date.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {rescheduleSlots
                      .filter((slot) => slot.available)
                      .map((slot) => (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => setRescheduleTime(slot.time)}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                            rescheduleTime === slot.time
                              ? 'bg-[#243B5A] text-white border-[#243B5A] shadow-xs'
                              : 'bg-[#FFFCFA] text-[#243B5A] border-[#E9E4E5] hover:border-[#A84F70]'
                          }`}
                        >
                          {slot.time}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Rescheduling Reason / Note (Optional)</label>
                <input
                  type="text"
                  value={rescheduleNotes}
                  onChange={(e) => setRescheduleNotes(e.target.value)}
                  placeholder="e.g., Requested new time due to obstetric checkup reschedule"
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTargetAppt(null)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rescheduleSubmitting || !rescheduleTime}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50 flex items-center gap-1.5"
                >
                  {rescheduleSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{rescheduleSubmitting ? 'Submitting...' : 'Submit Reschedule Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: DETAILED CLINICAL SCAN REPORT MODAL (VIEW, PRINT & DOWNLOAD)
         ========================================================================= */}
      {selectedScanForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-3xl bg-white rounded-3xl p-5 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[92vh] overflow-y-auto">
            {/* Modal Screen Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5] no-print">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">Clinical Ultrasound Diagnostic Report</h3>
                  <p className="text-xs text-[#525666]">Official obstetrics and fetal medicine examination record</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadScanSummary(selectedScanForDetails)}
                  className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] hover:bg-[#FFFCFA] text-xs font-bold text-[#243B5A] flex items-center gap-1 transition-colors"
                  title="Download report summary"
                >
                  <Download className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold flex items-center gap-1 shadow-xs transition-colors"
                  title="Print official report"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedScanForDetails(null)}
                  className="text-[#525666] hover:text-[#243B5A] p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* PRINTABLE REPORT VIEW */}
            <div id="scan-report-print-view" className="space-y-5 text-[#243B5A]">
              {/* Report Header */}
              <div className="border-b-2 border-[#243B5A] pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#A84F70]">
                    Department of Fetal Medicine & Diagnostic Imaging
                  </span>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A] mt-0.5">
                    {selectedScanForDetails.hospitalName || 'Cloudnine Care Maternity Center'}
                  </h2>
                  <p className="text-xs text-[#525666] mt-0.5">
                    {selectedScanForDetails.department || 'Ultrasound & Antenatal Screening Unit'}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs uppercase tracking-wide">
                    {selectedScanForDetails.scanStatus?.replace(/_/g, ' ') || 'CLEARED NORMAL'}
                  </span>
                  <div className="mt-1.5 font-mono text-xs font-bold text-[#243B5A]">
                    REPORT REF: #{selectedScanForDetails.id ? selectedScanForDetails.id.slice(0, 8).toUpperCase() : 'SCAN-REF'}
                  </div>
                  <div className="text-[10px] text-[#525666]">
                    Exam Date: {selectedScanForDetails.scanDate || 'Not specified'}
                  </div>
                </div>
              </div>

              {/* Patient & Exam Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#525666] block">Patient Name</span>
                  <span className="font-bold text-[#243B5A]">{user?.profile?.fullName || 'Ananya Rao'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#525666] block">Gestational Age</span>
                  <span className="font-bold text-[#A84F70]">Week {selectedScanForDetails.gestationalWeek || 20}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#525666] block">Reporting Doctor</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedScanForDetails.radiologistName || 'Attending Radiologist'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#525666] block">Scan Procedure</span>
                  <span className="font-semibold text-[#243B5A]">
                    {selectedScanForDetails.scanType?.replace(/_/g, ' ') || 'Level II Ultrasound'}
                  </span>
                </div>
              </div>

              {/* Indication & Clinical Impression */}
              <div className="space-y-3">
                {selectedScanForDetails.indication && (
                  <div className="text-xs">
                    <span className="font-bold text-[#525666] uppercase text-[10px] block mb-0.5">Clinical Indication:</span>
                    <p className="text-[#243B5A] bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E9E4E5]">
                      {selectedScanForDetails.indication}
                    </p>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 text-xs space-y-1.5">
                  <h4 className="font-bold text-teal-950 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-teal-700" />
                    <span>Clinical Impression & Summary</span>
                  </h4>
                  <p className="text-[12px] text-teal-900 leading-relaxed font-medium">
                    {selectedScanForDetails.impression || 'Single active intrauterine fetus with normal biometric development.'}
                  </p>
                </div>
              </div>

              {/* Fetal Biometric Parameters Table */}
              {Array.isArray(selectedScanForDetails.biometrics) && selectedScanForDetails.biometrics.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-serif text-sm font-bold text-[#243B5A] flex items-center gap-1.5">
                    <span>Fetal Biometric Measurements</span>
                  </h4>
                  <div className="overflow-x-auto border border-[#E9E4E5] rounded-2xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#FFFCFA] text-[#525666] border-b border-[#E9E4E5] text-[10px] uppercase font-bold">
                        <tr>
                          <th className="p-2.5">Biometric Parameter</th>
                          <th className="p-2.5">Measured Value</th>
                          <th className="p-2.5">Growth Percentile</th>
                          <th className="p-2.5">Equivalent Age</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E9E4E5]">
                        {selectedScanForDetails.biometrics.map((bio: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="p-2.5 font-bold text-[#243B5A]">{bio.parameter || bio.name}</td>
                            <td className="p-2.5 font-mono text-[#A84F70] font-semibold">{bio.value}</td>
                            <td className="p-2.5 text-[#525666]">{bio.percentile || 'Normal'}</td>
                            <td className="p-2.5 text-[#243B5A]">{bio.gestationalAge || 'Concordant'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Anatomical Organ System Survey */}
              {Array.isArray(selectedScanForDetails.organSystemEvaluations) &&
                selectedScanForDetails.organSystemEvaluations.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-serif text-sm font-bold text-[#243B5A]">
                      Anatomical Organ Survey & Fetal Anatomy
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedScanForDetails.organSystemEvaluations.map((org: any, idx: number) => (
                        <div key={idx} className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#243B5A]">{org.system}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {org.status || 'NORMAL'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#525666] leading-relaxed">{org.details || 'Visualized clear'}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Maternal-Fetal Environmental Profile */}
              {(selectedScanForDetails.presentation ||
                selectedScanForDetails.placentaLocation ||
                selectedScanForDetails.amnioticFluidAFI ||
                selectedScanForDetails.fetalCount) && (
                <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2 text-xs">
                  <h4 className="font-bold text-[#243B5A] text-xs uppercase tracking-wide">
                    Maternal-Fetal Environmental Profile
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-[#525666] block">Fetus Count</span>
                      <span className="font-bold text-[#243B5A]">{selectedScanForDetails.fetalCount || 'Single live fetus'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#525666] block">Presentation</span>
                      <span className="font-bold text-[#243B5A]">{selectedScanForDetails.presentation || 'Cephalic'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#525666] block">Placenta Site</span>
                      <span className="font-bold text-[#243B5A]">{selectedScanForDetails.placentaLocation || 'Posterior High'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#525666] block">Amniotic Fluid (AFI)</span>
                      <span className="font-bold text-[#243B5A]">{selectedScanForDetails.amnioticFluidAFI || 'Adequate (Normal)'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Recommendations */}
              {Array.isArray(selectedScanForDetails.recommendations) &&
                selectedScanForDetails.recommendations.length > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5 text-amber-950">
                    <h4 className="font-bold flex items-center gap-1.5 text-amber-900">
                      <Info className="w-4 h-4 text-amber-700" />
                      <span>Clinical Recommendations & Follow-Up</span>
                    </h4>
                    <ul className="text-[11px] space-y-1 list-disc list-inside text-amber-900 leading-relaxed">
                      {selectedScanForDetails.recommendations.map((rec: any, idx: number) => (
                        <li key={idx}>{typeof rec === 'string' ? rec : rec.recommendation || JSON.stringify(rec)}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Official Seal / Disclaimer */}
              <div className="pt-3 border-t border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-[#525666]">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Electronic diagnostic examination record • CareerBridge Healthcare Network (Patient Reference Export).</span>
                </div>
                <div className="text-left sm:text-right font-mono font-semibold">
                  Electronically Signed by: {selectedScanForDetails.radiologistName || 'Attending Radiologist'}
                </div>
              </div>
            </div>

            {/* Modal Screen Footer Actions */}
            <div className="pt-3 border-t border-[#E9E4E5] flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setSelectedScanForDetails(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA]"
              >
                Close Report
              </button>
              <button
                type="button"
                onClick={() => downloadScanSummary(selectedScanForDetails)}
                className="px-4 py-2 rounded-xl border border-[#243B5A] text-[#243B5A] text-xs font-bold hover:bg-[#F8E8ED] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Download Report</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Official Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 5: DETAILED CLINICAL NOTE MODAL (COMPLETE OBSERVATIONS & PLAN)
         ========================================================================= */}
      {selectedClinicalNoteForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-5 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">
                    {selectedClinicalNoteForDetails.title || 'Clinical Antenatal Consultation Note'}
                  </h3>
                  <p className="text-xs text-[#525666]">
                    {selectedClinicalNoteForDetails.recordType?.replace(/_/g, ' ') || 'Antenatal Visit Note'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClinicalNoteForDetails(null)}
                className="text-[#525666] hover:text-[#243B5A] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Doctor, Hospital & Date Info */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs">
              <div>
                <span className="text-[10px] text-[#525666] uppercase font-bold block">Patient Name</span>
                <span className="font-bold text-[#243B5A]">{user?.profile?.fullName || 'Ananya Rao'}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#525666] uppercase font-bold block">Attending Doctor</span>
                <span className="font-bold text-[#243B5A]">
                  {selectedClinicalNoteForDetails.authorName || 'Attending Obstetrician'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#525666] uppercase font-bold block">Hospital</span>
                <span className="font-semibold text-[#243B5A]">
                  {selectedClinicalNoteForDetails.hospitalName || 'Maternity Center'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#525666] uppercase font-bold block">Consultation Date</span>
                <span className="font-semibold text-[#A84F70]">
                  {selectedClinicalNoteForDetails.recordedDate || 'Recent'}
                </span>
              </div>
            </div>

            {/* Chief Complaints / Consultation Summary */}
            {selectedClinicalNoteForDetails.summary && (
              <div className="p-4 rounded-2xl bg-[#F8E8ED]/30 border border-[#F8E8ED] text-xs space-y-1">
                <span className="font-bold text-[#A84F70] uppercase text-[10px] block">
                  Consultation Summary & Chief Findings
                </span>
                <p className="text-[#243B5A] leading-relaxed font-medium">
                  {selectedClinicalNoteForDetails.summary}
                </p>
              </div>
            )}

            {/* Observations & Physical Exam */}
            {selectedClinicalNoteForDetails.observations && (
              <div className="space-y-1.5 text-xs">
                <span className="font-bold text-[#243B5A] block uppercase text-[10px]">
                  Clinical Observations & Physical Examination Findings
                </span>
                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A] leading-relaxed whitespace-pre-line">
                  {selectedClinicalNoteForDetails.observations}
                </div>
              </div>
            )}

            {/* Recommendations & Follow-up */}
            {selectedClinicalNoteForDetails.recommendations && (
              <div className="space-y-1.5 text-xs">
                <span className="font-bold text-emerald-900 block uppercase text-[10px]">
                  Doctor's Recommendations & Follow-Up Care Plan
                </span>
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-emerald-950 leading-relaxed whitespace-pre-line">
                  {selectedClinicalNoteForDetails.recommendations}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="pt-3 border-t border-[#E9E4E5] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedClinicalNoteForDetails(null)}
                className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-colors"
              >
                Close Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 8: MESSAGE AUDIT & DETAILS MODAL
         ========================================================================= */}
      {selectedMessageForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center font-bold">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-[#243B5A]">
                    Message Audit Details
                  </h3>
                  <p className="text-[11px] text-[#525666]">
                    Ref #{selectedMessageForDetails.id ? selectedMessageForDetails.id.slice(0, 10).toUpperCase() : 'CARE-MSG'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessageForDetails(null)}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Sender</span>
                <span className="font-bold text-[#243B5A] mt-0.5 block">
                  {selectedMessageForDetails.senderType === 'PATIENT' ? 'You (Expectant Mother)' : selectedMessageForDetails.senderName}
                </span>
                <span className="text-[10px] text-[#525666]">
                  {selectedMessageForDetails.senderType === 'PATIENT' ? 'Patient Portal' : 'Hospital Care Desk'}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Timestamp</span>
                <span className="font-bold text-[#243B5A] mt-0.5 block">
                  {new Date(selectedMessageForDetails.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                <span className="text-[10px] text-[#525666]">
                  {new Date(selectedMessageForDetails.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Delivery Status</span>
                <span className="font-bold text-[#243B5A] mt-0.5 block">
                  {selectedMessageForDetails.status || 'DELIVERED'}
                </span>
                <span className="text-[10px] text-[#525666]">
                  {selectedMessageForDetails.readAt ? `Read on ${new Date(selectedMessageForDetails.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Delivered to recipient'}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
                <span className="text-[10px] text-[#525666] uppercase tracking-wider block font-bold">Acknowledgement</span>
                <span className="font-bold text-[#243B5A] mt-0.5 block">
                  {selectedMessageForDetails.isAcknowledged ? 'Acknowledged' : 'Pending'}
                </span>
                <span className="text-[10px] text-[#525666]">
                  {selectedMessageForDetails.acknowledgedAt
                    ? new Date(selectedMessageForDetails.acknowledgedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                    : 'Awaiting formal receipt'}
                </span>
              </div>
            </div>

            {/* Quoted Message (if reply) */}
            {selectedMessageForDetails.replyToMessageId && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="font-bold text-[10px] text-slate-500 uppercase block mb-1">
                  In Reply to Message #{selectedMessageForDetails.replyToMessageId.slice(0, 8)}
                </span>
                {(() => {
                  const parentMsg = hospitalMessages.find((x) => x.id === selectedMessageForDetails.replyToMessageId);
                  return (
                    <p className="italic text-[11px] leading-relaxed">
                      "{parentMsg ? parentMsg.messageText : 'Earlier message in thread'}"
                    </p>
                  );
                })()}
              </div>
            )}

            {/* Full Message Text */}
            <div className="space-y-1.5 text-xs">
              <span className="font-bold text-[#243B5A] uppercase text-[10px] block">
                Message Content
              </span>
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A] leading-relaxed whitespace-pre-line font-medium">
                {selectedMessageForDetails.messageText}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {selectedMessageForDetails.senderType === 'HOSPITAL' && !selectedMessageForDetails.isAcknowledged && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleAcknowledgeMessage(selectedMessageForDetails);
                      setSelectedMessageForDetails(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs border border-amber-300 flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-700" />
                    <span>Acknowledge Receipt</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setReplyingToMessage(selectedMessageForDetails);
                    setSelectedMessageForDetails(null);
                    const el = document.getElementById('patient-message-input');
                    if (el) el.focus();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <CornerUpLeft className="w-3.5 h-3.5" />
                  <span>Reply to this Message</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMessageForDetails(null)}
                className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-[#243B5A] hover:bg-slate-50 text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: HOSPITAL TRANSFER (ONE PATIENT, ONE HOSPITAL REASSIGNMENT)
         ========================================================================= */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Transfer Hospital Care
                </h3>
                <p className="text-xs text-[#525666]">
                  One Patient, One Assigned Hospital Policy
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowTransferModal(false);
                  setTransferError(null);
                }}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Controlled Maternity Care Transfer</span>
              </p>
              <p>
                You are currently assigned to <strong>{maternalPatient?.assignedHospitalName || 'your current hospital'}</strong>. Submitting a transfer request notifies the destination hospital administrator for approval — your existing hospital care remains active until approved.
              </p>
            </div>

            <form onSubmit={handleExecuteTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Target Maternity Hospital <span className="text-rose-500">*</span>
                </label>
                <select
                  value={transferTargetHospitalId}
                  onChange={(e) => setTransferTargetHospitalId(e.target.value)}
                  className="w-full p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
                  required
                >
                  <option value="">Select target hospital facility...</option>
                  {facilities
                    .filter((f) => f.id !== maternalPatient?.assignedHospitalId)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.location || f.city})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Reason for Transfer <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={transferReason}
                  onChange={(e) => {
                    setTransferReason(e.target.value);
                    if (transferError) setTransferError(null);
                  }}
                  placeholder="Required: e.g., Relocation to another city, closer to home, specialist recommendation..."
                  rows={2}
                  required
                  minLength={5}
                  className="w-full p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] focus:outline-none focus:border-[#A84F70] resize-none"
                />
                <p className="text-[11px] text-[#525666] mt-1">
                  Minimum 5 characters. Shared with the receiving hospital administrator for transfer approval.
                </p>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#F8E8ED]/40 border border-[#A84F70]/20 cursor-pointer text-xs text-[#243B5A]">
                <input
                  type="checkbox"
                  checked={transferConfirm}
                  onChange={(e) => setTransferConfirm(e.target.checked)}
                  className="mt-0.5 rounded text-[#A84F70] focus:ring-[#A84F70]"
                  required
                />
                <span>
                  I understand this submits a transfer request for approval by the selected hospital, and my care at {maternalPatient?.assignedHospitalName || 'my current hospital'} will remain active until approved.
                </span>
              </label>

              {transferError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {transferError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="px-4 py-2.5 rounded-2xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:text-[#243B5A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferSubmitting || !transferTargetHospitalId || !transferConfirm || transferReason.trim().length < 5}
                  className="px-5 py-2.5 rounded-2xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold disabled:opacity-50 flex items-center gap-2 shadow-xs transition-colors"
                >
                  {transferSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
                  <span>Submit Transfer Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: HOSPITAL TRANSFER HISTORY AUDIT LOG
         ========================================================================= */}
      {showTransferHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[#0F766E]" />
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    Hospital Care Transfer Log
                  </h3>
                  <p className="text-xs text-[#525666]">
                    Historical audit trail of hospital facility assignments
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferHistoryModal(false)}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingTransferHistory ? (
              <div className="py-12 text-center space-y-2">
                <Loader2 className="w-6 h-6 animate-spin text-[#0F766E] mx-auto" />
                <p className="text-xs text-[#525666]">Loading transfer history...</p>
              </div>
            ) : transferHistory.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
                <h4 className="font-bold text-sm text-[#243B5A]">Primary Assignment Active</h4>
                <p className="text-xs text-[#525666] max-w-sm mx-auto">
                  You are registered with <strong>{maternalPatient?.assignedHospitalName || 'your hospital'}</strong>. No previous hospital transfers have been recorded for your account.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {transferHistory.map((log) => (
                  <div key={log.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[#525666]">
                      <span className="font-mono text-[11px] font-semibold">
                        {new Date(log.transferredAt).toLocaleString()}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                        AUDIT VERIFIED
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#243B5A]">
                      <span>{log.fromHospitalName}</span>
                      <ArrowRightLeft className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span className="text-[#0F766E]">{log.toHospitalName}</span>
                    </div>
                    {log.transferReason && (
                      <p className="text-[#525666] text-xs">
                        Reason: <span className="text-[#243B5A] italic">{log.transferReason}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#E9E4E5] flex justify-end">
              <button
                type="button"
                onClick={() => setShowTransferHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: HOSPITAL REGISTRATION (ONBOARDING PRIOR TO APPOINTMENTS)
         ========================================================================= */}
      {showRegisterHospitalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#E9E4E5] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    Hospital Registration
                  </h3>
                  <p className="text-xs text-[#525666]">
                    Select one accredited hospital to oversee your maternity care
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRegisterHospitalModal(false);
                  setRegisterError(null);
                }}
                className="text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 text-xs text-teal-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-teal-800">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                <span>One-Patient, One-Hospital Policy</span>
              </p>
              <p>
                You must be verified and registered with only one hospital facility at a time. Once hospital staff verify your registration request, you can book appointments, message the attending care team, and view hospital prescriptions.
              </p>
            </div>

            <form onSubmit={handleExecuteRegistration} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Choose Maternity Hospital <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {facilities.map((f) => {
                    const isSelected = registerHospitalId === f.id;
                    return (
                      <div
                        key={f.id}
                        onClick={() => setRegisterHospitalId(f.id)}
                        className={`p-3.5 rounded-2xl border text-xs cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[#0F766E] bg-teal-50/50 ring-2 ring-[#0F766E]/20'
                            : 'border-[#E9E4E5] hover:border-[#243B5A]/40 bg-[#FFFCFA]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#243B5A] text-sm">{f.name}</p>
                            <p className="text-[#525666] text-xs">{f.location || f.city}</p>
                            <p className="text-[#0F766E] font-medium text-[11px] mt-0.5">
                              {f.specialties || 'Maternal & Fetal Medicine, Obstetrics'}
                            </p>
                          </div>
                          <div className="text-right">
                            {f.rating && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-200">
                                ★ {f.rating}
                              </span>
                            )}
                            {f.phone && <p className="text-[10px] text-[#525666] mt-1">{f.phone}</p>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Registration Notes / Healthcare Preferences
                </label>
                <textarea
                  value={registerNotes}
                  onChange={(e) => setRegisterNotes(e.target.value)}
                  placeholder="e.g. Seeking primary obstetrician consultation, first trimester checkup, high-risk pregnancy screening..."
                  rows={2}
                  className="w-full p-3 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] focus:outline-none focus:border-[#0F766E] resize-none"
                />
              </div>

              {registerError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {registerError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E9E4E5]">
                <button
                  type="button"
                  onClick={() => setShowRegisterHospitalModal(false)}
                  className="px-4 py-2.5 rounded-2xl border border-[#E9E4E5] text-xs font-bold text-[#525666] hover:text-[#243B5A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={registerSubmitting || !registerHospitalId}
                  className="px-5 py-2.5 rounded-2xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold disabled:opacity-50 flex items-center gap-2 shadow-xs transition-colors"
                >
                  {registerSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Building2 className="w-4 h-4" />}
                  <span>Submit Registration Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
