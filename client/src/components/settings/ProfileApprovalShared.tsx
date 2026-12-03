import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  XCircle,
} from 'lucide-react';

export type ProfileApprovalStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED' | 'NOT_SUBMITTED';

export interface ProfileRevisionItem {
  id: string;
  organizationType: 'HOSPITAL' | 'COMPANY';
  organizationId: string;
  organizationName: string;
  revisionNumber: number;
  status: ProfileApprovalStatus | string;
  previousData?: Record<string, any>;
  proposedData?: Record<string, any>;
  previousSnapshot?: Record<string, any>;
  proposedSnapshot?: Record<string, any>;
  changedFields?: string[];
  submittedByUserId?: string;
  submittedByName?: string;
  submittedByEmail?: string;
  submittedAt?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  adminNotes?: string;
}

export interface ProfileFieldDescriptor {
  key: string;
  label: string;
  type?: 'text' | 'list' | 'url';
}

export function formatSnapshotValue(value: any): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  return String(value);
}

export const ApprovalStatusBadge: React.FC<{ status?: string }> = ({ status }) => {
  const normalized = (status || 'APPROVED').toUpperCase();
  if (normalized === 'PENDING_APPROVAL') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-3.5 h-3.5" />
        Pending Admin Approval
      </span>
    );
  }
  if (normalized === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200">
        <XCircle className="w-3.5 h-3.5" />
        Revision Rejected
      </span>
    );
  }
  if (normalized === 'NOT_SUBMITTED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
        <AlertCircle className="w-3.5 h-3.5" />
        Not Submitted
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Approved Profile
    </span>
  );
};

export const ApprovalStatusBanner: React.FC<{
  status?: string;
  pendingRevision?: ProfileRevisionItem | null;
  latestRevision?: ProfileRevisionItem | null;
  onResubmit?: () => void;
}> = ({ status, pendingRevision, latestRevision, onResubmit }) => {
  const normalized = (status || 'APPROVED').toUpperCase();

  if (normalized === 'PENDING_APPROVAL' && pendingRevision) {
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-950">
              Profile Update Pending Admin Approval (Revision #{pendingRevision.revisionNumber})
            </p>
            <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
              Your currently approved profile remains active and visible below until an administrator approves or rejects your submitted changes
              {pendingRevision.changedFields?.length
                ? ` (${pendingRevision.changedFields.length} modified field${pendingRevision.changedFields.length === 1 ? '' : 's'})`
                : ''}
              .
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-amber-800 whitespace-nowrap">
          Submitted {pendingRevision.submittedAt ? new Date(pendingRevision.submittedAt).toLocaleString() : 'recently'}
        </span>
      </div>
    );
  }

  if (normalized === 'REJECTED' && latestRevision) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-rose-950">
              Last Profile Revision Rejected (Revision #{latestRevision.revisionNumber})
            </p>
            <p className="text-xs text-rose-900 mt-1">
              <strong className="font-semibold">Admin feedback:</strong>{' '}
              {latestRevision.rejectionReason || 'Please review the fields and submit updated verification details.'}
            </p>
            <p className="text-[11px] text-rose-800 mt-1">
              Your previously approved profile remains active. You can update the details and resubmit for approval.
            </p>
          </div>
        </div>
        {onResubmit && (
          <button
            type="button"
            onClick={onResubmit}
            className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-colors shrink-0"
          >
            Update &amp; Resubmit
          </button>
        )}
      </div>
    );
  }

  return null;
};

export const ProfileDiffPreviewTable: React.FC<{
  fields: ProfileFieldDescriptor[];
  currentData: Record<string, any>;
  proposedData: Record<string, any>;
}> = ({ fields, currentData, proposedData }) => {
  const rows = fields.map((field) => {
    const oldVal = formatSnapshotValue(currentData?.[field.key]);
    const newVal = formatSnapshotValue(proposedData?.[field.key]);
    const changed = oldVal !== newVal;
    return { ...field, oldVal, newVal, changed };
  });

  const changedCount = rows.filter((r) => r.changed).length;

  return (
    <div className="rounded-2xl border border-[#E9E4E5] overflow-hidden bg-white">
      <div className="px-4 py-3 bg-[#F6F1F2] border-b border-[#E9E4E5] flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-[#243B5A]">
          <Eye className="w-4 h-4 text-[#A84F70]" />
          <span>Side-by-Side Comparison Before Submission</span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#A84F70]/10 text-[#A84F70]">
          {changedCount} change{changedCount === 1 ? '' : 's'} detected
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FAF7F8] text-[#525666] border-b border-[#E9E4E5]">
              <th className="py-2.5 px-4 font-bold w-44">Field</th>
              <th className="py-2.5 px-4 font-bold">Currently Approved Value</th>
              <th className="py-2.5 px-4 font-bold">Proposed New Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1ECEE]">
            {rows.map((row) => (
              <tr key={row.key} className={row.changed ? 'bg-amber-50/40' : 'bg-white'}>
                <td className="py-2.5 px-4 font-semibold text-[#243B5A] align-top">
                  <div className="flex items-center gap-1.5">
                    <span>{row.label}</span>
                    {row.changed && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                        Modified
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2.5 px-4 text-[#525666] align-top break-words max-w-xs">
                  {row.oldVal}
                </td>
                <td
                  className={`py-2.5 px-4 align-top break-words max-w-xs ${
                    row.changed ? 'font-bold text-[#243B5A]' : 'text-[#525666]'
                  }`}
                >
                  {row.newVal}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ProfileRevisionHistoryList: React.FC<{
  history: ProfileRevisionItem[];
}> = ({ history }) => {
  if (!history || history.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <History className="w-4 h-4 text-[#A84F70]" />
        <h3 className="text-sm font-bold text-[#243B5A]">Approval Revision History</h3>
      </div>
      <div className="space-y-3">
        {history.map((rev) => (
          <div
            key={rev.id}
            className="p-3.5 rounded-2xl border border-[#EFE9EB] bg-[#FAF7F8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#243B5A]">Revision #{rev.revisionNumber}</span>
                <ApprovalStatusBadge status={rev.status} />
                {rev.changedFields && rev.changedFields.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#525666]">
                    <FileText className="w-3 h-3 text-[#46617E]" />
                    Updated: {rev.changedFields.join(', ')}
                  </span>
                )}
              </div>
              {rev.rejectionReason && (
                <p className="mt-1.5 text-rose-800 font-medium">
                  Rejection Reason: {rev.rejectionReason}
                </p>
              )}
              {rev.adminNotes && (
                <p className="mt-1 text-[#525666]">Admin Notes: {rev.adminNotes}</p>
              )}
            </div>
            <div className="text-[11px] text-[#525666] sm:text-right shrink-0">
              <div>
                Submitted {rev.submittedAt ? new Date(rev.submittedAt).toLocaleString() : '—'}
              </div>
              {rev.reviewedAt && (
                <div>Reviewed {new Date(rev.reviewedAt).toLocaleString()}</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
