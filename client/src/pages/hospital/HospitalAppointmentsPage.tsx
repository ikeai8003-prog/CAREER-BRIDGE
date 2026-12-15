import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Plus,
  Search,
  UserCheck,
  AlertCircle,
  Loader2,
  MapPin,
  Stethoscope,
  Shield,
  FileText,
  X,
  Check,
  Info,
} from 'lucide-react';
import api from '../../services/api';

const STATUS_TABS = [
  'ALL',
  'TODAY',
  'REQUESTED',
  'CONFIRMED',
  'RESCHEDULE_REQUESTED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'NO_SHOW',
] as const;

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: 'bg-amber-50 text-amber-800 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RESCHEDULE_REQUESTED: 'bg-sky-50 text-sky-700 border-sky-200',
  RESCHEDULED: 'bg-sky-50 text-sky-700 border-sky-200',
  COMPLETED: 'bg-teal-50 text-teal-800 border-teal-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  NO_SHOW: 'bg-slate-100 text-slate-700 border-slate-300',
};

export const HospitalAppointmentsPage: React.FC = () => {
  const todayLocalDate = () => new Date().toLocaleDateString('en-CA');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [authorizedPatients, setAuthorizedPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleDoctor, setRescheduleDoctor] = useState('');
  const [rescheduleRoom, setRescheduleRoom] = useState('');
  const [saving, setSaving] = useState(false);

  // Approval Engine Audit State
  const [auditTargetId, setAuditTargetId] = useState<string | null>(null);
  const [auditRecords, setAuditRecords] = useState<any[]>([]);
  const [loadingAudits, setLoadingAudits] = useState(false);

  const openAuditModal = async (appointmentId: string) => {
    setAuditTargetId(appointmentId);
    setLoadingAudits(true);
    try {
      const res = await api.getHospitalAppointmentAudit(appointmentId);
      setAuditRecords(res.audits || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load appointment approval audit history.');
    } finally {
      setLoadingAudits(false);
    }
  };

  const [newAppt, setNewAppt] = useState({
    patientUserId: '',
    appointmentDate: new Date().toLocaleDateString('en-CA'),
    appointmentTime: '10:30 AM',
    visitType: 'ANTENATAL_CHECKUP',
    purpose: 'Antenatal Routine Checkup',
    doctorStaffId: '',
    doctorName: '',
    roomNumber: 'OPD Suite #204',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [apptRes, patRes, docRes] = await Promise.all([
        statusFilter === 'TODAY'
          ? api.getHospitalTodayAppointments()
          : api.getHospitalAppointments({
              status: statusFilter,
              search: search.trim() || undefined,
            }),
        api.getHospitalPatients(),
        api.getHospitalStaff('DOCTOR').catch(() => ({ staff: [] })),
      ]);
      setAppointments(apptRes.appointments || []);
      setAuthorizedPatients(patRes.patients || []);
      setDoctors((docRes?.staff || []).filter((d: any) => d.staffRole === 'DOCTOR' && d.isActive !== false));
    } catch (err: any) {
      setError(err?.message || 'Unable to load hospital appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onSync = () => {
      loadData();
    };
    window.addEventListener('careerbridge:sync', onSync);
    const interval = window.setInterval(() => {
      loadData();
    }, 15000);
    return () => {
      window.removeEventListener('careerbridge:sync', onSync);
      window.clearInterval(interval);
    };
  }, [statusFilter]);

  const handleStatusAction = async (id: string, status: string, extra?: Record<string, string>) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateHospitalAppointmentStatus(id, { status, ...extra });
      await loadData();
      window.dispatchEvent(new CustomEvent('careerbridge:sync', { detail: { scope: 'healthcare' } }));
    } catch (err: any) {
      setError(err?.message || 'Failed to update appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleRescheduleDecision = async (id: string, action: 'APPROVE' | 'REJECT') => {
    setSaving(true);
    setError(null);
    try {
      await api.reviewHospitalRescheduleDecision(id, {
        action,
        rejectionReason: action === 'REJECT' ? 'Requested reschedule slot declined; original confirmed appointment retained.' : undefined,
      });
      await loadData();
      window.dispatchEvent(new CustomEvent('careerbridge:sync', { detail: { scope: 'healthcare' } }));
    } catch (err: any) {
      setError(err?.message || 'Failed to review reschedule request.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppt.patientUserId) {
      setError('Please select an authorized patient.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.createHospitalAppointment(newAppt);
      setShowCreateModal(false);
      setNewAppt((prev) => ({ ...prev, patientUserId: '', notes: '' }));
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to schedule appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSaving(true);
    setError(null);
    try {
      await api.rescheduleHospitalAppointment(rescheduleTarget.id, {
        appointmentDate: rescheduleDate,
        appointmentTime: rescheduleTime,
        doctorName: rescheduleDoctor,
        roomNumber: rescheduleRoom,
      });
      setRescheduleTarget(null);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to reschedule appointment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Appointment Management
            </h1>
            <p className="text-sm text-[#525666] mt-1">
              Confirm bookings, assign obstetricians, reschedule visits, and notify patients in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Appointment</span>
          </button>
        </div>

        {/* Status Filter Tabs & Search */}
        <div className="mt-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadData();
            }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-[#525666] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patient or doctor..."
                className="pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A] focus:outline-none focus:ring-2 focus:ring-[#243B5A]/20"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA]"
            >
              Filter
            </button>
          </form>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#525666]">Loading appointments...</p>
        </div>
      ) : appointments.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Calendar className="w-10 h-10 text-[#A84F70] mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Appointments Found</h3>
          <p className="text-sm text-[#525666] mt-1">
            Bookings from the Pregnant Women Portal and hospital-scheduled visits will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                      STATUS_BADGE[appt.status] || 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {appt.status}
                  </span>
                  {appt.approvalType === 'AUTO_APPROVED' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                      <span>⚡ Auto-Approved</span>
                    </span>
                  )}
                  {appt.approvalType === 'PENDING_MANUAL_REVIEW' && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold flex items-center gap-1">
                      <span>📋 Manual Review</span>
                    </span>
                  )}
                  <h3 className="font-bold text-base text-[#243B5A]">{appt.patientName}</h3>
                  {appt.trimester && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[11px] font-bold">
                      {appt.trimester}
                      {appt.gestationalWeeks != null ? ` • Wk ${appt.gestationalWeeks}` : ''}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold text-[#243B5A]">
                  {appt.purpose || appt.visitType}
                </p>
                {appt.failureReason && (
                  <p className="text-[11px] text-amber-900 bg-amber-50/90 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                    <strong>Review Reason:</strong> {appt.failureReason}
                  </p>
                )}
                {appt.rescheduleRequestStatus === 'RESCHEDULE_REQUEST_PENDING' && (
                  <div className="text-[11px] text-sky-900 bg-sky-50 border border-sky-200 px-3 py-2 rounded-xl space-y-1">
                    <div className="font-bold">
                      RESCHEDULE_REQUEST_PENDING → Requested: {appt.pendingRescheduleDate} at {appt.pendingRescheduleTime}
                    </div>
                    {appt.pendingRescheduleReason && (
                      <div>Reason: {appt.pendingRescheduleReason}</div>
                    )}
                    <div className="text-[10px] text-sky-700">
                      Original confirmed appointment ({appt.appointmentDate} at {appt.appointmentTime}) remains protected if rejected.
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525666]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {appt.appointmentDate}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {appt.appointmentTime}
                  </span>
                  {appt.doctorName && (
                    <span className="inline-flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5 text-teal-600" /> {appt.doctorName}
                    </span>
                  )}
                  {appt.roomNumber && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {appt.roomNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openAuditModal(appt.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 transition-colors shadow-2xs"
                  title="View Auto-Approval Evaluation & Checks"
                >
                  <Shield className="w-3.5 h-3.5 text-teal-700" />
                  <span>Audit History</span>
                </button>
                {appt.rescheduleRequestStatus === 'RESCHEDULE_REQUEST_PENDING' && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRescheduleDecision(appt.id, 'APPROVE')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Reschedule
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRescheduleDecision(appt.id, 'REJECT')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject Reschedule
                    </button>
                  </>
                )}
                {(appt.status === 'REQUESTED' || appt.status === 'PENDING' || appt.status === 'RESCHEDULE_REQUESTED') && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleStatusAction(appt.id, 'CONFIRMED')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleStatusAction(appt.id, 'REJECTED')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}
                {(appt.status === 'CONFIRMED' || appt.status === 'RESCHEDULED' || appt.status === 'RESCHEDULE_REQUESTED') && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleStatusAction(appt.id, 'COMPLETED')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Complete
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleStatusAction(appt.id, 'NO_SHOW')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-700 text-xs font-bold hover:bg-slate-100 disabled:opacity-50"
                    >
                      No Show
                    </button>
                  </>
                )}
                {!['COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW'].includes(appt.status) && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setRescheduleTarget(appt);
                        setRescheduleDate(appt.appointmentDate || '');
                        setRescheduleTime(appt.appointmentTime || '');
                        setRescheduleDoctor(appt.doctorName || '');
                        setRescheduleRoom(appt.roomNumber || '');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Reschedule / Assign
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleStatusAction(appt.id, 'CANCELLED')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule Appointment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Schedule Patient Appointment</h2>
            <form onSubmit={handleCreateSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Authorized Patient</label>
                <select
                  required
                  value={newAppt.patientUserId}
                  onChange={(e) => setNewAppt({ ...newAppt, patientUserId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                >
                  <option value="">Select authorized patient...</option>
                  {authorizedPatients.map((p) => (
                    <option key={p.patientUserId} value={p.patientUserId}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    min={todayLocalDate()}
                    value={newAppt.appointmentDate}
                    onChange={(e) => setNewAppt({ ...newAppt, appointmentDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Time</label>
                  <input
                    type="text"
                    required
                    value={newAppt.appointmentTime}
                    onChange={(e) => setNewAppt({ ...newAppt, appointmentTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Assigned Doctor</label>
                  {doctors.length > 0 ? (
                    <select
                      value={newAppt.doctorStaffId}
                      onChange={(e) => {
                        const doc = doctors.find((d) => d.id === e.target.value);
                        setNewAppt({
                          ...newAppt,
                          doctorStaffId: e.target.value,
                          doctorName: doc ? doc.fullName : '',
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                    >
                      <option value="">Select hospital doctor...</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.fullName} ({d.specialization || 'OB/GYN'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. Dr. Kavya Nair"
                      value={newAppt.doctorName}
                      onChange={(e) => setNewAppt({ ...newAppt, doctorName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Room</label>
                  <input
                    type="text"
                    value={newAppt.roomNumber}
                    onChange={(e) => setNewAppt({ ...newAppt, roomNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Purpose</label>
                <input
                  type="text"
                  value={newAppt.purpose}
                  onChange={(e) => setNewAppt({ ...newAppt, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule / Assign Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">
              Reschedule / Assign Doctor
            </h2>
            <p className="text-xs text-[#525666]">Patient: {rescheduleTarget.patientName}</p>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">New Date</label>
                  <input
                    type="date"
                    required
                    min={todayLocalDate()}
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">New Time</label>
                  <input
                    type="text"
                    required
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Assigned Doctor</label>
                {doctors.length > 0 ? (
                  <select
                    value={rescheduleDoctor}
                    onChange={(e) => setRescheduleDoctor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="">Keep / select doctor...</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.fullName}>
                        {d.fullName} ({d.specialization || 'OB/GYN'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={rescheduleDoctor}
                    onChange={(e) => setRescheduleDoctor(e.target.value)}
                    placeholder="Dr. Kavya Nair"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Room / Suite</label>
                <input
                  type="text"
                  value={rescheduleRoom}
                  onChange={(e) => setRescheduleRoom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Updating...' : 'Save & Notify Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Appointment Approval Audit History Modal */}
      {auditTargetId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-2xl w-full p-6 sm:p-7 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#E9E4E5] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-teal-600" />
                  <h3 className="font-playfair text-xl font-bold text-[#243B5A]">
                    Auto-Approval Evaluation Audit
                  </h3>
                </div>
                <p className="text-xs text-[#525666] mt-0.5">
                  Inspection history of the 13 mandatory doctor availability checks for Appointment #{auditTargetId}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditTargetId(null)}
                className="p-1 rounded-xl text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingAudits ? (
              <div className="py-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-teal-700 mx-auto mb-2" />
                <p className="text-xs text-[#525666]">Loading decision audit records...</p>
              </div>
            ) : auditRecords.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#525666] bg-[#FFFCFA] rounded-2xl border border-[#E9E4E5]">
                No explicit rule audit records found for this appointment.
              </div>
            ) : (
              <div className="space-y-4">
                {auditRecords.map((audit: any) => {
                  let evalObj: any = null;
                  try {
                    evalObj = audit.evaluatedConditionsJson ? JSON.parse(audit.evaluatedConditionsJson) : null;
                  } catch {}

                  return (
                    <div key={audit.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-3 text-xs">
                      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#E9E4E5]">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                              audit.approvalDecision === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            Decision: {audit.approvalDecision}
                          </span>
                          <span className="font-semibold text-[#243B5A]">
                            Type: {audit.approvalType}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#525666]">
                          Rule: {audit.ruleVersion || 'v2.0'} • {audit.createdAt ? new Date(audit.createdAt).toLocaleString() : ''}
                        </span>
                      </div>

                      {audit.failureReason && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                          <strong>Evaluation Reason:</strong> {audit.failureReason}
                        </div>
                      )}

                      {evalObj?.checks && (
                        <div className="space-y-1.5 pt-1">
                          <h4 className="font-bold text-[#243B5A] text-[11px] uppercase tracking-wide">
                            Mandatory Checks Breakdown ({evalObj.passedCount || 0}/{evalObj.checks.length} Passed):
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {evalObj.checks.map((chk: any) => (
                              <div
                                key={chk.code}
                                className={`p-2 rounded-xl border flex items-start gap-2 ${
                                  chk.passed
                                    ? 'bg-emerald-50/50 border-emerald-200/60 text-emerald-900'
                                    : 'bg-rose-50/60 border-rose-200 text-rose-900'
                                }`}
                              >
                                {chk.passed ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                ) : (
                                  <X className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                                )}
                                <div className="text-[10px]">
                                  <div className="font-bold">{chk.name}</div>
                                  <div className="text-[#525666]">{chk.message}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setAuditTargetId(null)}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

