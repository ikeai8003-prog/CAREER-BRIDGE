import React, { useEffect, useState } from 'react';
import {
  Users,
  Search,
  ShieldCheck,
  Calendar,
  FileText,
  Phone,
  Mail,
  Baby,
  AlertCircle,
  Lock,
  Loader2,
  Droplets,
  HeartPulse,
  X,
  CheckCircle2,
  Clock,
  UserCheck,
  UserX,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';

interface AuthorizedPatientSummary {
  patientUserId: string;
  patientRecordId?: string;
  fullName: string;
  email: string;
  phone?: string;
  accessSource: string;
  consentStatus: string;
  shareMedicalRecords: boolean;
  sharePregnancyTimeline: boolean;
  grantedAt: string;
  gestationalWeeks?: number;
  trimester?: string;
  expectedDueDate?: string;
  bloodGroup?: string;
  adherenceScore?: number;
  scanReportsCount?: number;
}

interface RegistrationRequest {
  patientUserId: string;
  patientRecordId?: string;
  fullName: string;
  email: string;
  phone?: string;
  gestationalWeeks?: number;
  trimester?: string;
  expectedDueDate?: string;
  bloodGroup?: string;
  allergies?: string;
  medicalHistory?: string;
  emergencyContact?: any;
  registrationNotes?: string;
  hospitalRegistrationStatus: string;
  requestedAt?: string;
}

interface PatientDetailResponse {
  access: any;
  patient: any;
  appointmentHistory: any[];
  medicalDocuments: any[];
  documentsRestricted: boolean;
}

export const HospitalPatientsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'APPROVED' | 'REQUESTS' | 'TRANSFERS'>('APPROVED');
  const [patients, setPatients] = useState<AuthorizedPatientSummary[]>([]);
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [transferRequests, setTransferRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [transfersLoading, setTransfersLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [trimester, setTrimester] = useState('ALL');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PatientDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rejectingRegUserId, setRejectingRegUserId] = useState<string | null>(null);
  const [regRejectReason, setRegRejectReason] = useState('Verification details incomplete or mismatched.');
  const [rejectingTransferItem, setRejectingTransferItem] = useState<any | null>(null);
  const [transferRejectReason, setTransferRejectReason] = useState('Capacity limits reached in obstetric ward.');

  const loadPatients = async (searchVal = search, triVal = trimester) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHospitalPatients({
        search: searchVal.trim() || undefined,
        trimester: triVal !== 'ALL' ? triVal : undefined,
      });
      setPatients(res.patients || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load authorized patients.');
    } finally {
      setLoading(false);
    }
  };

  const loadRequests = async () => {
    setRequestsLoading(true);
    try {
      const res = await api.getHospitalRegistrationRequests(search.trim() || undefined);
      setRequests(res.requests || []);
    } catch (err: any) {
      console.error('Failed to load registration requests', err);
    } finally {
      setRequestsLoading(false);
    }
  };

  const loadTransferRequests = async () => {
    if (typeof api.getHospitalTransferRequests !== 'function') return;
    setTransfersLoading(true);
    try {
      const res = await api.getHospitalTransferRequests();
      setTransferRequests(res.transferRequests || []);
    } catch (err: any) {
      console.error('Failed to load transfer requests', err);
    } finally {
      setTransfersLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
    loadRequests();
    loadTransferRequests();
  }, [trimester]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'APPROVED') {
      loadPatients(search, trimester);
    } else if (activeTab === 'TRANSFERS') {
      loadTransferRequests();
    } else {
      loadRequests();
    }
  };

  const handleApproveRegistration = async (patientUserId: string) => {
    setActionLoadingId(patientUserId);
    setError(null);
    try {
      const res = await api.approveHospitalRegistration(patientUserId);
      setSuccessMessage(`Approved patient registration! UHID: ${res.hospitalUhid} assigned.`);
      await Promise.all([loadRequests(), loadPatients()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to approve registration request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectRegistration = (patientUserId: string) => {
    setRejectingRegUserId(patientUserId);
    setRegRejectReason('Verification details incomplete or mismatched.');
  };

  const submitRejectRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingRegUserId || !regRejectReason.trim()) return;
    setActionLoadingId(rejectingRegUserId);
    setError(null);
    try {
      await api.rejectHospitalRegistration(rejectingRegUserId, regRejectReason.trim());
      setSuccessMessage('Registration request rejected.');
      setRejectingRegUserId(null);
      await loadRequests();
    } catch (err: any) {
      setError(err?.message || 'Failed to reject registration request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleApproveTransfer = async (reqItem: any) => {
    setActionLoadingId(reqItem.id);
    setError(null);
    try {
      await api.approveHospitalTransferRequest(reqItem.id);
      setSuccessMessage(`Approved incoming transfer for ${reqItem.patientName || 'patient'}. Patient added to your approved roster.`);
      await Promise.all([loadTransferRequests(), loadPatients()]);
    } catch (err: any) {
      setError(err?.message || 'Failed to approve transfer request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const submitRejectTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTransferItem || !transferRejectReason.trim()) return;
    setActionLoadingId(rejectingTransferItem.id);
    setError(null);
    try {
      await api.rejectHospitalTransferRequest(rejectingTransferItem.id, transferRejectReason.trim());
      setSuccessMessage(`Declined transfer request for ${rejectingTransferItem.patientName || 'patient'}.`);
      setRejectingTransferItem(null);
      await loadTransferRequests();
    } catch (err: any) {
      setError(err?.message || 'Failed to reject transfer request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const openPatientDetail = async (patientUserId: string) => {
    setSelectedUserId(patientUserId);
    setDetailLoading(true);
    try {
      const res = await api.getHospitalPatientDetail(patientUserId);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load patient clinical record.');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>One Patient, One Hospital Maternity Registry</span>
            </div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Patient Management & Onboarding
            </h1>
            <p className="text-sm text-[#525666] mt-1">
              Verify incoming patient registration requests and manage your hospital's approved maternity care roster.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">Approved Patients</p>
              <p className="text-xl font-bold text-[#243B5A]">{patients.length}</p>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Pending Requests</p>
              <p className="text-xl font-bold text-amber-900">{requests.length}</p>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="mt-5 flex border-b border-[#E9E4E5] gap-4 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('APPROVED')}
            className={`pb-3 flex items-center gap-2 transition-colors ${activeTab === 'APPROVED'
                ? 'text-[#243B5A] border-b-2 border-[#243B5A]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            <Users className="w-4 h-4" />
            <span>Approved Maternity Patients ({patients.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('REQUESTS')}
            className={`pb-3 flex items-center gap-2 transition-colors ${activeTab === 'REQUESTS'
                ? 'text-amber-800 border-b-2 border-amber-600'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Registration Requests ({requests.length})</span>
            {requests.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TRANSFERS')}
            className={`pb-3 flex items-center gap-2 transition-colors ${activeTab === 'TRANSFERS'
                ? 'text-[#A84F70] border-b-2 border-[#A84F70]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
            <span>
              Transfer Requests (
              {transferRequests.filter((t) => (t.status === 'PENDING' || t.status === 'PENDING_APPROVAL') && t.direction !== 'OUTGOING').length}
              )
            </span>
          </button>
        </div>

        {/* Search & Filter */}
        <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#525666] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by patient name, email, phone, or notes..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-sm text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
            />
          </div>
          {activeTab === 'APPROVED' && (
            <select
              value={trimester}
              onChange={(e) => setTrimester(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-sm font-medium text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
            >
              <option value="ALL">All Trimesters</option>
              <option value="First">First Trimester</option>
              <option value="Second">Second Trimester</option>
              <option value="Third">Third Trimester</option>
            </select>
          )}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* REGISTRATION REQUESTS TAB */}
      {activeTab === 'REQUESTS' && (
        <div className="space-y-4">
          {requestsLoading ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-amber-600 mx-auto mb-3" />
              <p className="text-sm text-[#525666]">Loading pending patient registration requests...</p>
            </div>
          ) : requests.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-3">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Pending Registration Requests</h3>
              <p className="text-sm text-[#525666] max-w-md mx-auto mt-1.5">
                When pregnant patients choose your hospital facility from the CareerBridge directory, their registration requests will appear here for verification and approval.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {requests.map((req) => (
                <div
                  key={req.patientUserId}
                  className="bg-white rounded-3xl border border-amber-200 p-6 shadow-xs space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-lg text-[#243B5A]">{req.fullName}</h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                            Pending Verification
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-[#525666] mt-1 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" />
                            {req.email}
                          </span>
                          {req.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3.5 h-3.5" />
                              {req.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs">
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Stage</p>
                        <p className="font-semibold text-[#243B5A]">{req.trimester || 'First Trimester'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Gestational</p>
                        <p className="font-semibold text-[#243B5A]">Week {req.gestationalWeeks ?? 20}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Due Date</p>
                        <p className="font-semibold text-[#243B5A]">{req.expectedDueDate || 'Not specified'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Blood Group</p>
                        <p className="font-semibold text-[#243B5A]">{req.bloodGroup || 'Not recorded'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Allergies</p>
                        <p className="font-semibold text-[#243B5A] truncate">{req.allergies || 'None'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-[#525666]">Requested</p>
                        <p className="font-semibold text-[#243B5A]">
                          {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString() : 'Recent'}
                        </p>
                      </div>
                    </div>

                    {req.registrationNotes && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <span className="font-bold text-[#243B5A]">Patient Note: </span>
                        <span className="text-[#525666]">{req.registrationNotes}</span>
                      </div>
                    )}

                    {req.emergencyContact && req.emergencyContact.name && (
                      <div className="text-xs text-[#525666] flex items-center gap-2">
                        <span className="font-bold text-[#243B5A]">Emergency:</span>
                        <span>
                          {req.emergencyContact.name} ({req.emergencyContact.relation || 'Contact'}) – {req.emergencyContact.phone}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={actionLoadingId === req.patientUserId}
                      onClick={() => handleRejectRegistration(req.patientUserId)}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionLoadingId === req.patientUserId}
                      onClick={() => handleApproveRegistration(req.patientUserId)}
                      className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      {actionLoadingId === req.patientUserId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5" />
                      )}
                      <span>Approve Registration</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* INCOMING HOSPITAL TRANSFER REQUESTS TAB */}
      {activeTab === 'TRANSFERS' && (
        <div className="space-y-4">
          {transfersLoading ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#A84F70] mx-auto mb-3" />
              <p className="text-sm text-[#525666]">Loading patient hospital transfer requests...</p>
            </div>
          ) : transferRequests.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
              <ShieldCheck className="w-10 h-10 text-[#A84F70] mx-auto mb-3" />
              <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Hospital Transfer Requests</h3>
              <p className="text-sm text-[#525666] max-w-md mx-auto mt-1.5">
                When a patient requests to switch care to your hospital, their transfer request appears here for approval or rejection.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {transferRequests.map((tr) => {
                const st = String(tr.status || '').toUpperCase();
                const isPending = st === 'PENDING' || st === 'PENDING_APPROVAL';
                const isIncoming = tr.direction !== 'OUTGOING';
                return (
                  <div key={tr.id} className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base text-[#243B5A]">{tr.patientName || 'Patient'}</h3>
                        <p className="text-xs text-[#525666]">
                          From: <strong>{tr.fromHospitalName || 'Current Hospital'}</strong> •{' '}
                          {tr.createdAt ? new Date(tr.createdAt).toLocaleString() : 'Recent'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isPending
                            ? 'bg-amber-100 text-amber-800'
                            : st === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {st}
                      </span>
                    </div>
                    {tr.transferReason && (
                      <p className="text-xs text-[#243B5A] p-3 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5]">
                        <strong>Reason:</strong> {tr.transferReason}
                      </p>
                    )}
                    <div className="text-[11px] text-[#525666]">
                      Record Sharing Consent:{' '}
                      <strong className={tr.medicalRecordConsent ? 'text-emerald-700' : 'text-slate-600'}>
                        {tr.medicalRecordConsent ? 'Granted' : 'Not Granted'}
                      </strong>
                    </div>
                    {tr.rejectionReason && (
                      <p className="text-xs text-rose-700">
                        <strong>Rejection Reason:</strong> {tr.rejectionReason}
                      </p>
                    )}
                    {isPending && isIncoming && (
                      <div className="pt-2 border-t border-[#E9E4E5] flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={actionLoadingId === tr.id}
                          onClick={() => {
                            setRejectingTransferItem(tr);
                            setTransferRejectReason('Capacity limits reached in obstetric ward.');
                          }}
                          className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={actionLoadingId === tr.id}
                          onClick={() => handleApproveTransfer(tr)}
                          className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D625C] text-white text-xs font-bold"
                        >
                          {actionLoadingId === tr.id ? 'Processing...' : 'Approve Transfer'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* APPROVED PATIENTS TAB */}
      {activeTab === 'APPROVED' && (
        <div className={`grid grid-cols-1 ${selectedUserId ? 'lg:grid-cols-12' : ''} gap-6`}>
          <div className={selectedUserId ? 'lg:col-span-7' : ''}>
            {loading ? (
              <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
                <p className="text-sm text-[#525666]">Loading authorized patient roster...</p>
              </div>
            ) : patients.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto mb-3">
                  <Users className="w-7 h-7" />
                </div>
                <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Approved Patients Found</h3>
                <p className="text-sm text-[#525666] max-w-md mx-auto mt-1.5">
                  Patients appear here once your hospital approves their registration requests from the Registration Requests tab.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {patients.map((p) => {
                  const isSelected = selectedUserId === p.patientUserId;
                  return (
                    <button
                      key={p.patientUserId}
                      type="button"
                      onClick={() => openPatientDetail(p.patientUserId)}
                      className={`w-full text-left bg-white rounded-2xl border p-5 transition-all hover:shadow-sm ${isSelected ? 'border-[#243B5A] ring-2 ring-[#243B5A]/15' : 'border-[#E9E4E5]'
                        }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h3 className="font-bold text-base text-[#243B5A]">{p.fullName}</h3>
                            {p.trimester && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                                {p.trimester}
                              </span>
                            )}
                            {p.gestationalWeeks != null && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                                Week {p.gestationalWeeks}
                              </span>
                            )}
                            {p.bloodGroup && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 text-[11px] font-bold border border-rose-200 flex items-center gap-1">
                                <Droplets className="w-3 h-3 text-rose-500" />
                                {p.bloodGroup}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-[#525666] mt-1.5 flex-wrap">
                            <span className="flex items-center gap-1">
                              <Mail className="w-3.5 h-3.5" />
                              {p.email}
                            </span>
                            {p.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5" />
                                {p.phone}
                              </span>
                            )}
                            {p.expectedDueDate && (
                              <span className="flex items-center gap-1 text-[#243B5A]">
                                <Baby className="w-3.5 h-3.5 text-[#A84F70]" />
                                EDD: {p.expectedDueDate}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 self-start sm:self-center">
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                            Approved
                          </span>
                          <span className="text-xs font-bold text-[#243B5A] hover:underline flex items-center gap-1">
                            Records <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Detail Pane */}
          {selectedUserId && (
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs sticky top-24 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
                  <h3 className="font-playfair text-lg font-bold text-[#243B5A]">Clinical Profile</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      setDetail(null);
                    }}
                    className="p-1 rounded-lg text-[#525666] hover:text-[#243B5A] hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {detailLoading ? (
                  <div className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#243B5A] mx-auto mb-2" />
                    <p className="text-xs text-[#525666]">Loading clinical record...</p>
                  </div>
                ) : detail ? (
                  <div className="space-y-4 text-xs">
                    {/* Patient Summary */}
                    <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2">
                      <p className="font-bold text-sm text-[#243B5A]">{detail.patient.fullName}</p>
                      <p className="text-[#525666]">{detail.patient.email}</p>
                      {detail.patient.hospitalUHID && (
                        <p className="text-[11px] font-mono text-[#0F766E] font-bold">
                          Official UHID: {detail.patient.hospitalUHID}
                        </p>
                      )}
                      {detail.patient.assignedDoctor && (
                        <p className="text-[11px] text-[#243B5A]">
                          Assigned Specialist: <strong>{detail.patient.assignedDoctor}</strong>
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E9E4E5]">
                        <div>
                          <span className="text-[#525666]">Trimester: </span>
                          <span className="font-bold text-[#243B5A]">{detail.patient.trimester || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[#525666]">Week: </span>
                          <span className="font-bold text-[#243B5A]">{detail.patient.gestationalWeeks ?? '—'}</span>
                        </div>
                        <div>
                          <span className="text-[#525666]">Due Date: </span>
                          <span className="font-bold text-[#243B5A]">{detail.patient.expectedDueDate || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[#525666]">Blood Group: </span>
                          <span className="font-bold text-[#243B5A]">{detail.patient.bloodGroup || '—'}</span>
                        </div>
                      </div>
                      {(detail.patient.allergies || detail.patient.medicalHistory) && (
                        <div className="pt-2 border-t border-[#E9E4E5] space-y-1">
                          {detail.patient.allergies && (
                            <p><span className="font-bold text-[#243B5A]">Allergies:</span> {detail.patient.allergies}</p>
                          )}
                          {detail.patient.medicalHistory && (
                            <p><span className="font-bold text-[#243B5A]">History:</span> {detail.patient.medicalHistory}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Appointment History */}
                    <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2">
                      <div className="flex items-center gap-2 font-bold text-[#243B5A]">
                        <Calendar className="w-4 h-4 text-[#243B5A]" />
                        <span>Appointment History</span>
                      </div>
                      {detail.appointmentHistory.length === 0 ? (
                        <p className="text-xs text-[#525666]">No scheduled appointments recorded yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {detail.appointmentHistory.map((appt, idx) => (
                            <div key={idx} className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs space-y-1">
                              <p className="font-bold text-[#243B5A]">{appt.hospitalName || 'Hospital Registration'}</p>
                              {appt.hospitalUHID && <p className="text-[#525666]">UHID: {appt.hospitalUHID}</p>}
                              {appt.assignedDoctor && <p className="text-[#525666]">Doctor: {appt.assignedDoctor}</p>}
                              {appt.nextAppointment && (
                                <p className="text-teal-700 font-semibold">
                                  Next Visit: {appt.nextAppointment.date} at {appt.nextAppointment.time} ({appt.nextAppointment.purpose})
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Medical Documents */}
                    <div className="rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] p-4 space-y-2">
                      <div className="flex items-center gap-2 font-bold text-[#243B5A]">
                        <FileText className="w-4 h-4 text-teal-600" />
                        <span>Authorized Medical Documents</span>
                      </div>
                      {detail.documentsRestricted ? (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>Patient has restricted access to medical scan documents.</span>
                        </div>
                      ) : detail.medicalDocuments.length === 0 ? (
                        <p className="text-xs text-[#525666]">No scan or lab documents uploaded yet.</p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {detail.medicalDocuments.map((doc: any) => (
                            <div key={doc.id} className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#243B5A]">{doc.title}</span>
                                <span className="px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A] font-bold">
                                  Week {doc.gestationalWeek}
                                </span>
                              </div>
                              <p className="text-[#525666]">
                                {doc.scanType} • {doc.scanDate} • {doc.hospitalName}
                              </p>
                              {doc.impression && (
                                <p className="text-[#243B5A] flex items-start gap-1 pt-0.5">
                                  <HeartPulse className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                                  <span>{doc.impression}</span>
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}

      {rejectingRegUserId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitRejectRegistration} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4">
            <h3 className="font-playfair text-lg font-bold text-[#243B5A]">Reject Registration Request</h3>
            <p className="text-xs text-[#525666]">Provide a clear reason so the patient understands why the registration was declined.</p>
            <textarea
              rows={3}
              required
              value={regRejectReason}
              onChange={(e) => setRegRejectReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectingRegUserId(null)} className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]">
                Cancel
              </button>
              <button type="submit" disabled={actionLoadingId === rejectingRegUserId} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {rejectingTransferItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitRejectTransfer} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4">
            <h3 className="font-playfair text-lg font-bold text-[#243B5A]">Decline Transfer Request</h3>
            <p className="text-xs text-[#525666]">
              Provide a reason for declining <strong>{rejectingTransferItem.patientName || 'this patient'}</strong>. Their existing hospital association stays active.
            </p>
            <textarea
              rows={3}
              required
              value={transferRejectReason}
              onChange={(e) => setTransferRejectReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectingTransferItem(null)} className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]">
                Cancel
              </button>
              <button type="submit" disabled={actionLoadingId === rejectingTransferItem.id} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700">
                Confirm Decline
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
