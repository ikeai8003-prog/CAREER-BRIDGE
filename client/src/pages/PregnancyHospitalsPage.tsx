import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Building2,
  Calendar,
  Clock,
  User,
  Phone,
  PhoneCall,
  MapPin,
  MessageSquare,
  Send,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  FileText,
  Pill,
  Utensils,
  ArrowRightLeft,
  X,
  Search,
  ShieldCheck,
  Loader2,
  ChevronRight,
  Info,
} from 'lucide-react';
import { HospitalSuggestionsSection } from '../components/healthcare/HospitalSuggestionsSection';

interface PregnancyHospitalsPageProps {
  onNavigate: (tab: string) => void;
}

export const PregnancyHospitalsPage: React.FC<PregnancyHospitalsPageProps> = ({
  onNavigate,
}) => {
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'messages' | 'appointments' | 'records'>('overview');

  // Voluntary Transfer State
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferStep, setTransferStep] = useState<1 | 2 | 3>(1);
  const [availableHospitals, setAvailableHospitals] = useState<any[]>([]);
  const [selectedTargetHospital, setSelectedTargetHospital] = useState<any | null>(null);
  const [transferReason, setTransferReason] = useState('Relocation to new residential area');
  const [transferNotes, setTransferNotes] = useState('');
  const [consentMedicalRecords, setConsentMedicalRecords] = useState(true);
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const [transferMsg, setTransferMsg] = useState<string | null>(null);
  const [transferSearch, setTransferSearch] = useState('');

  // Messaging State
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [messageText, setMessageText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [showAttachmentInput, setShowAttachmentInput] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  const loadRegisteredHospital = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getPatientRegisteredHospital();
      setData(res);

      // Load conversations
      const convRes = await api.getPatientConversations();
      setConversations(convRes.conversations || []);
      if (convRes.conversations && convRes.conversations.length > 0 && !selectedConversation) {
        setSelectedConversation(convRes.conversations[0]);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load registered hospital profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegisteredHospital();
  }, []);

  // Poll / load messages for selected conversation
  useEffect(() => {
    if (!selectedConversation) return;
    const fetchMsgs = async () => {
      try {
        const res = await api.getPatientMessages({
          hospitalId: selectedConversation.hospitalId,
          recipientUserId: selectedConversation.recipientUserId,
          recipientType: selectedConversation.type,
        });
        setMessages(res.messages || []);
      } catch (err) {
        console.error('Failed to load messages for conversation:', err);
      }
    };
    fetchMsgs();
    const interval = setInterval(fetchMsgs, 8000);
    return () => clearInterval(interval);
  }, [selectedConversation]);

  // Open transfer modal & fetch available hospitals
  const handleOpenTransfer = async () => {
    setShowTransferModal(true);
    setTransferStep(1);
    setSelectedTargetHospital(null);
    setTransferMsg(null);
    try {
      const res = await api.getHealthcareFacilities();
      // Exclude currently registered hospital
      const currId = data?.hospitalId;
      const list = (res.facilities || []).filter((h: any) => h.id !== currId);
      setAvailableHospitals(list);
    } catch (err: any) {
      setTransferMsg('Failed to fetch available hospitals: ' + err?.message);
    }
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetHospital) return;
    setSubmittingTransfer(true);
    setTransferMsg(null);
    try {
      const fullReason = transferNotes ? `${transferReason}: ${transferNotes}` : transferReason;
      await api.createHospitalTransferRequest({
        toHospitalId: selectedTargetHospital.id,
        transferReason: fullReason,
        medicalRecordConsent: consentMedicalRecords,
      });
      setShowTransferModal(false);
      await loadRegisteredHospital();
    } catch (err: any) {
      setTransferMsg(err?.message || 'Failed to submit hospital transfer request.');
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const handleCancelTransfer = async (reqId: string) => {
    if (!window.confirm('Are you sure you want to cancel this pending hospital transfer request?')) return;
    try {
      await api.cancelPatientTransferRequest(reqId);
      await loadRegisteredHospital();
    } catch (err: any) {
      alert(err?.message || 'Unable to cancel transfer request.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedConversation) return;
    setSendingMsg(true);
    try {
      await api.sendPatientMessage({
        hospitalId: selectedConversation.hospitalId,
        recipientUserId: selectedConversation.recipientUserId,
        recipientName: selectedConversation.recipientName,
        recipientType: selectedConversation.type,
        messageText: messageText.trim(),
        attachmentUrl: attachmentUrl.trim() || undefined,
        attachmentName: attachmentName.trim() || undefined,
      });
      setMessageText('');
      setAttachmentName('');
      setAttachmentUrl('');
      setShowAttachmentInput(false);
      // Reload message thread
      const res = await api.getPatientMessages({
        hospitalId: selectedConversation.hospitalId,
        recipientUserId: selectedConversation.recipientUserId,
        recipientType: selectedConversation.type,
      });
      setMessages(res.messages || []);
    } catch (err: any) {
      alert(err?.message || 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#525666]">
        <Loader2 className="w-8 h-8 animate-spin text-[#243B5A] mx-auto mb-3" />
        <p>Loading your registered hospital and care records...</p>
      </div>
    );
  }

  // If patient has NO registered hospital yet, provide guided selection
  if (!data?.registered) {
    return (
      <div className="space-y-6 animate-fade-in pb-12">
        <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Primary Hospital Registration</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Select Your Primary Maternity Hospital
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              You do not have an active registered hospital yet. Registering with an accredited hospital connects your antenatal visits, prescriptions, scan reports, and obstetrician team.
            </p>
          </div>
        </div>

        <HospitalSuggestionsSection
          onHospitalSelected={() => {
            loadRegisteredHospital();
          }}
        />
      </div>
    );
  }

  const {
    hospital,
    assignedDoctors = [],
    upcomingAppointments = [],
    activeMedications = [],
    dietPlans = [],
    clinicalNotes = [],
    scanReports = [],
    activeTransferRequest,
  } = data;

  const currentHospital = hospital || {
    name: data.hospitalName || 'Primary Registered Hospital',
    location: 'Central Medical Campus',
    city: 'Hyderabad',
    phone: '+91 40 2345 6789',
    emergencyPhone: '108',
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Hero Header: Registered Hospital Info */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Your Active Registered Hospital</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {currentHospital.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#E8F0F8]">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {currentHospital.location}, {currentHospital.city || ''}
              </span>
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                {currentHospital.phone || 'Front Desk: +91 40 2345 6789'}
              </span>
              <span className="flex items-center gap-1.5 font-bold text-[#F8E8ED]">
                <PhoneCall className="w-3.5 h-3.5 text-rose-300" />
                Emergency: {currentHospital.emergencyPhone || '108'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenTransfer}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all shadow-md"
            >
              <ArrowRightLeft className="w-4 h-4 text-[#A84F70]" />
              <span>Request Hospital Transfer</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pregnancy-wellness')}
              className="px-4 py-2.5 rounded-xl bg-white/20 text-white font-bold text-xs hover:bg-white/30 backdrop-blur-sm transition-all"
            >
              Nutrition & Wellness
            </button>
          </div>
        </div>
      </div>

      {/* Pending Hospital Transfer Banner */}
      {activeTransferRequest && (
        <div className="p-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-amber-900">
                  Voluntary Transfer Request Pending Administrative Review
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[10px] font-bold uppercase">
                  Pending Approval
                </span>
              </div>
              <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                You requested a transfer to <strong>{activeTransferRequest.toHospitalName}</strong> on{' '}
                {activeTransferRequest.requestedAt ? new Date(activeTransferRequest.requestedAt).toLocaleDateString() : 'recent date'}.
                Your medical care, upcoming appointments, and prescriptions remain active with{' '}
                <strong>{activeTransferRequest.fromHospitalName}</strong> until reviewed and approved.
              </p>
              {activeTransferRequest.transferReason && (
                <p className="text-[11px] text-amber-700 mt-1 italic">
                  Reason provided: "{activeTransferRequest.transferReason}"
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCancelTransfer(activeTransferRequest.id)}
            className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100 transition-colors shrink-0"
          >
            Cancel Request
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E9E4E5] pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${activeTab === 'overview'
              ? 'bg-[#243B5A] text-white shadow-2xs'
              : 'bg-white text-[#525666] hover:text-[#243B5A]'
            }`}
        >
          Care Overview & Assigned Doctors
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('messages')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${activeTab === 'messages'
              ? 'bg-[#243B5A] text-white shadow-2xs'
              : 'bg-white text-[#525666] hover:text-[#243B5A]'
            }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Care Communication</span>
          {conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0) > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#A84F70] text-white text-[10px]">
              {conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0)}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('appointments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${activeTab === 'appointments'
              ? 'bg-[#243B5A] text-white shadow-2xs'
              : 'bg-white text-[#525666] hover:text-[#243B5A]'
            }`}
        >
          Appointments ({upcomingAppointments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('records')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${activeTab === 'records'
              ? 'bg-[#243B5A] text-white shadow-2xs'
              : 'bg-white text-[#525666] hover:text-[#243B5A]'
            }`}
        >
          Clinical Records & Scans ({clinicalNotes.length + scanReports.length})
        </button>
      </div>

      {/* TAB 1: OVERVIEW & ASSIGNED DOCTORS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Assigned Doctors */}
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
                  <User className="w-4 h-4 text-[#A84F70]" />
                  Assigned Obstetricians & Specialists
                </h2>
                <p className="text-xs text-[#525666] mt-0.5">
                  Verified medical practitioners overseeing your maternity milestones at {currentHospital.name}.
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {assignedDoctors.length > 0 ? `${assignedDoctors.length} Assigned` : 'Primary Care Team'}
              </span>
            </div>

            {assignedDoctors.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666] flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#243B5A]">Primary Hospital Obstetric Unit</div>
                  <p className="mt-0.5">Assigned to general maternal triage. Book an antenatal appointment to assign a personal lead obstetrician.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('appointments')}
                  className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white font-bold text-xs"
                >
                  Book Appointment
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {assignedDoctors.map((doc: any) => (
                  <div
                    key={doc.id || doc.staffId}
                    className="p-5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] hover:border-[#7696B8] transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-sm text-[#243B5A]">{doc.fullName}</h3>
                        <p className="text-xs text-[#A84F70] font-semibold">{doc.specialization || 'Obstetrician & Gynecologist'}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        Active Doctor
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-[#525666]">
                      {doc.qualification && <div>Qualification: {doc.qualification}</div>}
                      {doc.email && <div>Email: {doc.email}</div>}
                      {doc.phone && <div>Contact: {doc.phone}</div>}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const targetConv = conversations.find((c) => c.recipientUserId === doc.userId);
                        if (targetConv) {
                          setSelectedConversation(targetConv);
                        } else {
                          setSelectedConversation({
                            id: `doc-${doc.userId}`,
                            title: `Dr. ${doc.fullName}`,
                            type: 'DOCTOR',
                            hospitalId: currentHospital.id,
                            hospitalName: currentHospital.name,
                            recipientUserId: doc.userId,
                            recipientName: doc.fullName,
                            unreadCount: 0,
                          });
                        }
                        setActiveTab('messages');
                      }}
                      className="w-full py-2 rounded-xl bg-[#E8F0F8] text-[#243B5A] font-bold text-xs hover:bg-[#243B5A] hover:text-white transition-colors flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message Doctor</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-[11px] font-bold text-[#525666] uppercase">Active Prescriptions</div>
              <div className="text-2xl font-extrabold text-[#243B5A] mt-1">{activeMedications.length}</div>
              <p className="text-xs text-[#525666] mt-1">Prescribed vitamins & supplements</p>
              <button
                type="button"
                onClick={() => onNavigate('pregnancy-wellness')}
                className="mt-3 text-xs font-bold text-[#A84F70] hover:underline inline-flex items-center gap-1"
              >
                View Full Regimen <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-[11px] font-bold text-[#525666] uppercase">Upcoming Appointments</div>
              <div className="text-2xl font-extrabold text-[#243B5A] mt-1">{upcomingAppointments.length}</div>
              <p className="text-xs text-[#525666] mt-1">Scheduled antenatal consultations</p>
              <button
                type="button"
                onClick={() => setActiveTab('appointments')}
                className="mt-3 text-xs font-bold text-[#243B5A] hover:underline inline-flex items-center gap-1"
              >
                Manage Visits <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <div className="text-[11px] font-bold text-[#525666] uppercase">Dietary Plan</div>
              <div className="text-2xl font-extrabold text-[#0F766E] mt-1">{dietPlans.length > 0 ? 'Uploaded' : 'Baseline'}</div>
              <p className="text-xs text-[#525666] mt-1">Trimester meal recommendations</p>
              <button
                type="button"
                onClick={() => onNavigate('pregnancy-wellness')}
                className="mt-3 text-xs font-bold text-[#0F766E] hover:underline inline-flex items-center gap-1"
              >
                View Meal Plan <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MESSAGING INTERFACE */}
      {activeTab === 'messages' && (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[500px]">
          {/* Conversation List */}
          <div className="border-r border-[#E9E4E5] p-4 space-y-3 bg-[#FFFCFA]">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#525666]">Channels</h3>
            <div className="space-y-1.5">
              {/* Registered Hospital Conversation */}
              <button
                type="button"
                onClick={() => {
                  const hospConv = conversations.find((c) => c.type === 'HOSPITAL') || {
                    id: 'hosp-admin',
                    title: `${currentHospital.name} (Hospital Desk)`,
                    type: 'HOSPITAL',
                    hospitalId: currentHospital.id,
                    hospitalName: currentHospital.name,
                    unreadCount: 0,
                  };
                  setSelectedConversation(hospConv);
                }}
                className={`w-full p-3 rounded-2xl text-left transition-colors flex items-start justify-between gap-2 ${selectedConversation?.type === 'HOSPITAL'
                    ? 'bg-[#243B5A] text-white'
                    : 'bg-white hover:bg-[#F8E8ED]/30 text-[#243B5A] border border-[#E9E4E5]'
                  }`}
              >
                <div>
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Hospital Administration</span>
                  </div>
                  <p className={`text-[11px] mt-0.5 ${selectedConversation?.type === 'HOSPITAL' ? 'text-[#E8F0F8]' : 'text-[#525666]'}`}>
                    Registration & general care queries
                  </p>
                </div>
              </button>

              {/* Assigned Doctors */}
              {assignedDoctors.map((doc: any) => {
                const isSelected = selectedConversation?.recipientUserId === doc.userId;
                return (
                  <button
                    key={doc.userId || doc.id}
                    type="button"
                    onClick={() => {
                      const existing = conversations.find((c) => c.recipientUserId === doc.userId);
                      setSelectedConversation(
                        existing || {
                          id: `doc-${doc.userId}`,
                          title: `Dr. ${doc.fullName}`,
                          type: 'DOCTOR',
                          hospitalId: currentHospital.id,
                          hospitalName: currentHospital.name,
                          recipientUserId: doc.userId,
                          recipientName: doc.fullName,
                          unreadCount: 0,
                        }
                      );
                    }}
                    className={`w-full p-3 rounded-2xl text-left transition-colors flex items-start justify-between gap-2 ${isSelected
                        ? 'bg-[#243B5A] text-white'
                        : 'bg-white hover:bg-[#F8E8ED]/30 text-[#243B5A] border border-[#E9E4E5]'
                      }`}
                  >
                    <div>
                      <div className="font-bold text-xs flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" />
                        <span>Dr. {doc.fullName}</span>
                      </div>
                      <p className={`text-[11px] mt-0.5 ${isSelected ? 'text-[#E8F0F8]' : 'text-[#525666]'}`}>
                        {doc.specialization || 'Obstetric Specialist'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Chat Thread */}
          <div className="col-span-2 flex flex-col justify-between p-4 sm:p-6 bg-white min-h-[450px]">
            {/* Header */}
            <div className="pb-3 border-b border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#243B5A]">
                  {selectedConversation?.title || 'Care Communication'}
                </h3>
                <p className="text-[11px] text-[#525666]">
                  Connected to {currentHospital.name} Care Team
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                Secure Patient Channel
              </span>
            </div>

            {/* Message History */}
            <div className="flex-1 overflow-y-auto py-4 space-y-3 max-h-[350px]">
              {messages.length === 0 ? (
                <div className="text-center text-xs text-[#525666] py-12">
                  No messages yet. Send a message to your hospital team or assigned obstetrician.
                </div>
              ) : (
                messages.map((m: any) => {
                  const isPatientSender = m.senderType === 'PATIENT';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isPatientSender ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`p-3.5 rounded-2xl max-w-[80%] text-xs space-y-1 ${isPatientSender
                            ? 'bg-[#243B5A] text-white rounded-br-xs'
                            : 'bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5] rounded-bl-xs'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] font-bold opacity-80">
                          <span>{m.senderName || (isPatientSender ? 'You' : 'Doctor')}</span>
                          <span>{m.sentAt ? new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{m.messageText}</p>

                        {m.attachmentUrl && (
                          <div className="pt-2 mt-1 border-t border-white/20">
                            <a
                              href={m.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[11px] underline font-bold"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{m.attachmentName || 'Attachment document'}</span>
                            </a>
                          </div>
                        )}
                      </div>
                      <div className="text-[10px] text-[#525666] mt-0.5 px-1">
                        {isPatientSender && (
                          <span>
                            {m.readAt ? 'Read' : m.deliveredAt ? 'Delivered' : 'Sent'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Input Bar */}
            <form onSubmit={handleSendMessage} className="pt-3 border-t border-[#E9E4E5] space-y-2">
              {showAttachmentInput && (
                <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] grid grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="Attachment Title (e.g. Scan Report Week 24)"
                    value={attachmentName}
                    onChange={(e) => setAttachmentName(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Document URL / Link"
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAttachmentInput(!showAttachmentInput)}
                  className={`p-2.5 rounded-xl border transition-colors ${showAttachmentInput
                      ? 'bg-[#A84F70] text-white border-[#A84F70]'
                      : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:text-[#243B5A]'
                    }`}
                  title="Attach lab report or medical document"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  required
                  placeholder={`Message ${selectedConversation?.title || 'care provider'}...`}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !messageText.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#243B5A] text-white font-bold text-xs hover:bg-[#1B2E46] transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#A84F70]" />
              Hospital Appointments & Consultations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white font-bold text-xs"
            >
              + Book New Visit
            </button>
          </div>

          {upcomingAppointments.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#525666]">
              No scheduled appointments found for {currentHospital.name}. Click "Book New Visit" to schedule an antenatal consultation.
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingAppointments.map((apt: any) => (
                <div
                  key={apt.id}
                  className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-xs text-[#243B5A]">{apt.purpose || 'Antenatal Checkup'}</h3>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        {apt.status || 'CONFIRMED'}
                      </span>
                    </div>
                    <p className="text-xs text-[#525666] mt-1">
                      Doctor: <strong className="text-[#243B5A]">{apt.doctorName || 'Attending Specialist'}</strong> • Time: {apt.appointmentDate} at {apt.appointmentTime}
                    </p>
                  </div>
                  <div className="text-xs font-semibold text-[#243B5A]">{apt.visitType || 'IN_PERSON'}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CLINICAL RECORDS & SCANS */}
      {activeTab === 'records' && (
        <div className="space-y-6">
          {/* Notes */}
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#243B5A]" />
              Doctor Clinical Notes & Observations
            </h2>
            {clinicalNotes.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#525666]">
                No recorded clinical consultation notes for your file yet.
              </div>
            ) : (
              <div className="space-y-3">
                {clinicalNotes.map((note: any) => (
                  <div key={note.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <h3 className="font-bold text-[#243B5A]">{note.title}</h3>
                      <span className="text-[#525666]">{note.recordedDate || 'Recent'}</span>
                    </div>
                    <p className="text-xs text-[#525666]">{note.summary}</p>
                    {note.observations && (
                      <p className="text-[11px] text-[#243B5A] bg-[#E8F0F8]/50 p-2.5 rounded-xl">
                        <strong>Doctor Findings:</strong> {note.observations}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Scans */}
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
              Ultrasound & Scan Reports
            </h2>
            {scanReports.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#525666]">
                No ultrasound reports uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scanReports.map((scan: any) => (
                  <div key={scan.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <h3 className="font-bold text-[#243B5A]">{scan.scanType || 'Ultrasound Scan'}</h3>
                      <span className="text-[#525666]">Week {scan.gestationalWeek}</span>
                    </div>
                    <p className="text-xs text-[#525666]">{scan.findingsSummary}</p>
                    {scan.reportFileUrl && (
                      <a
                        href={scan.reportFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#A84F70] hover:underline inline-flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" /> View Scan PDF
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: VOLUNTARY HOSPITAL TRANSFER STEPPER */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-2xl w-full p-6 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold mb-2">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Voluntary Care Relocation • Step {transferStep} of 3</span>
                </div>
                <h2 className="font-serif text-xl font-bold text-[#243B5A]">
                  Request Hospital Transfer
                </h2>
                <p className="text-xs text-[#525666] mt-0.5">
                  Your active care remains with <strong>{currentHospital.name}</strong> until this transfer is approved by hospital administration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-[#525666]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {transferMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                {transferMsg}
              </div>
            )}

            {/* STEP 1: SELECT NEW HOSPITAL */}
            {transferStep === 1 && (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#525666] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="Search candidate hospital by name, city or specialty..."
                    value={transferSearch}
                    onChange={(e) => setTransferSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                  />
                </div>

                <div className="space-y-2.5 max-h-[300px] overflow-y-auto">
                  {availableHospitals
                    .filter((h) => {
                      if (!transferSearch) return true;
                      const q = transferSearch.toLowerCase();
                      return (
                        h.name?.toLowerCase().includes(q) ||
                        h.location?.toLowerCase().includes(q) ||
                        h.city?.toLowerCase().includes(q)
                      );
                    })
                    .map((h) => {
                      const isSelected = selectedTargetHospital?.id === h.id;
                      return (
                        <div
                          key={h.id}
                          onClick={() => setSelectedTargetHospital(h)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start justify-between gap-3 ${isSelected
                              ? 'bg-[#E8F0F8]/50 border-[#243B5A] shadow-xs ring-1 ring-[#243B5A]'
                              : 'bg-white border-[#E9E4E5] hover:border-[#7696B8]'
                            }`}
                        >
                          <div>
                            <h3 className="font-bold text-xs text-[#243B5A]">{h.name}</h3>
                            <p className="text-[11px] text-[#525666] mt-0.5">
                              {h.location}, {h.city} • Contact: {h.phone || 'Available'}
                            </p>
                            {h.specialties && (
                              <p className="text-[10px] text-[#A84F70] mt-1">{h.specialties}</p>
                            )}
                          </div>
                          {isSelected && (
                            <CheckCircle2 className="w-5 h-5 text-[#243B5A] shrink-0" />
                          )}
                        </div>
                      );
                    })}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E9E4E5]">
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!selectedTargetHospital}
                    onClick={() => setTransferStep(2)}
                    className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                  >
                    Continue to Transfer Form
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: TRANSFER REASON & CONSENT */}
            {transferStep === 2 && (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/40 border border-[#7696B8]/30">
                  <div className="text-[11px] text-[#525666]">Selected Destination:</div>
                  <div className="font-bold text-sm text-[#243B5A]">{selectedTargetHospital?.name}</div>
                  <div className="text-[11px] text-[#525666]">{selectedTargetHospital?.location}, {selectedTargetHospital?.city}</div>
                </div>

                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Reason for Voluntary Transfer</label>
                  <select
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                  >
                    <option value="Relocation to new residential area">Relocation to new residential area</option>
                    <option value="Physician / Obstetrician recommendation">Physician / Obstetrician recommendation</option>
                    <option value="Specialist neonatal ICU infrastructure requirement">Specialist neonatal ICU infrastructure requirement</option>
                    <option value="Personal / family preference">Personal / family preference</option>
                    <option value="Health insurance network compatibility">Health insurance network compatibility</option>
                    <option value="Other medical or personal reason">Other medical or personal reason</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Additional Notes / Clarifications (Optional)</label>
                  <textarea
                    rows={3}
                    placeholder="Provide any relevant details regarding your move or care preference..."
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentMedicalRecords}
                      onChange={(e) => setConsentMedicalRecords(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#243B5A]"
                    />
                    <div>
                      <div className="font-bold text-[#243B5A]">Authorize Medical Record Transfer</div>
                      <p className="text-[11px] text-[#525666] mt-0.5 leading-relaxed">
                        Consent to securely transfer clinical consultation notes, ultrasound scans, and medication histories from {currentHospital.name} to {selectedTargetHospital?.name} upon approval.
                      </p>
                    </div>
                  </label>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[#E9E4E5]">
                  <button
                    type="button"
                    onClick={() => setTransferStep(1)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferStep(3)}
                    className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                  >
                    Review & Confirm
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: REVIEW & CONFIRMATION */}
            {transferStep === 3 && (
              <form onSubmit={handleSubmitTransfer} className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5">
                  <div className="font-bold text-xs flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-amber-700" />
                    <span>Important Transfer Safety Notice</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Submitting this form does <strong>NOT</strong> instantly change your active hospital. A transfer request will be sent to the administration of <strong>{selectedTargetHospital?.name}</strong>. While pending, you remain fully registered with <strong>{currentHospital.name}</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[#525666] text-[10px] uppercase font-bold">Current Hospital:</span>
                      <div className="font-bold text-[#243B5A]">{currentHospital.name}</div>
                    </div>
                    <div>
                      <span className="text-[#525666] text-[10px] uppercase font-bold">Target Hospital:</span>
                      <div className="font-bold text-[#A84F70]">{selectedTargetHospital?.name}</div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#E9E4E5]">
                    <span className="text-[#525666] text-[10px] uppercase font-bold">Reason:</span>
                    <div className="text-[#243B5A]">
                      {transferReason} {transferNotes ? `(${transferNotes})` : ''}
                    </div>
                  </div>
                  <div>
                    <span className="text-[#525666] text-[10px] uppercase font-bold">Record Sharing Consent:</span>
                    <div className="font-semibold text-emerald-700">
                      {consentMedicalRecords ? 'Authorized for seamless continuation of care' : 'Declined (manual transfer only)'}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[#E9E4E5]">
                  <button
                    type="button"
                    onClick={() => setTransferStep(2)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submittingTransfer}
                    className="px-6 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submittingTransfer ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Submitting Request...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Submit Transfer Request</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
