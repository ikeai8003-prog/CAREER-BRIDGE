import React, { useState } from 'react';
import api from '../../services/api';
import {
  X,
  Briefcase,
  Building2,
  Calendar,
  FileCheck2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Send,
} from 'lucide-react';

interface ReportPlacementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ReportPlacementModal: React.FC<ReportPlacementModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [employer, setEmployer] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [placementDate, setPlacementDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!employer.trim() || !jobTitle.trim()) {
      setError('Please provide your Employer / Company name and Secured Job Title.');
      return;
    }

    setLoading(true);
    try {
      await api.submitPlacementRequest({
        employer: employer.trim(),
        jobTitle: jobTitle.trim(),
        placementDate: placementDate || undefined,
        notes: notes.trim() || undefined,
      });

      setSuccess(true);
      if (onSuccess) onSuccess();
      setTimeout(() => {
        setSuccess(false);
        onClose();
        setEmployer('');
        setJobTitle('');
        setNotes('');
      }, 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to submit placement confirmation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#E9E4E5] overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-2">
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>Alumni Milestone</span>
          </div>

          <h3 className="font-playfair text-xl sm:text-2xl font-bold text-white">
            Confirm Your Career Comeback
          </h3>
          <p className="text-xs text-[#E8F0F8] mt-1 leading-relaxed">
            Congratulations on securing employment! Submit your placement details for official Admin verification. Once verified, you will unlock candidate referrals and join our Placed Alumni network.
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="p-6 text-center space-y-3 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="font-playfair text-lg font-bold text-[#243B5A]">
                Placement Submitted for Verification!
              </h4>
              <p className="text-xs text-[#525666] max-w-sm mx-auto leading-relaxed">
                Your placement records have been routed to an Administrator for official verification. Once approved, your status will update to Placed Alumni.
              </p>
            </div>
          ) : (
            <>
              {/* Employer & Title */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">
                    Company / Employer Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={employer}
                      onChange={(e) => setEmployer(e.target.value)}
                      placeholder="e.g. InnovateTech Solutions, Infosys, TechCorp"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] focus:outline-none bg-[#FFFCFA]"
                    />
                    <Building2 className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">
                    Secured Job Title / Role <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Lead Cloud Architect, Senior Frontend Engineer"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] focus:outline-none bg-[#FFFCFA]"
                    />
                    <Briefcase className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">
                    Placement / Joining Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={placementDate}
                      onChange={(e) => setPlacementDate(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] focus:outline-none bg-[#FFFCFA]"
                    />
                    <Calendar className="w-4 h-4 text-[#525666] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">
                    Verification Notes or Proof (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Joined via returnship interview on Oct 2026. Official corporate email provided."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#243B5A] focus:outline-none bg-[#FFFCFA]"
                  />
                </div>
              </div>

              {/* Notice */}
              <div className="p-3 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/30 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[#525666] leading-relaxed">
                  <strong>Verification Requirement:</strong> Placed status is not automatically applied. An administrator will verify the submission before transitioning your profile to Placed Alumni and activating candidate referral features.
                </p>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {loading ? (
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 text-[#A84F70]" />
                      <span>Submit for Verification</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

