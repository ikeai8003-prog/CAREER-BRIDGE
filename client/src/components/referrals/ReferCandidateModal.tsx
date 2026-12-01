import React, { useState } from 'react';
import api from '../../services/api';
import {
  X,
  Send,
  Building2,
  Briefcase,
  Mail,
  User,
  MapPin,
  FileText,
  Link2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface ReferCandidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReferralSubmitted?: (referral: any) => void;
  onSuccess?: () => void;
  defaultCompany?: string;
}

export const ReferCandidateModal: React.FC<ReferCandidateModalProps> = ({
  isOpen,
  onClose,
  onReferralSubmitted,
  onSuccess,
  defaultCompany = '',
}) => {
  const [formData, setFormData] = useState({
    candidateName: '',
    candidateEmail: '',
    candidatePhone: '',
    companyName: defaultCompany || '',
    jobTitle: '',
    jobLocation: '',
    jobDescription: '',
    referralLink: '',
    additionalNotes: '',
  });

  React.useEffect(() => {
    if (defaultCompany && !formData.companyName) {
      setFormData((prev) => ({ ...prev, companyName: defaultCompany }));
    }
  }, [defaultCompany]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.candidateName.trim() || !formData.candidateEmail.trim()) {
      setError('Please provide candidate name and email address.');
      return;
    }

    if (!formData.companyName.trim() || !formData.jobTitle.trim()) {
      setError('Please provide company name and job title.');
      return;
    }

    if (!formData.jobDescription.trim() || formData.jobDescription.trim().length < 10) {
      setError('Please enter at least a brief description of the job opportunity.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.submitReferral(formData);
      setSuccess(true);
      if (onReferralSubmitted) onReferralSubmitted(res.referral);
      if (onSuccess) onSuccess();
      setTimeout(() => {
        setSuccess(false);
        onClose();
        setFormData({
          candidateName: '',
          candidateEmail: '',
          candidatePhone: '',
          companyName: '',
          jobTitle: '',
          jobLocation: '',
          jobDescription: '',
          referralLink: '',
          additionalNotes: '',
        });
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to submit candidate referral');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden my-8">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider mb-2 text-white">
            <Sparkles className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Placed Employee Alumni Contribution</span>
          </div>

          <h3 className="font-playfair text-xl sm:text-2xl font-bold text-white">
            Refer a Candidate
          </h3>
          <p className="text-xs text-[#E8F0F8] mt-1 leading-relaxed">
            As a successfully placed comeback professional, help open doors for other women re-entering the workforce.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>Referral submitted! Forwarded to Administrator for verification.</span>
            </div>
          )}

          {/* Section 1: Candidate Information */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-[#E9E4E5]">
              <User className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>1. Candidate Details</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Candidate Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.candidateName}
                  onChange={(e) => setFormData({ ...formData, candidateName: e.target.value })}
                  placeholder="e.g. Sneha Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Candidate Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={formData.candidateEmail}
                  onChange={(e) => setFormData({ ...formData, candidateEmail: e.target.value })}
                  placeholder="e.g. sneha.k@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Candidate Phone / Contact Details (Optional)
                </label>
                <input
                  type="text"
                  value={formData.candidatePhone}
                  onChange={(e) => setFormData({ ...formData, candidatePhone: e.target.value })}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Opportunity Details */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-[#243B5A] uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-[#E9E4E5]">
              <Briefcase className="w-3.5 h-3.5 text-[#46617E]" />
              <span>2. Job Opportunity Details</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  placeholder="e.g. InnovateTech Solutions / Your Current Employer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Job Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.jobTitle}
                  onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                  placeholder="e.g. Senior Frontend Engineer (Returnship)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Job Location
                </label>
                <input
                  type="text"
                  value={formData.jobLocation}
                  onChange={(e) => setFormData({ ...formData, jobLocation: e.target.value })}
                  placeholder="e.g. Bengaluru, India / Hybrid / Remote"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Job Description & Opportunity Details <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.jobDescription}
                  onChange={(e) => setFormData({ ...formData, jobDescription: e.target.value })}
                  placeholder="Briefly outline requirements, tech stack, team culture, and how this opening supports women returning after career pauses..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Referral Link or Portal URL (Optional)
                </label>
                <input
                  type="url"
                  value={formData.referralLink}
                  onChange={(e) => setFormData({ ...formData, referralLink: e.target.value })}
                  placeholder="https://company.com/careers/job-1024"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#243B5A] mb-1">
                  Additional Information or Personal Recommendation (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.additionalNotes}
                  onChange={(e) => setFormData({ ...formData, additionalNotes: e.target.value })}
                  placeholder="e.g. Worked with candidate previously; excellent communication and fast learner."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:ring-2 focus:ring-[#243B5A] bg-[#FFFCFA]"
                />
              </div>
            </div>
          </div>

          {/* Confirmation Disclosure Box */}
          <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/40 space-y-1.5 text-xs text-[#243B5A]">
            <div className="flex items-center gap-2 font-bold text-[#A84F70]">
              <ShieldCheck className="w-4 h-4 text-[#A84F70]" />
              <span>Administrator Review & Privacy Notice</span>
            </div>
            <p className="text-[11px] text-[#525666] leading-relaxed">
              Your referral will be formally reviewed and verified by the Career Bridge Administrator before matching. Submitting a referral does not count as proof of hiring. Candidate contact details are strictly kept private and only processed with candidate consent.
            </p>
          </div>

          {/* Submit Action */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#525666] hover:bg-[#F8E8ED] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || success}
              className="px-6 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-[#D58AA0]" />
              <span>{loading ? 'Submitting Referral...' : 'Submit Referral'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
