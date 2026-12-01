import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { JobReferral, ReferralStatus } from '../../types';
import {
  Send,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Building2,
  Briefcase,
  ExternalLink,
  Plus,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { ReferCandidateModal } from './ReferCandidateModal';

interface MyReferralsSectionProps {
  onOpenReferModal?: () => void;
}

export const MyReferralsSection: React.FC<MyReferralsSectionProps> = () => {
  const [referrals, setReferrals] = useState<JobReferral[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReferModal, setShowReferModal] = useState(false);

  const fetchReferrals = async () => {
    try {
      setLoading(true);
      const res = await api.getMyReferrals();
      setReferrals(res.referrals || []);
    } catch (err) {
      console.warn('Failed to fetch referrals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferrals();
  }, []);

  const getStatusBadge = (status: ReferralStatus) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Verified
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <Clock className="w-3 h-3 text-blue-600" />
            Under Review
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle className="w-3 h-3 text-rose-600" />
            Rejected
          </span>
        );
      case 'PENDING':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" />
            Pending Verification
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] text-xs font-bold mb-2 border border-[#D58AA0]/40">
            <Sparkles className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Placed Employee Referral Network</span>
          </div>
          <h2 className="font-playfair text-2xl font-bold text-[#243B5A]">
            My Candidate Referrals
          </h2>
          <p className="text-xs text-[#525666] mt-1 max-w-xl leading-relaxed">
            Track the status of candidates you have referred. All submissions are reviewed and verified by Career Bridge Administrators to ensure safe, inclusive comeback opportunities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchReferrals}
            disabled={loading}
            className="p-2.5 rounded-xl border border-[#E9E4E5] hover:bg-[#F8E8ED] text-[#243B5A] text-xs font-bold transition-all shadow-2xs"
            title="Refresh referrals"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowReferModal(true)}
            className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-[#D58AA0]" />
            <span>Refer a Candidate</span>
          </button>
        </div>
      </div>

      {/* Referrals List Table */}
      <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
          <h3 className="font-serif text-base font-bold text-[#243B5A] flex items-center gap-2">
            <Send className="w-4 h-4 text-[#A84F70]" />
            <span>Referral Submission History ({referrals.length})</span>
          </h3>
          <span className="text-xs text-[#525666]">
            Administrator Verified
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-[#525666]">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#243B5A]" />
            <span>Loading your submitted referrals...</span>
          </div>
        ) : referrals.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto mb-3">
              <Send className="w-6 h-6" />
            </div>
            <h4 className="font-playfair text-base font-bold text-[#243B5A]">No Referrals Submitted Yet</h4>
            <p className="text-xs text-[#525666] mt-1 max-w-sm mx-auto">
              Help another female professional return to work by submitting a job opening at your organization.
            </p>
            <button
              onClick={() => setShowReferModal(true)}
              className="mt-4 px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-[#D58AA0]" />
              <span>Submit Your First Referral</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#525666] font-bold uppercase tracking-wider">
                  <th className="pb-3">Candidate</th>
                  <th className="pb-3">Company & Role</th>
                  <th className="pb-3">Location</th>
                  <th className="pb-3">Submitted</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Admin Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {referrals.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                    <td className="py-3 font-bold text-[#243B5A]">
                      <div>{r.candidateName}</div>
                      <div className="text-[10px] text-[#525666] font-normal">{r.candidateEmail}</div>
                    </td>
                    <td className="py-3">
                      <div className="font-bold text-[#243B5A] flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-[#46617E]" />
                        <span>{r.companyName}</span>
                      </div>
                      <div className="text-[11px] text-[#525666]">{r.jobTitle}</div>
                    </td>
                    <td className="py-3 text-[#525666]">{r.jobLocation || 'Flexible / Hybrid'}</td>
                    <td className="py-3 text-[#525666]">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3">
                      {getStatusBadge(r.status)}
                    </td>
                    <td className="py-3 text-[#525666] max-w-xs">
                      {r.adminRemarks ? (
                        <div className="p-2 rounded-lg bg-[#FFFCFA] border border-[#E9E4E5] text-[11px] text-[#243B5A]">
                          {r.adminRemarks}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#525666] italic">Awaiting review</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Refer Candidate Modal */}
      <ReferCandidateModal
        isOpen={showReferModal}
        onClose={() => setShowReferModal(false)}
        onReferralSubmitted={() => fetchReferrals()}
      />
    </div>
  );
};

