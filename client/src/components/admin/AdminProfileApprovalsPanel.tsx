import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Eye,
  FileCheck2,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import {
  ApprovalStatusBadge,
  ProfileDiffPreviewTable,
  ProfileFieldDescriptor,
  ProfileRevisionItem,
} from '../settings/ProfileApprovalShared';

const HOSPITAL_COMPARE_FIELDS: ProfileFieldDescriptor[] = [
  { key: 'name', label: 'Hospital Name' },
  { key: 'registrationNumber', label: 'Registration Number' },
  { key: 'facilityType', label: 'Hospital Type' },
  { key: 'location', label: 'Street / Address' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'phone', label: 'Primary Phone' },
  { key: 'emergencyPhone', label: 'Emergency Phone' },
  { key: 'email', label: 'Official Email' },
  { key: 'websiteUrl', label: 'Website' },
  { key: 'contactPersonName', label: 'Contact Person' },
  { key: 'description', label: 'Hospital Description' },
  { key: 'specialties', label: 'Specialties' },
  { key: 'facilitiesJson', label: 'Facilities' },
  { key: 'maternityServicesJson', label: 'Medical & Maternity Services' },
  { key: 'registrationCertificateUrl', label: 'Registration Certificate' },
  { key: 'verificationDocumentsUrl', label: 'Verification Documents' },
];

const COMPANY_COMPARE_FIELDS: ProfileFieldDescriptor[] = [
  { key: 'name', label: 'Company Name' },
  { key: 'registrationNumber', label: 'Registration / CIN Number' },
  { key: 'industry', label: 'Industry' },
  { key: 'companySize', label: 'Company Size' },
  { key: 'address', label: 'Company Address' },
  { key: 'location', label: 'Primary Location' },
  { key: 'contactPerson', label: 'Contact Person' },
  { key: 'contactEmail', label: 'Contact Email' },
  { key: 'contactPhone', label: 'Contact Phone' },
  { key: 'website', label: 'Website' },
  { key: 'description', label: 'Company Description' },
  { key: 'hiringInfo', label: 'Hiring Information' },
  { key: 'logoUrl', label: 'Company Logo' },
  { key: 'verificationDocumentsUrl', label: 'Verification Documents' },
];

export const AdminProfileApprovalsPanel: React.FC<{
  onStatusChange?: (message: string) => void;
}> = ({ onStatusChange }) => {
  const [revisions, setRevisions] = useState<ProfileRevisionItem[]>([]);
  const [hospitalRegistrations, setHospitalRegistrations] = useState<any[]>([]);
  const [hospitalSummary, setHospitalSummary] = useState<{ total: number; pending: number; approved: number; rejected: number }>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [counts, setCounts] = useState<any>({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [orgTypeFilter, setOrgTypeFilter] = useState<'ALL' | 'HOSPITAL' | 'COMPANY'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'>('PENDING_APPROVAL');
  const [search, setSearch] = useState('');

  const [selectedRevision, setSelectedRevision] = useState<any | null>(null);
  const [selectedHospitalReg, setSelectedHospitalReg] = useState<any | null>(null);
  const [detailComparison, setDetailComparison] = useState<any[] | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [rejectingRevision, setRejectingRevision] = useState<any | null>(null);
  const [rejectingHospitalReg, setRejectingHospitalReg] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const fetchRevisions = async () => {
    setLoading(true);
    setError('');
    try {
      const [revRes, hospRes] = await Promise.all([
        api.getAdminProfileRevisions({
          organizationType: orgTypeFilter,
          status: statusFilter,
          search: search.trim() || undefined,
        }),
        orgTypeFilter !== 'COMPANY' && typeof api.getAdminHospitalRegistrations === 'function'
          ? api
              .getAdminHospitalRegistrations({
                status: statusFilter,
                search: search.trim() || undefined,
              })
              .catch(() => ({ registrations: [], summary: { total: 0, pending: 0, approved: 0, rejected: 0 } }))
          : Promise.resolve({ registrations: [], summary: { total: 0, pending: 0, approved: 0, rejected: 0 } }),
      ]);
      setRevisions(revRes.revisions || []);
      if (revRes.counts) {
        setCounts(revRes.counts);
      }
      setHospitalRegistrations(hospRes?.registrations || []);
      if (hospRes?.summary) {
        setHospitalSummary(hospRes.summary);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load profile approval requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRevisions();
  }, [orgTypeFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRevisions();
  };

  const handleOpenDetail = async (rev: ProfileRevisionItem) => {
    setSelectedRevision(rev);
    setAdminNotes('');
    setDetailComparison(null);
    setLoadingDetail(true);
    try {
      const res = await api.getAdminProfileRevision(rev.id);
      if (res.revision) setSelectedRevision(res.revision);
      setDetailComparison(res.comparison || null);
    } catch {
      // Fall back to list snapshot already present on row
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleApprove = async (revId: string, notes?: string) => {
    setActionBusyId(revId);
    setError('');
    try {
      const res = await api.approveAdminProfileRevision(revId, notes);
      onStatusChange?.(res.message || 'Profile revision approved and published.');
      setSelectedRevision(null);
      await fetchRevisions();
    } catch (err: any) {
      setError(err.message || 'Failed to approve profile revision.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingRevision) return;
    if (!rejectionReason.trim()) {
      setRejectError('A clear rejection reason is required so the organization knows what to fix.');
      return;
    }
    setActionBusyId(rejectingRevision.id);
    setRejectError('');
    try {
      const res = await api.rejectAdminProfileRevision(
        rejectingRevision.id,
        rejectionReason.trim(),
        adminNotes.trim() || undefined
      );
      onStatusChange?.(res.message || 'Profile revision rejected with feedback.');
      setRejectingRevision(null);
      setRejectionReason('');
      setSelectedRevision(null);
      await fetchRevisions();
    } catch (err: any) {
      setRejectError(err.message || 'Failed to reject profile revision.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApproveHospitalRegistration = async (hospId: string) => {
    setActionBusyId(hospId);
    setError('');
    try {
      const res = await api.decideAdminHospitalRegistration(hospId, {
        verificationStatus: 'APPROVED',
        isVerified: true,
      });
      onStatusChange?.(res.message || 'Hospital registration approved and activated.');
      setSelectedHospitalReg(null);
      await fetchRevisions();
    } catch (err: any) {
      setError(err.message || 'Failed to approve hospital registration.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmRejectHospitalRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingHospitalReg) return;
    if (!rejectionReason.trim()) {
      setRejectError('A clear rejection reason is required so the hospital knows what to address.');
      return;
    }
    setActionBusyId(rejectingHospitalReg.id);
    setRejectError('');
    try {
      const res = await api.decideAdminHospitalRegistration(rejectingHospitalReg.id, {
        verificationStatus: 'REJECTED',
        isVerified: false,
        rejectionReason: rejectionReason.trim(),
      });
      onStatusChange?.(res.message || 'Hospital registration rejected with feedback.');
      setRejectingHospitalReg(null);
      setRejectionReason('');
      setSelectedHospitalReg(null);
      await fetchRevisions();
    } catch (err: any) {
      setRejectError(err.message || 'Failed to reject hospital registration.');
    } finally {
      setActionBusyId(null);
    }
  };

  const currentSnapshot =
    selectedRevision?.previousData || selectedRevision?.previousSnapshot || {};
  const proposedSnapshot =
    selectedRevision?.proposedData || selectedRevision?.proposedSnapshot || {};

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F1ECEE] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#A84F70]" />
              <h2 className="font-serif text-xl font-bold text-[#243B5A]">
                Profile Approval Requests
              </h2>
            </div>
            <p className="text-xs text-[#525666] mt-1">
              Review submitted hospital and recruiter company profile changes side by side before publishing them live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold">
              Pending: {(counts.pending ?? 0) + (hospitalSummary.pending ?? 0)}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              Approved: {(counts.approved ?? 0) + (hospitalSummary.approved ?? 0)}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              Rejected: {(counts.rejected ?? 0) + (hospitalSummary.rejected ?? 0)}
            </span>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Organization Type Filter */}
            <div className="inline-flex rounded-xl bg-[#FAF7F8] p-1 border border-[#E9E4E5] text-xs">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'HOSPITAL', label: 'Hospitals' },
                { key: 'COMPANY', label: 'Companies / Recruiters' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setOrgTypeFilter(opt.key as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                    orgTypeFilter === opt.key
                      ? 'bg-[#243B5A] text-white'
                      : 'text-[#525666] hover:text-[#243B5A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <div className="inline-flex rounded-xl bg-[#FAF7F8] p-1 border border-[#E9E4E5] text-xs">
              {[
                { key: 'ALL', label: 'All' },
                { key: 'PENDING_APPROVAL', label: 'Pending' },
                { key: 'APPROVED', label: 'Approved' },
                { key: 'REJECTED', label: 'Rejected' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                    statusFilter === opt.key
                      ? 'bg-[#A84F70] text-white'
                      : 'text-[#525666] hover:text-[#243B5A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search hospital, company, or submitter..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-xl border border-[#DDD5D7] bg-white text-xs text-[#243B5A] w-64 focus:outline-none focus:border-[#A84F70]"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={fetchRevisions}
              className="p-2 rounded-xl border border-[#DDD5D7] text-[#243B5A] hover:bg-[#FAF7F8]"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </form>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#A84F70]" />
          </div>
        ) : (
          <div className="space-y-6">
            {orgTypeFilter !== 'COMPANY' && hospitalRegistrations.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#243B5A] flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#A84F70]" />
                    <span>Hospital Self-Registration Requests ({hospitalRegistrations.length})</span>
                  </h3>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-[#EFE9EB]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E9E4E5] bg-[#FAF7F8] text-[#525666]">
                        <th className="py-3 px-3 font-bold">Hospital &amp; Reg. No</th>
                        <th className="py-3 px-3 font-bold">Contact Person</th>
                        <th className="py-3 px-3 font-bold">Email &amp; Phone</th>
                        <th className="py-3 px-3 font-bold">Address</th>
                        <th className="py-3 px-3 font-bold">Submitted</th>
                        <th className="py-3 px-3 font-bold">Status</th>
                        <th className="py-3 px-3 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECEE]">
                      {hospitalRegistrations.map((h) => {
                        const normalizedStatus = (h.verificationStatus || (h.isVerified ? 'APPROVED' : 'PENDING_APPROVAL')).toUpperCase();
                        const isPendingHosp = normalizedStatus === 'PENDING' || normalizedStatus === 'PENDING_APPROVAL';
                        const busy = actionBusyId === h.id;
                        return (
                          <tr key={h.id} className="hover:bg-[#FFFCFA]">
                            <td className="py-3 px-3">
                              <div className="font-bold text-[#243B5A]">{h.name}</div>
                              <div className="text-[11px] text-[#525666]">
                                Reg: {h.registrationNumber || 'Not Provided'} • {h.facilityType || 'HOSPITAL'}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#243B5A]">
                              {h.contactPersonName || 'Hospital Admin'}
                            </td>
                            <td className="py-3 px-3 text-[#525666]">
                              <div>{h.email || '—'}</div>
                              <div className="text-[11px]">{h.phone || '—'}</div>
                            </td>
                            <td className="py-3 px-3 text-[#525666]">
                              {[h.location, h.city, h.state].filter(Boolean).join(', ') || '—'}
                            </td>
                            <td className="py-3 px-3 text-[#525666]">
                              {h.createdAt ? new Date(h.createdAt).toLocaleDateString() : '—'}
                            </td>
                            <td className="py-3 px-3">
                              <ApprovalStatusBadge
                                status={
                                  isPendingHosp
                                    ? 'PENDING_APPROVAL'
                                    : normalizedStatus === 'VERIFIED' || normalizedStatus === 'APPROVED'
                                    ? 'APPROVED'
                                    : normalizedStatus
                                }
                              />
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedHospitalReg(h)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DDD5D7] text-[#243B5A] font-bold hover:bg-[#FAF7F8]"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View</span>
                                </button>
                                {isPendingHosp && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleApproveHospitalRegistration(h.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        setRejectingHospitalReg(h);
                                        setRejectionReason('');
                                        setRejectError('');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 disabled:opacity-50"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {revisions.length === 0 && (orgTypeFilter === 'COMPANY' || hospitalRegistrations.length === 0) ? (
              <div className="py-12 text-center bg-[#FAF7F8] rounded-2xl border border-[#EFE9EB]">
                <ShieldCheck className="w-8 h-8 text-[#A84F70] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#243B5A]">No profile or hospital approval requests match these filters</p>
                <p className="text-xs text-[#525666] mt-1">
                  Switch status filters above to view approved or rejected history.
                </p>
              </div>
            ) : revisions.length > 0 ? (
              <div className="space-y-2">
                {hospitalRegistrations.length > 0 && orgTypeFilter !== 'COMPANY' && (
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#243B5A]">
                    Submitted Profile Update Revisions ({revisions.length})
                  </h3>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#525666]">
                  <th className="py-3 px-3 font-bold">Organization</th>
                  <th className="py-3 px-3 font-bold">Type</th>
                  <th className="py-3 px-3 font-bold">Revision</th>
                  <th className="py-3 px-3 font-bold">Submitted By</th>
                  <th className="py-3 px-3 font-bold">Modified Fields</th>
                  <th className="py-3 px-3 font-bold">Status</th>
                  <th className="py-3 px-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECEE]">
                {revisions.map((rev) => {
                  const isPending = rev.status === 'PENDING_APPROVAL';
                  const busy = actionBusyId === rev.id;
                  return (
                    <tr key={rev.id} className="hover:bg-[#FFFCFA]">
                      <td className="py-3.5 px-3 font-bold text-[#243B5A]">
                        <div>{rev.organizationName}</div>
                        <div className="text-[11px] font-normal text-[#525666]">
                          {rev.submittedAt ? new Date(rev.submittedAt).toLocaleString() : '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F0F8] text-[#243B5A] font-bold">
                          <Building2 className="w-3 h-3" />
                          {rev.organizationType === 'HOSPITAL' ? 'Hospital' : 'Company'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#243B5A]">
                        #{rev.revisionNumber}
                      </td>
                      <td className="py-3.5 px-3 text-[#525666]">
                        <div className="font-semibold text-[#243B5A]">{rev.submittedByName || '—'}</div>
                        <div className="text-[11px]">{rev.submittedByEmail || ''}</div>
                      </td>
                      <td className="py-3.5 px-3 text-[#525666] max-w-xs">
                        {rev.changedFields && rev.changedFields.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {rev.changedFields.slice(0, 4).map((f) => (
                              <span key={f} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                                {f}
                              </span>
                            ))}
                            {rev.changedFields.length > 4 && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                +{rev.changedFields.length - 4} more
                              </span>
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <ApprovalStatusBadge status={rev.status} />
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(rev)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DDD5D7] text-[#243B5A] font-bold hover:bg-[#FAF7F8]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isPending ? 'Compare Changes' : 'View Details'}</span>
                          </button>

                          {isPending && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApprove(rev.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setRejectingRevision(rev);
                                  setRejectionReason('');
                                  setRejectError('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Compare Changes / View Details Modal */}
      {selectedRevision && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E9E4E5]">
            <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-[#E9E4E5] flex items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    {selectedRevision.organizationName} — Revision #{selectedRevision.revisionNumber}
                  </h3>
                  <ApprovalStatusBadge status={selectedRevision.status} />
                </div>
                <p className="text-xs text-[#525666] mt-0.5">
                  Submitted by {selectedRevision.submittedByName || selectedRevision.submittedByEmail} on{' '}
                  {selectedRevision.submittedAt
                    ? new Date(selectedRevision.submittedAt).toLocaleString()
                    : '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRevision(null)}
                className="p-2 rounded-xl hover:bg-[#FAF7F8] text-[#525666]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {selectedRevision.rejectionReason && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs">
                  <strong>Rejection Reason:</strong> {selectedRevision.rejectionReason}
                </div>
              )}

              {loadingDetail ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#A84F70]" />
                </div>
              ) : detailComparison && detailComparison.length > 0 ? (
                <div className="rounded-2xl border border-[#E9E4E5] overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F8] text-[#525666] border-b border-[#E9E4E5]">
                        <th className="py-2.5 px-4 font-bold w-44">Field</th>
                        <th className="py-2.5 px-4 font-bold">Currently Approved Value</th>
                        <th className="py-2.5 px-4 font-bold">Proposed New Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECEE]">
                      {detailComparison.map((row: any) => (
                        <tr key={row.field} className={row.changed ? 'bg-amber-50/50' : 'bg-white'}>
                          <td className="py-2.5 px-4 font-semibold text-[#243B5A] align-top">
                            <span>{row.label || row.field}</span>
                            {row.changed && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                                Changed
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-[#525666] align-top break-words max-w-xs">
                            {row.oldValue || '—'}
                          </td>
                          <td
                            className={`py-2.5 px-4 align-top break-words max-w-xs ${
                              row.changed ? 'font-bold text-[#243B5A]' : 'text-[#525666]'
                            }`}
                          >
                            {row.newValue || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ProfileDiffPreviewTable
                  fields={
                    selectedRevision.organizationType === 'HOSPITAL'
                      ? HOSPITAL_COMPARE_FIELDS
                      : COMPANY_COMPARE_FIELDS
                  }
                  currentData={currentSnapshot}
                  proposedData={proposedSnapshot}
                />
              )}

              {selectedRevision.status === 'PENDING_APPROVAL' && (
                <div className="space-y-3 pt-2 border-t border-[#E9E4E5]">
                  <div>
                    <label className="block text-xs font-bold text-[#243B5A] mb-1">
                      Optional Admin Review Notes
                    </label>
                    <input
                      type="text"
                      placeholder="Optional internal / audit remark..."
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedRevision(null)}
                      className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingRevision(selectedRevision);
                        setRejectionReason('');
                        setRejectError('');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === selectedRevision.id}
                      onClick={() => handleApprove(selectedRevision.id, adminNotes.trim() || undefined)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve &amp; Publish Profile</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingRevision && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReject}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-lg font-bold text-[#243B5A]">
                Reject Profile Revision #{rejectingRevision.revisionNumber}
              </h4>
              <button
                type="button"
                onClick={() => setRejectingRevision(null)}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F8]"
              >
                <X className="w-4 h-4 text-[#525666]" />
              </button>
            </div>
            <p className="text-xs text-[#525666]">
              Provide a clear reason for <strong>{rejectingRevision.organizationName}</strong>. Their currently
              approved profile will remain untouched, and they will be notified to resubmit.
            </p>
            {rejectError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {rejectError}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Admin Rejection Reason *
              </label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Updated registration certificate could not be verified. Please attach a clear PDF."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A] focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingRevision(null)}
                className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectingRevision.id}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                {actionBusyId === rejectingRevision.id ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Hospital Self-Registration Inspection Modal */}
      {selectedHospitalReg && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E9E4E5] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#E9E4E5] pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">{selectedHospitalReg.name}</h3>
                <p className="text-xs text-[#525666] mt-0.5">
                  Reg. No: {selectedHospitalReg.registrationNumber || 'Not Provided'} • Submitted{' '}
                  {selectedHospitalReg.createdAt ? new Date(selectedHospitalReg.createdAt).toLocaleString() : '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHospitalReg(null)}
                className="p-1.5 rounded-xl hover:bg-[#FAF7F8] text-[#525666]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="text-[11px] font-bold text-[#525666]">Contact Person</div>
                <div className="font-bold text-[#243B5A] mt-0.5">{selectedHospitalReg.contactPersonName || '—'}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="text-[11px] font-bold text-[#525666]">Email &amp; Phone</div>
                <div className="font-bold text-[#243B5A] mt-0.5">{selectedHospitalReg.email || '—'}</div>
                <div className="text-[11px] text-[#525666]">{selectedHospitalReg.phone || '—'}</div>
              </div>
              <div className="p-3 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB] sm:col-span-2">
                <div className="text-[11px] font-bold text-[#525666]">Full Address</div>
                <div className="font-semibold text-[#243B5A] mt-0.5">
                  {[selectedHospitalReg.location, selectedHospitalReg.city, selectedHospitalReg.state].filter(Boolean).join(', ') || '—'}
                </div>
              </div>
              {selectedHospitalReg.specialties && (
                <div className="p-3 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB] sm:col-span-2">
                  <div className="text-[11px] font-bold text-[#525666]">Specialties &amp; Overview</div>
                  <div className="text-[#243B5A] mt-0.5">{selectedHospitalReg.specialties}</div>
                  {selectedHospitalReg.description && (
                    <div className="text-[#525666] mt-1">{selectedHospitalReg.description}</div>
                  )}
                </div>
              )}
              {(selectedHospitalReg.registrationCertificateUrl || selectedHospitalReg.verificationDocumentsUrl) && (
                <div className="p-3 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/30 sm:col-span-2 space-y-1">
                  <div className="text-[11px] font-bold text-[#243B5A]">Submitted Documents</div>
                  <div className="flex flex-wrap gap-3">
                    {selectedHospitalReg.registrationCertificateUrl && (
                      <a
                        href={selectedHospitalReg.registrationCertificateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#A84F70] underline"
                      >
                        Registration Certificate
                      </a>
                    )}
                    {selectedHospitalReg.verificationDocumentsUrl && (
                      <a
                        href={selectedHospitalReg.verificationDocumentsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#A84F70] underline"
                      >
                        Additional Verification Document
                      </a>
                    )}
                  </div>
                </div>
              )}
              {selectedHospitalReg.rejectionReason && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 sm:col-span-2">
                  <div className="text-[11px] font-bold">Rejection Reason</div>
                  <div className="mt-0.5">{selectedHospitalReg.rejectionReason}</div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9E4E5]">
              <button
                type="button"
                onClick={() => setSelectedHospitalReg(null)}
                className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]"
              >
                Close
              </button>
              {((selectedHospitalReg.verificationStatus || '').toUpperCase() === 'PENDING' ||
                (selectedHospitalReg.verificationStatus || '').toUpperCase() === 'PENDING_APPROVAL' ||
                !selectedHospitalReg.verificationStatus) && (
                <>
                  <button
                    type="button"
                    disabled={actionBusyId === selectedHospitalReg.id}
                    onClick={() => {
                      setRejectingHospitalReg(selectedHospitalReg);
                      setRejectionReason('');
                      setRejectError('');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === selectedHospitalReg.id}
                    onClick={() => handleApproveHospitalRegistration(selectedHospitalReg.id)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Hospital</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hospital Registration Rejection Reason Modal */}
      {rejectingHospitalReg && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmRejectHospitalRegistration}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-lg font-bold text-[#243B5A]">
                Reject Hospital Registration
              </h4>
              <button
                type="button"
                onClick={() => setRejectingHospitalReg(null)}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F8]"
              >
                <X className="w-4 h-4 text-[#525666]" />
              </button>
            </div>
            <p className="text-xs text-[#525666]">
              Provide a clear rejection reason for <strong>{rejectingHospitalReg.name}</strong>. Their submitted
              information will be preserved and they will be notified.
            </p>
            {rejectError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {rejectError}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-[#243B5A] mb-1">
                Rejection Reason *
              </label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Registration certificate scan is unreadable or hospital registration number could not be verified."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs text-[#243B5A] focus:outline-none focus:border-rose-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingHospitalReg(null)}
                className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === rejectingHospitalReg.id}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                {actionBusyId === rejectingHospitalReg.id ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
