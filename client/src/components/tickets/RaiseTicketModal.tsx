import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { LifeSituation, TicketCategory } from '../../types';
import {
  X,
  FileQuestion,
  ShieldCheck,
  Upload,
  AlertCircle,
  CheckCircle2,
  Building,
  Briefcase,
  Calendar,
  Baby,
  Award,
  Loader2,
  FileText,
} from 'lucide-react';

interface RaiseTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTicketCreated?: (ticket: any) => void;
}

interface CategoryConfig {
  id: TicketCategory;
  label: string;
  description: string;
  badge: string;
}

// Category 1: Currently Pregnant
const PREGNANT_CATEGORIES: CategoryConfig[] = [
  {
    id: 'CHANGE_TO_MATERNITY',
    label: '1. Change to Maternity Leave',
    description: 'Baby has arrived; transition your dashboard from prenatal care to postpartum wellness, baby care, and parental benefits.',
    badge: 'Maternity Transition',
  },
  {
    id: 'CHANGE_TO_TRYING_JOB',
    label: '2. Change to Trying for a Job',
    description: 'Transition to active career restart, returnships, skill building, and professional matchmaking.',
    badge: 'Job Search Readiness',
  },
  {
    id: 'JOB_JOINED',
    label: '3. Change to Job Joined',
    description: 'Report that you have accepted an offer and joined an employer for administrative placement verification.',
    badge: 'Placement Verification',
  },
];

// Category 2: Currently on Maternity Leave
const MATERNITY_CATEGORIES: CategoryConfig[] = [
  {
    id: 'CHANGE_TO_TRYING_JOB',
    label: '1. Change to Trying for a Job',
    description: 'Transition from maternity leave to active career return, returnships, and interview opportunities.',
    badge: 'Return to Work',
  },
  {
    id: 'JOB_JOINED',
    label: '2. Change to Job Joined',
    description: 'Report that you have accepted an offer and joined an employer for administrative placement verification.',
    badge: 'Placement Verification',
  },
  {
    id: 'PROFILE_CORRECTION',
    label: '3. Other Profile Correction',
    description: 'Request an administrative correction to your contact info, previous background, or profile details.',
    badge: 'Profile Correction',
  },
];

// Category 3: Currently on Career Break
const CAREER_BREAK_CATEGORIES: CategoryConfig[] = [
  {
    id: 'CHANGE_TO_TRYING_JOB',
    label: '1. Change to Trying for a Job',
    description: 'Transition your journey to active return-to-work mode, returnships, and Career Gap Passport™ verification.',
    badge: 'Return to Work',
  },
  {
    id: 'JOB_JOINED',
    label: '2. Change to Job Joined',
    description: 'Report that you have secured employment and joined an employer for administrative placement verification.',
    badge: 'Placement Verification',
  },
  {
    id: 'PROFILE_CORRECTION',
    label: '3. Other Profile Correction',
    description: 'Request an administrative correction to your career gap, previous employment, or contact details.',
    badge: 'Profile Correction',
  },
];

// Category 4: Returning After Maternity Leave
const MATERNITY_RETURN_CATEGORIES: CategoryConfig[] = [
  {
    id: 'CHANGE_TO_TRYING_JOB',
    label: '1. Change to Trying for a Job',
    description: 'Transition your journey to active return-to-work mode, returnships, and interview matching.',
    badge: 'Return to Work',
  },
  {
    id: 'JOB_JOINED',
    label: '2. Change to Job Joined',
    description: 'Report that you have secured employment and joined an employer for administrative placement verification.',
    badge: 'Placement Verification',
  },
  {
    id: 'PROFILE_CORRECTION',
    label: '3. Other Profile Correction',
    description: 'Request an administrative correction to your profile information.',
    badge: 'Profile Correction',
  },
];

export const RaiseTicketModal: React.FC<RaiseTicketModalProps> = ({
  isOpen,
  onClose,
  onTicketCreated,
}) => {
  const { user } = useAuth();

  // Fresh journey verification states
  const [loadingJourney, setLoadingJourney] = useState(true);
  const [journeyError, setJourneyError] = useState<string | null>(null);
  const [verifiedJourney, setVerifiedJourney] = useState<LifeSituation | null>(null);

  // Form states
  const [category, setCategory] = useState<TicketCategory>('CHANGE_TO_TRYING_JOB');
  const [reason, setReason] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  // Job Joined specific fields
  const [employerName, setEmployerName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [employmentType, setEmploymentType] = useState('Full-Time');
  const [referenceDetails, setReferenceDetails] = useState('');

  // Profile correction specific fields
  const [correctionTarget, setCorrectionTarget] = useState('Previous Employer Details');
  const [correctedValue, setCorrectedValue] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successTicket, setSuccessTicket] = useState<any | null>(null);

  const getCategoriesForJourney = (j: LifeSituation | string): CategoryConfig[] => {
    switch (j) {
      case 'PREGNANT':
        return PREGNANT_CATEGORIES;
      case 'MATERNITY_LEAVE':
        return MATERNITY_CATEGORIES;
      case 'MATERNITY_RETURN':
        return MATERNITY_RETURN_CATEGORIES;
      case 'CAREER_BREAK':
      case 'CAREER_BREAK_RETURN':
      case 'CAREGIVER_BREAK':
      default:
        return CAREER_BREAK_CATEGORIES;
    }
  };

  const getJourneyLabel = (j: string) => {
    switch (j) {
      case 'PREGNANT':
        return 'Currently Pregnant';
      case 'MATERNITY_LEAVE':
        return 'Currently on Maternity Leave';
      case 'CAREER_BREAK':
      case 'CAREER_BREAK_RETURN':
        return 'Women on Career Break';
      case 'MATERNITY_RETURN':
        return 'Returning After Maternity Leave';
      case 'CAREGIVER_BREAK':
        return 'Family or Caregiving Break';
      default:
        return j.replace(/_/g, ' ');
    }
  };

  // Dynamically retrieve authenticated user's actual database profile whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const fetchFreshUserJourney = async () => {
      setLoadingJourney(true);
      setJourneyError(null);

      try {
        let detectedJourney: LifeSituation | null = null;
        const targetUserId = user?.id || localStorage.getItem('careerbridge_user_id');

        // 1. Fetch from backend /api/auth/me
        try {
          const meRes = await api.getMe();
          if (meRes?.user?.profile?.lifeSituation) {
            detectedJourney = meRes.user.profile.lifeSituation as LifeSituation;
          }
        } catch {
          // non-blocking
        }

        // 2. Check in-memory authenticated user context
        if (!detectedJourney && user?.profile?.lifeSituation) {
          detectedJourney = user.profile.lifeSituation as LifeSituation;
        }

        if (!detectedJourney) {
          if (isMounted) {
            setJourneyError(
              'Unable to retrieve verified career journey for this account. Please refresh or verify your profile.'
            );
            setVerifiedJourney(null);
          }
          return;
        }

        if (isMounted) {
          setVerifiedJourney(detectedJourney);
          const allowed = getCategoriesForJourney(detectedJourney);
          if (allowed.length > 0) {
            setCategory(allowed[0].id);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setJourneyError(err.message || 'Failed to retrieve profile journey.');
        }
      } finally {
        if (isMounted) {
          setLoadingJourney(false);
        }
      }
    };

    fetchFreshUserJourney();
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  const availableCategories: CategoryConfig[] = verifiedJourney
    ? getCategoriesForJourney(verifiedJourney)
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!verifiedJourney) {
      setError('Cannot submit ticket: verified user journey is unavailable.');
      return;
    }

    let finalRequestedValue = '';
    const ticketPayload: any = {
      category,
      currentValue: getJourneyLabel(verifiedJourney),
      reason: reason.trim(),
    };

    if (category === 'CHANGE_TO_MATERNITY') {
      finalRequestedValue = 'Currently on Maternity Leave';
      ticketPayload.requestedValue = finalRequestedValue;
      if (attachmentName.trim()) {
        ticketPayload.attachmentName = attachmentName.trim();
      }
    } else if (category === 'CHANGE_TO_TRYING_JOB') {
      finalRequestedValue = 'Trying for a Job (Return to Work)';
      ticketPayload.requestedValue = finalRequestedValue;
      if (attachmentName.trim()) {
        ticketPayload.attachmentName = attachmentName.trim();
      }
    } else if (category === 'JOB_JOINED') {
      if (!employerName.trim()) {
        setError('Please enter your new employer / company name.');
        return;
      }
      if (!jobTitle.trim()) {
        setError('Please enter your secured job title or role.');
        return;
      }
      if (!joiningDate) {
        setError('Please specify your employment joining date.');
        return;
      }
      finalRequestedValue = `${jobTitle.trim()} at ${employerName.trim()} | Type: ${employmentType} | Joining Date: ${joiningDate}`;
      ticketPayload.requestedValue = finalRequestedValue;
      ticketPayload.employerName = employerName.trim();
      ticketPayload.jobTitle = jobTitle.trim();
      ticketPayload.joiningDate = joiningDate;
      ticketPayload.employmentType = employmentType;
      ticketPayload.referenceDetails = referenceDetails.trim() || undefined;
      ticketPayload.attachmentName = referenceDetails.trim() || undefined;
    } else if (category === 'PROFILE_CORRECTION') {
      if (!correctedValue.trim()) {
        setError('Please enter the corrected information value.');
        return;
      }
      finalRequestedValue = `[${correctionTarget}] ${correctedValue.trim()}`;
      ticketPayload.requestedValue = finalRequestedValue;
      if (attachmentName.trim()) {
        ticketPayload.attachmentName = attachmentName.trim();
      }
    }

    if (reason.trim().length < 5) {
      setError('Please provide a reason with at least 5 characters for administrator review.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createSupportTicket(ticketPayload);
      setSuccessTicket(res.ticket);
      if (onTicketCreated) onTicketCreated(res.ticket);
    } catch (err: any) {
      setError(err.message || "We couldn't submit your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSuccessTicket(null);
    setReason('');
    setEmployerName('');
    setJobTitle('');
    setJoiningDate('');
    setEmploymentType('Full-Time');
    setReferenceDetails('');
    setCorrectedValue('');
    setAttachmentName('');
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E9E4E5] max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E9E4E5]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center border border-[#D58AA0]/30 shadow-xs">
              <FileQuestion className="w-5 h-5 text-[#A84F70]" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                Raise a Platform Request
              </h3>
              <p className="text-xs text-[#525666]">
                Support Ticket for Administrator Review & Verification
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="p-1.5 rounded-xl hover:bg-[#F8E8ED] text-[#525666] hover:text-[#243B5A] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loadingJourney ? (
          /* Loading State: Verifying journey from backend API */
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#A84F70] animate-spin mx-auto" />
            <div className="font-bold text-xs text-[#243B5A]">
              Retrieving verified user journey from database...
            </div>
            <p className="text-[11px] text-[#525666]">
              Loading permitted ticket categories for your profile.
            </p>
          </div>
        ) : journeyError ? (
          /* Error State: No journey retrieved - Do not show incorrect default options */
          <div className="py-6 space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">Verified Journey Not Found</div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  {journeyError}
                </p>
              </div>
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        ) : successTicket ? (
          /* Success Screen */
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto border-2 border-emerald-300">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                Ticket Created: {successTicket.ticketNumber}
              </span>
              <h4 className="font-serif text-xl font-bold text-[#243B5A] mt-2">
                Request Submitted for Administrator Review
              </h4>
              <p className="text-xs text-[#525666] max-w-md mx-auto leading-relaxed">
                Your request has been forwarded to the Administrator Support Console with status{' '}
                <strong className="text-[#243B5A]">Pending</strong>. Once an administrator verifies and approves the request, your profile or placement status will be updated.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-left text-xs space-y-2 max-w-md mx-auto">
              <div className="flex justify-between">
                <span className="text-[#525666]">Request Type:</span>
                <span className="font-bold text-[#243B5A]">{successTicket.category.replace(/_/g, ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#525666]">Requested Value:</span>
                <span className="font-bold text-[#A84F70]">{successTicket.requestedValue}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#525666]">Submission Date:</span>
                <span className="font-medium text-[#243B5A]">
                  {new Date(successTicket.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="px-6 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
            >
              Done & Return to Dashboard
            </button>
          </div>
        ) : (
          /* Submission Form with Dynamic Options */
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span className="text-xs font-medium">{error}</span>
              </div>
            )}

            {/* Verified Current Journey Indicator */}
            <div className="p-3.5 rounded-2xl bg-[#E8F0F8]/60 border border-[#7696B8]/30 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#243B5A] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-[#243B5A] text-[11px]">
                  Verified Profile Journey:{' '}
                  <span className="text-[#A84F70] font-bold">
                    {verifiedJourney ? getJourneyLabel(verifiedJourney) : 'Verified Returner'}
                  </span>
                </div>
                <p className="text-[11px] text-[#525666] leading-relaxed">
                  Platform request options are strictly personalized for your authenticated journey. All requests require administrator verification before profile changes take effect.
                </p>
              </div>
            </div>

            {/* 1. Category Selection */}
            <div>
              <label className="block font-bold text-[#243B5A] mb-1.5">
                Select Platform Request <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                {availableCategories.map((opt) => {
                  const isSelected = category === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setCategory(opt.id)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#F8E8ED]/70 border-[#D58AA0] shadow-xs'
                          : 'bg-white border-[#E9E4E5] hover:border-[#D58AA0]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-[#A84F70] bg-[#A84F70]' : 'border-[#CBD5E1] bg-white'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span className={`font-bold text-xs ${isSelected ? 'text-[#A84F70]' : 'text-[#243B5A]'}`}>
                            {opt.label}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E9E4E5] text-[#525666]">
                          {opt.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#525666] mt-1 pl-5.5 leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Category-Specific Fields */}
            {category === 'CHANGE_TO_MATERNITY' && (
              <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
                <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
                  <Baby className="w-4 h-4 text-purple-700" />
                  <span>Target Dashboard: Currently on Maternity Leave</span>
                </div>
                <p className="text-[11px] text-purple-800 leading-relaxed">
                  Upon administrator approval, your account dashboard will transition to postpartum recovery, infant wellness guidance, childcare planning, and parental leave rights.
                </p>
              </div>
            )}

            {category === 'CHANGE_TO_TRYING_JOB' && (
              <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
                <div className="flex items-center gap-2 text-sky-900 font-bold text-xs">
                  <Briefcase className="w-4 h-4 text-sky-700" />
                  <span>Target Dashboard: Trying for a Job / Return to Work</span>
                </div>
                <p className="text-[11px] text-sky-800 leading-relaxed">
                  Upon administrator approval, your account will be activated for returnship matching, Career Gap Passport™ endorsement, skill refreshers, and direct applications to comeback-friendly employers.
                </p>
              </div>
            )}

            {category === 'JOB_JOINED' && (
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                  <Award className="w-4 h-4 text-emerald-700" />
                  <span>Employment Details for Placement Verification</span>
                </div>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Please provide your new employment confirmation details. An administrator will review and verify your details before officially updating your status to <strong>Placed Employee</strong>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Company Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Building className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. Infosys, TCS, Microsoft"
                        value={employerName}
                        onChange={(e) => setEmployerName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs focus:outline-none focus:border-[#7696B8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Job Title <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Briefcase className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. Senior Frontend Developer"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs focus:outline-none focus:border-[#7696B8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Date of Joining <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-3" />
                      <input
                        type="date"
                        required
                        value={joiningDate}
                        onChange={(e) => setJoiningDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs focus:outline-none focus:border-[#7696B8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Employment Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs font-semibold focus:outline-none focus:border-[#7696B8]"
                    >
                      <option value="Full-Time">Full-Time</option>
                      <option value="Part-Time">Part-Time</option>
                      <option value="Returnship to Permanent">Returnship to Permanent</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Supporting Document / Reference / Offer ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Offer Letter Reference #, Employee ID, or HR Verification Contact"
                      value={referenceDetails}
                      onChange={(e) => setReferenceDetails(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>
                </div>
              </div>
            )}

            {category === 'PROFILE_CORRECTION' && (
              <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                <div className="font-bold text-[#243B5A] text-xs flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#A84F70]" />
                  <span>Specify Profile Information to Correct</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Information Field
                    </label>
                    <select
                      value={correctionTarget}
                      onChange={(e) => setCorrectionTarget(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs font-semibold focus:outline-none focus:border-[#7696B8]"
                    >
                      <option value="Previous Employer Details">Previous Employer Details</option>
                      <option value="Target Role & Skills">Target Role & Skills</option>
                      <option value="Legal Full Name">Legal Full Name</option>
                      <option value="Mobile Phone Number">Mobile Phone Number</option>
                      <option value="Career Gap Duration or Timeline">Career Gap Duration or Timeline</option>
                      <option value="Other Profile Detail">Other Profile Detail</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#243B5A] mb-1">
                      Correct / Updated Value <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 'Tata Consultancy Services' or 'Staff Engineer'"
                      value={correctedValue}
                      onChange={(e) => setCorrectedValue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] text-xs focus:outline-none focus:border-[#7696B8]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 3. Reason */}
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">
                Reason / Request Details <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                placeholder={
                  category === 'JOB_JOINED'
                    ? 'Please share details about your placement (e.g. secured offer through Career Bridge returnship program, joining date confirmed).'
                    : 'Please explain why this change is requested for administrative review.'
                }
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] focus:outline-none focus:border-[#7696B8] leading-relaxed"
              />
            </div>

            {/* 4. Optional Supporting Reference (for non-Job Joined) */}
            {category !== 'JOB_JOINED' && (
              <div>
                <label className="block font-bold text-[#243B5A] mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-[#46617E]" />
                    <span>Supporting Document / Reference Note (Optional)</span>
                  </span>
                  <span className="text-[10px] font-normal text-[#525666]">Encrypted & Private</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Discharge document #4421, Relieving letter ref, or credential link"
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-white text-[#243B5A] focus:outline-none focus:border-[#7696B8]"
                />
              </div>
            )}

            {/* Actions */}
            <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 text-[#525666] hover:text-[#243B5A] font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {submitting ? 'Submitting Request...' : 'Submit Platform Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
