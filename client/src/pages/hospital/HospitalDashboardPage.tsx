import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import {
  Activity,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  Users,
  Utensils,
  ArrowRightLeft,
  XCircle,
  AlertCircle,
  FileText,
  User,
} from 'lucide-react';

interface HospitalDashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const HospitalDashboardPage: React.FC<HospitalDashboardPageProps> = ({
  onNavigate,
}) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transferRequests, setTransferRequests] = useState<any[]>([]);
  const [transferActionLoading, setTransferActionLoading] = useState(false);
  const [rejectingTransfer, setRejectingTransfer] = useState<{ id: string; patientName: string } | null>(null);
  const [transferRejectReason, setTransferRejectReason] = useState('Capacity limits reached in obstetric ward');
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const [dashRes, transferRes] = await Promise.allSettled([
        api.getHospitalDashboard(),
        api.getHospitalTransferRequests(),
      ]);

      if (dashRes.status === 'fulfilled') {
        setData(dashRes.value);
      } else {
        setError((dashRes as any).reason?.message || 'Unable to load hospital dashboard.');
      }

      if (transferRes.status === 'fulfilled') {
        setTransferRequests(transferRes.value.transferRequests || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load hospital dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleApproveTransfer = async (id: string, patientName: string) => {
    if (!window.confirm(`Approve hospital care transfer for ${patientName}? This will grant access and register the patient with this hospital.`)) {
      return;
    }
    setTransferActionLoading(true);
    setTransferFeedback(null);
    try {
      await api.approveHospitalTransferRequest(id);
      setTransferFeedback(`Successfully approved transfer for ${patientName}.`);
      await loadDashboard();
    } catch (err: any) {
      setTransferFeedback(`Failed to approve transfer: ${err?.message}`);
    } finally {
      setTransferActionLoading(false);
    }
  };

  const handleRejectTransfer = (id: string, patientName: string) => {
    setRejectingTransfer({ id, patientName });
    setTransferRejectReason('Capacity limits reached in obstetric ward');
  };

  const submitRejectTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingTransfer) return;
    const reason = transferRejectReason.trim();
    if (!reason) return;
    setTransferActionLoading(true);
    setTransferFeedback(null);
    try {
      await api.rejectHospitalTransferRequest(rejectingTransfer.id, reason);
      setTransferFeedback(`Transfer request for ${rejectingTransfer.patientName} declined.`);
      setRejectingTransfer(null);
      await loadDashboard();
    } catch (err: any) {
      setTransferFeedback(`Failed to reject transfer: ${err?.message}`);
    } finally {
      setTransferActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#525666]">
        Loading hospital operations dashboard...
      </div>
    );
  }

  if (error || !data) {
    const isPending = error?.includes('awaiting Admin verification') || error?.toLowerCase().includes('pending');
    const isRejected = error?.toLowerCase().includes('rejected');

    if (isPending) {
      return (
        <div className="p-8 sm:p-12 rounded-3xl bg-white border border-amber-200 shadow-xl max-w-2xl mx-auto text-center space-y-4 animate-fade-in my-8">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center mx-auto shadow-inner">
            <Clock className="w-8 h-8 stroke-[2]" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
              PENDING PLATFORM VERIFICATION
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A] mt-3">
              Institutional Registration Under Review
            </h2>
            <p className="text-sm font-semibold text-amber-900 mt-2 px-4 leading-relaxed">
              "Your hospital registration has been submitted successfully. Your account is awaiting Admin verification."
            </p>
          </div>
          <p className="text-xs text-[#525666] max-w-lg mx-auto leading-relaxed">
            In compliance with healthcare security protocols, clinical hospital operations (authorized patient records, appointments, prescriptions, diet plans, and messaging) will be automatically enabled once Platform Administration approves your registration certificate.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              onClick={loadDashboard}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-all shadow-sm"
            >
              Refresh Verification Status
            </button>
          </div>
        </div>
      );
    }

    if (isRejected) {
      return (
        <div className="p-8 sm:p-12 rounded-3xl bg-white border border-rose-200 shadow-xl max-w-2xl mx-auto text-center space-y-4 animate-fade-in my-8">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-800 border border-rose-200 flex items-center justify-center mx-auto shadow-inner">
            <XCircle className="w-8 h-8 stroke-[2]" />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
              REGISTRATION NOT APPROVED
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A] mt-3">
              Hospital Registration Rejected
            </h2>
            <p className="text-xs font-semibold text-rose-700 mt-2 px-4 leading-relaxed">
              {error}
            </p>
          </div>
          <p className="text-xs text-[#525666] max-w-lg mx-auto leading-relaxed">
            Please review institutional registration details or reach out to Platform Administration with official certification.
          </p>
        </div>
      );
    }

    return (
      <div className="p-8 rounded-3xl bg-white border border-rose-200 text-center space-y-2">
        <p className="text-sm font-bold text-rose-700">{error || 'Hospital dashboard unavailable.'}</p>
      </div>
    );
  }

  const { hospital, staff, stats } = data;
  const isVerified = Boolean(hospital?.isVerified) || hospital?.verificationStatus === 'VERIFIED';

  const pendingTransfers = transferRequests.filter((r) => r.status === 'PENDING');

  const statCards = [
    { label: 'Authorized Patients', value: stats.authorizedPatients, icon: Users, tab: 'hospital-patients' },
    { label: "Today's Appointments", value: stats.todaysAppointments, icon: Calendar, tab: 'hospital-appointments' },
    { label: 'Pending Requests', value: stats.pendingAppointments, icon: Clock, tab: 'hospital-appointments' },
    { label: 'Confirmed Bookings', value: stats.confirmedAppointments, icon: CheckCircle2, tab: 'hospital-appointments' },
    { label: 'Active Medication Plans', value: stats.activeMedicationPlans, icon: Activity, tab: 'hospital-medications' },
    { label: 'Active Diet Plans', value: stats.activeDietPlans, icon: Utensils, tab: 'hospital-diet-plans' },
    { label: 'Unread Patient Messages', value: stats.unreadMessages, icon: Send, tab: 'hospital-communication' },
    { label: 'Pending Care Transfers', value: pendingTransfers.length, icon: ArrowRightLeft, tab: 'hospital-patients' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Operational Header */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Hospital Care Operations • {staff?.staffRole || 'HOSPITAL_ADMIN'}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Hospital Operations Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              Monitor patient transfers, appointments, care plans, and active maternal coordination alerts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('hospital-appointments')}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all"
            >
              View Appointments
            </button>
            <button
              type="button"
              onClick={() => onNavigate('hospital-notifications')}
              className="px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white font-bold text-xs hover:bg-white/25 transition-all"
            >
              Notifications
            </button>
          </div>
        </div>
      </div>

      {transferFeedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between">
          <span>{transferFeedback}</span>
          <button type="button" onClick={() => setTransferFeedback(null)} className="text-emerald-700 hover:underline">Dismiss</button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="p-5 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-xs text-left transition-all"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-[#525666] uppercase">{card.label}</span>
                <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#243B5A]">{card.value}</div>
            </button>
          );
        })}
      </div>

      {/* Patient Transfer Requests Review Section */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#243B5A] flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-[#A84F70]" />
              Patient Hospital Transfer Requests
            </h2>
            <p className="text-xs text-[#525666] mt-0.5">
              Review voluntary patient transfer requests submitted for administrative approval.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E8F0F8] text-[#243B5A]">
            {pendingTransfers.length} Pending
          </span>
        </div>

        {transferRequests.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-center text-xs text-[#525666]">
            No patient transfer requests currently pending or on file for {hospital?.name}.
          </div>
        ) : (
          <div className="space-y-3">
            {transferRequests.map((req) => {
              const isIncoming = req.toHospitalId === hospital.id;
              const isPending = req.status === 'PENDING';

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${req.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : req.status === 'REJECTED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                      >
                        {req.status}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                        {isIncoming ? 'Incoming Transfer Request' : 'Outgoing Transfer'}
                      </span>
                      <h3 className="font-bold text-xs text-[#243B5A]">{req.patientName}</h3>
                    </div>

                    <div className="text-xs text-[#525666] flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      <span>
                        From: <strong className="text-[#243B5A]">{req.fromHospitalName}</strong>
                      </span>
                      <span>&rarr;</span>
                      <span>
                        To: <strong className="text-[#A84F70]">{req.toHospitalName}</strong>
                      </span>
                      <span>
                        Requested: {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>

                    {req.transferReason && (
                      <p className="text-[11px] text-[#243B5A] mt-1 bg-white p-2 rounded-xl border border-[#E9E4E5]">
                        <strong>Reason:</strong> {req.transferReason}
                      </p>
                    )}

                    <div className="text-[10px] text-[#525666]">
                      Medical Record Transfer Consent:{' '}
                      <strong className={req.medicalRecordConsent ? 'text-emerald-700' : 'text-slate-600'}>
                        {req.medicalRecordConsent ? 'Granted by Patient' : 'Not Granted'}
                      </strong>
                    </div>

                    {req.rejectionReason && (
                      <p className="text-[11px] text-rose-700">
                        <strong>Rejection Reason:</strong> {req.rejectionReason}
                      </p>
                    )}
                  </div>

                  {isPending && isIncoming && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={transferActionLoading}
                        onClick={() => handleApproveTransfer(req.id, req.patientName)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve Transfer</span>
                      </button>
                      <button
                        type="button"
                        disabled={transferActionLoading}
                        onClick={() => handleRejectTransfer(req.id, req.patientName)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hospital Coordination Notice */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#243B5A]">Hospital–Patient Coordination</h2>
            <p className="text-xs text-[#525666] mt-0.5">
              All clinical statistics and records are isolated by hospital workspace. Prescriptions, diet plans, appointments, and care transfers dispatch universal notifications across web and mobile.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('hospital-services')}
          className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] shrink-0"
        >
          Configure Maternity Services
        </button>
      </div>

      {rejectingTransfer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={submitRejectTransfer}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">
              Decline Transfer Request
            </h3>
            <p className="text-xs text-[#525666]">
              Provide a clear reason for declining the incoming transfer request from{' '}
              <strong>{rejectingTransfer.patientName}</strong>. The patient will remain active at their current hospital and receive your response.
            </p>
            <textarea
              rows={3}
              required
              value={transferRejectReason}
              onChange={(e) => setTransferRejectReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingTransfer(null)}
                className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={transferActionLoading || !transferRejectReason.trim()}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                {transferActionLoading ? 'Declining...' : 'Confirm Decline'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
