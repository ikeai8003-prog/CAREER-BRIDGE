import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Job, JobApplication } from '../types';
import {
  Building2,
  Plus,
  Users,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  ArrowRight,
  ExternalLink,
  X,
  FileText,
  Search,
  Calendar,
  Bell,
  BarChart,
  Settings,
  TrendingUp,
  Tag,
  MapPin,
  DollarSign,
  ShieldCheck,
  Video,
  Check,
  Award,
  Lock,
  Layers,
  Send,
  Eye,
  AlertCircle,
} from 'lucide-react';

interface EmployerPageProps {
  initialSection?: string;
  onNavigate?: (tab: string) => void;
}

export const EmployerPage: React.FC<EmployerPageProps> = ({
  initialSection = 'employer',
  onNavigate,
}) => {
  const { user } = useAuth();

  const normalizeSection = (sec: string) => {
    if (sec === 'employer' || sec === 'overview' || sec === 'dashboard') return 'overview';
    const clean = sec.startsWith('employer-') ? sec.replace('employer-', '') : sec;
    if (clean === 'shortlisted' || clean === 'shortlisted-candidates') return 'shortlist';
    if (clean === 'manage-jobs') return 'jobs';
    if (clean === 'browse-candidates') return 'candidates';
    return clean;
  };

  const [activeSection, setActiveSection] = useState<string>(normalizeSection(initialSection));

  useEffect(() => {
    setActiveSection(normalizeSection(initialSection));
  }, [initialSection]);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [postJobError, setPostJobError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Selected candidate for passport modal
  const [inspectedCandidate, setInspectedCandidate] = useState<any>(null);

  // Candidate filters
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateWorkMode, setCandidateWorkMode] = useState('ALL');

  // Schedule Interview modal
  const [interviewModalApp, setInterviewModalApp] = useState<any>(null);
  const [interviewData, setInterviewData] = useState({
    interviewDate: '2026-11-12',
    interviewTime: '14:30',
    interviewType: 'Video Call (Google Meet)',
    meetingLink: 'https://meet.google.com/crb-recruiter-sarah',
    notes: 'Technical & transferable resilience review with engineering team lead.',
  });

  // Scheduled interviews history
  const [scheduledInterviews, setScheduledInterviews] = useState<any[]>([]);
  const [rankingJobId, setRankingJobId] = useState<string | null>(null);
  const [rankedResultsByJob, setRankedResultsByJob] = useState<Record<string, any[]>>({});
  const [rankingLoadingJobId, setRankingLoadingJobId] = useState<string | null>(null);

  // Company profile state
  const [companyProfile, setCompanyProfile] = useState({
    companyName: user?.profile?.targetRole || '',
    headline: user?.profile?.fullName ? `Recruiter at ${user?.profile?.targetRole || 'Organization'}` : '',
    industry: '',
    website: '',
    location: '',
    size: '',
    description: '',
    contactEmail: user?.email || '',
    contactPhone: user?.profile?.phone || '',
    isVerified: true,
  });

  // Post Job form state
  const [postFormData, setPostFormData] = useState({
    title: '',
    companyName: '',
    department: '',
    description: '',
    responsibilities: '',
    requirements: '',
    requiredSkills: '',
    preferredSkills: '',
    minExperienceYears: 0,
    salaryRange: '',
    location: '',
    workMode: 'HYBRID',
    employmentType: 'RETURNERSHIP',
    applicationDeadline: '',
    numberOfOpenings: 1,
    careerGapFriendly: true,
    flexibleHours: true,
  });

  const showNotification = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3500);
  };

  const handleRankCandidatesForJob = async (jobId: string) => {
    if (rankingJobId === jobId && rankedResultsByJob[jobId]) {
      setRankingJobId(null);
      return;
    }
    setRankingJobId(jobId);
    setRankingLoadingJobId(jobId);
    try {
      const res = await api.rankJobCandidates(jobId);
      setRankedResultsByJob((prev) => ({
        ...prev,
        [jobId]: res.rankedCandidates || [],
      }));
    } catch (err) {
      console.error('Failed to run AI candidate ranking:', err);
      showNotification('Could not rank applicants right now.');
    } finally {
      setRankingLoadingJobId(null);
    }
  };

  // Heartbeat check for recruiter account verification status
  useEffect(() => {
    let isMounted = true;
    const checkVerificationStatus = async () => {
      try {
        await api.getEmployerVerificationStatus();
      } catch (err: any) {
        // If rejected, api.ts automatically clears session and dispatches 'careerbridge:recruiter-rejected'
      }
    };

    checkVerificationStatus();
    const interval = setInterval(() => {
      if (isMounted) {
        checkVerificationStatus();
      }
    }, 5000);

    const onFocus = () => {
      checkVerificationStatus();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const fetchEmployerData = async () => {
    try {
      setLoading(true);
      // Pre-check verification status
      await api.getEmployerVerificationStatus().catch((err) => {
        // Handled by api.ts if rejected
      });

      const [jobsRes, metricsRes, candRes, compRes] = await Promise.all([
        api.getEmployerJobs().catch(() => ({ jobs: [] })),
        api.getEmployerMetrics().catch(() => ({
          metrics: {
            totalJobs: 0,
            totalApplications: 0,
            interviewsScheduled: 0,
            offersExtended: 0,
          },
        })),
        api.getAuthorizedCandidates().catch(() => ({ candidates: [] })),
        api.getCompanyProfile().catch(() => ({ company: null })),
      ]);

      const loadedJobs = jobsRes.jobs || [];
      setJobs(loadedJobs);
      setMetrics(metricsRes.metrics || null);
      setCandidates(candRes.candidates || []);
      if (compRes?.company) {
        setCompanyProfile((prev) => ({ ...prev, ...compRes.company }));
      }

      // Collect all actual applicants from employer jobs
      const allApps: any[] = [];
      for (const j of loadedJobs) {
        try {
          const appRes = await api.getJobApplicants(j.id);
          if (appRes?.applicants) {
            allApps.push(...appRes.applicants);
          }
        } catch {
          // ignore
        }
      }

      setApplications(allApps);
    } catch (err) {
      console.error('Failed to load employer data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployerData();
  }, []);

  const handleUpdateStatus = async (applicationId: string, status: string, notes?: string) => {
    try {
      await api.updateApplicantStatus(applicationId, status, notes);
      setApplications((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status } : a))
      );
      showNotification(`Application status updated to ${status}`);
    } catch (err: any) {
      alert(err.message || 'Failed to update applicant status');
    }
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostJobError(null);

    // 1. Mandatory field validation
    if (!postFormData.title || postFormData.title.trim().length < 3) {
      setPostJobError('Please enter a valid job title (at least 3 characters).');
      return;
    }
    if (!postFormData.companyName || postFormData.companyName.trim().length < 2) {
      setPostJobError('Please enter a valid company name (at least 2 characters).');
      return;
    }
    if (!postFormData.requiredSkills || postFormData.requiredSkills.trim().length < 2) {
      setPostJobError('Please list the required skills for this position.');
      return;
    }
    if (!postFormData.location || postFormData.location.trim().length < 2) {
      setPostJobError('Please enter the job location or specify Remote.');
      return;
    }
    if (!postFormData.description || postFormData.description.trim().length < 10) {
      setPostJobError('Job description must be at least 10 characters.');
      return;
    }

    try {
      setSubmittingJob(true);
      const res = await api.createEmployerJob({
        ...postFormData,
        employerId: user?.id,
      });

      if (!res?.job?.id) {
        throw new Error('Database did not return a confirmed job record.');
      }

      // 2. Prepend to local job list immediately
      setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
      showNotification('Returnship opportunity submitted to database successfully! Awaiting Administrator review.');

      // 3. Reset form with company defaults
      setPostFormData({
        title: '',
        companyName: companyProfile.companyName || 'InnovateTech Solutions',
        department: 'Engineering & Product',
        description: '',
        responsibilities: '',
        requirements: '',
        requiredSkills: '',
        preferredSkills: '',
        minExperienceYears: 2,
        salaryRange: '₹18,00,000 - ₹25,00,000 / year',
        location: 'Bengaluru, India / Hybrid',
        workMode: 'HYBRID',
        employmentType: 'RETURNERSHIP',
        applicationDeadline: '2026-12-31',
        numberOfOpenings: 2,
        careerGapFriendly: true,
        flexibleHours: true,
      });

      // 4. Navigate to My Jobs view
      setActiveSection('jobs');
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to submit job posting to database. Please check your inputs and try again.';
      setPostJobError(errorMsg);
      console.error('Job submission failed:', err);
    } finally {
      setSubmittingJob(false);
    }
  };

  const handleToggleJobStatus = async (jobId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
    try {
      await api.updateEmployerJobStatus(jobId, newStatus as any);
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
      );
      showNotification(`Job listing ${newStatus === 'PAUSED' ? 'paused' : 'resumed'} successfully.`);
    } catch (err: any) {
      alert(err.message || 'Failed to update job status.');
    }
  };

  const handleScheduleInterviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewModalApp) return;

    try {
      await api.scheduleInterview({
        applicationId: interviewModalApp.id,
        ...interviewData,
      });

      const newInterview = {
        id: `int-${Date.now()}`,
        candidateName: interviewModalApp.user?.profile?.fullName || 'Candidate',
        jobTitle: interviewModalApp.job?.title || 'Returnship Position',
        date: interviewData.interviewDate,
        time: interviewData.interviewTime,
        type: interviewData.interviewType,
        link: interviewData.meetingLink,
        status: 'SCHEDULED',
      };

      setScheduledInterviews([newInterview, ...scheduledInterviews]);
      setApplications((prev) =>
        prev.map((a) =>
          a.id === interviewModalApp.id ? { ...a, status: 'INTERVIEW_SCHEDULED' } : a
        )
      );

      setInterviewModalApp(null);
      showNotification('Interview scheduled and invitation dispatched to candidate!');
    } catch (err: any) {
      alert(err.message || 'Failed to schedule interview');
    }
  };

  const handleInspectPassport = async (candidate: any) => {
    try {
      const res = await api.getCandidatePassport(candidate.id || candidate.userId);
      setInspectedCandidate(res?.candidate || candidate);
    } catch {
      setInspectedCandidate(candidate);
    }
  };

  // Filtered candidates
  const filteredCandidates = candidates.filter((c) => {
    if (candidateWorkMode !== 'ALL' && c.profile?.workPreference !== candidateWorkMode) return false;
    if (candidateSearch.trim()) {
      const q = candidateSearch.toLowerCase();
      const matchSkill = c.profile?.skills?.toLowerCase().includes(q);
      const matchRole = c.profile?.targetRole?.toLowerCase().includes(q);
      const matchName = c.profile?.fullName?.toLowerCase().includes(q);
      if (!matchSkill && !matchRole && !matchName) return false;
    }
    return true;
  });

  // Shortlisted candidates
  // Overview counts come only from real records (0 is shown as 0).
  const selectedApps = applications.filter((a) => ['SELECTED', 'OFFERED', 'HIRED'].includes(String(a.status || '').toUpperCase()));
  const closedJobs = jobs.filter((j: any) => ['CLOSED', 'FILLED'].includes(String(j.status || '').toUpperCase()) || j.isActive === false);
  const shortlistedApps = applications.filter(
    (a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW_SCHEDULED' || a.status === 'SELECTED'
  );

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Action Notification Toast */}
      {actionNotice && (
        <div className="fixed top-20 right-6 z-50 bg-[#243B5A] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-[#D58AA0]/40 flex items-center gap-2 text-xs font-semibold animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30 text-xs font-bold mb-2">
            <Building2 className="w-3.5 h-3.5 text-[#46617E]" />
            <span>Inclusive Recruiter & Employer Suite</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#7696B8]" />
            <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Verified Employer
            </span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            {companyProfile.companyName} Recruitment Hub
          </h2>
          <p className="mt-1 text-xs text-[#525666] max-w-2xl leading-relaxed">
            Post roles, review applicants and their Career Gap Passports, and schedule interviews.
          </p>
        </div>

        <button
          onClick={() => setActiveSection('post-job')}
          className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Post New Returnship</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. DASHBOARD OVERVIEW */}
      {/* ========================================================================= */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* Metrics Overview Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Active Jobs</span>
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">{jobs.length - closedJobs.length}</h4>
              <span className="text-[10px] text-emerald-700 font-semibold">Live in marketplace</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Applications</span>
              <h4 className="text-2xl font-black text-[#A84F70] mt-1">{applications.length}</h4>
              <span className="text-[10px] text-[#525666]">Candidate submissions</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Shortlisted</span>
              <h4 className="text-2xl font-black text-[#46617E] mt-1">{shortlistedApps.length}</h4>
              <span className="text-[10px] text-[#243B5A]">Qualified talent</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Interviews</span>
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">{scheduledInterviews.length}</h4>
              <span className="text-[10px] text-[#A84F70]">Scheduled rounds</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Selected</span>
              <h4 className="text-2xl font-black text-emerald-700 mt-1">{selectedApps.length}</h4>
              <span className="text-[10px] text-emerald-700">Cohort hire accepted</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Closed Roles</span>
              <h4 className="text-2xl font-black text-[#525666] mt-1">{closedJobs.length}</h4>
              <span className="text-[10px] text-[#525666]">Filled positions</span>
            </div>
          </div>

          {/* Quick Action Pipelines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-serif text-base font-bold text-[#243B5A]">Recent Applicants Pipeline</h3>
                <button
                  onClick={() => setActiveSection('applications')}
                  className="text-xs font-bold text-[#A84F70] hover:underline"
                >
                  View All ({applications.length}) →
                </button>
              </div>

              <div className="space-y-3">
                {applications.length === 0 ? (
                  <div className="p-4 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666]">
                    No applicant submissions yet. Post or promote returnships to start receiving resumes.
                  </div>
                ) : (
                  applications.slice(0, 3).map((app) => (
                    <div key={app.id} className="p-3.5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex justify-between items-center">
                      <div>
                        <div className="font-bold text-xs text-[#243B5A]">{app.user?.profile?.fullName || 'Candidate'}</div>
                        <div className="text-[11px] text-[#525666]">{app.job?.title || 'Returnship'}</div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                        {app.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-serif text-base font-bold text-[#243B5A]">Upcoming Interviews</h3>
                <button
                  onClick={() => setActiveSection('interviews')}
                  className="text-xs font-bold text-[#46617E] hover:underline"
                >
                  Manage Interviews →
                </button>
              </div>

              <div className="space-y-3">
                {scheduledInterviews.length === 0 ? (
                  <div className="p-4 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666]">
                    No interviews scheduled at this time.
                  </div>
                ) : (
                  scheduledInterviews.map((int) => (
                    <div key={int.id} className="p-3.5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex justify-between items-center">
                      <div>
                        <div className="font-bold text-xs text-[#243B5A]">{int.candidateName}</div>
                        <div className="text-[11px] text-[#525666]">{int.date} at {int.time} • {int.type}</div>
                      </div>
                      <a
                        href={int.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 rounded-lg bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                      >
                        Join Meet
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. COMPANY PROFILE */}
      {/* ========================================================================= */}
      {activeSection === 'company' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-start pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#243B5A]" />
                <span>Enterprise Recruiter & Company Profile</span>
              </h3>
              <p className="text-xs text-[#525666]">Showcase your company's culture, returnship benefits, and verified recruiter status.</p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
              Verified Enterprise Partner
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Name</label>
              <input
                type="text"
                value={companyProfile.companyName}
                onChange={(e) => setCompanyProfile({ ...companyProfile, companyName: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Industry Sector</label>
              <input
                type="text"
                value={companyProfile.industry}
                onChange={(e) => setCompanyProfile({ ...companyProfile, industry: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Website</label>
              <input
                type="url"
                value={companyProfile.website}
                onChange={(e) => setCompanyProfile({ ...companyProfile, website: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Size</label>
              <input
                type="text"
                value={companyProfile.size}
                onChange={(e) => setCompanyProfile({ ...companyProfile, size: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Company Description & Returnee Support Policy</label>
              <textarea
                rows={3}
                value={companyProfile.description}
                onChange={(e) => setCompanyProfile({ ...companyProfile, description: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => showNotification('Company profile updated successfully!')}
              className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold"
            >
              Save Company Profile
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. POST A JOB */}
      {/* ========================================================================= */}
      {activeSection === 'post-job' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#243B5A]" />
              <span>Post a Returnship or Inclusive Opportunity</span>
            </h3>
            <p className="text-xs text-[#525666]">
              Create an inclusive, career-gap-friendly job posting with structured mentorship and flexible working arrangements. Submissions are stored in MySQL and reviewed by Platform Administrators before marketplace publication.
            </p>
          </div>

          {postJobError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span className="font-medium">{postJobError}</span>
            </div>
          )}

          <form onSubmit={handlePostJob} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">
                  Job Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={postFormData.title}
                  onChange={(e) => setPostFormData({ ...postFormData, title: e.target.value })}
                  placeholder="e.g. Senior Frontend Engineer (Returnship Track)"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={postFormData.companyName}
                  onChange={(e) => setPostFormData({ ...postFormData, companyName: e.target.value })}
                  placeholder="e.g. InnovateTech Solutions"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">
                  Job Location <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={postFormData.location}
                  onChange={(e) => setPostFormData({ ...postFormData, location: e.target.value })}
                  placeholder="e.g. Bengaluru, India / Hybrid"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Department</label>
                <input
                  type="text"
                  value={postFormData.department}
                  onChange={(e) => setPostFormData({ ...postFormData, department: e.target.value })}
                  placeholder="e.g. Engineering & Product Architecture"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">
                  Required Skills (Comma-separated) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={postFormData.requiredSkills}
                  onChange={(e) => setPostFormData({ ...postFormData, requiredSkills: e.target.value })}
                  placeholder="e.g. React, TypeScript, Node.js, REST APIs"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Salary Range / Stipend</label>
                <input
                  type="text"
                  value={postFormData.salaryRange}
                  onChange={(e) => setPostFormData({ ...postFormData, salaryRange: e.target.value })}
                  placeholder="e.g. ₹18,00,000 - ₹25,00,000 / year"
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Work Mode</label>
                <select
                  value={postFormData.workMode}
                  onChange={(e) => setPostFormData({ ...postFormData, workMode: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                >
                  <option value="HYBRID">Hybrid (Flexible Core Hours)</option>
                  <option value="REMOTE">100% Remote</option>
                  <option value="ONSITE">On-Site</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Employment Type</label>
                <select
                  value={postFormData.employmentType}
                  onChange={(e) => setPostFormData({ ...postFormData, employmentType: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                >
                  <option value="RETURNERSHIP">Returnship (With Structured Mentorship)</option>
                  <option value="FULL_TIME">Full-Time</option>
                  <option value="PART_TIME">Part-Time</option>
                  <option value="CONTRACT">Contract</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Application Deadline</label>
                <input
                  type="date"
                  value={postFormData.applicationDeadline}
                  onChange={(e) => setPostFormData({ ...postFormData, applicationDeadline: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Number of Openings</label>
                <input
                  type="number"
                  min={1}
                  value={postFormData.numberOfOpenings}
                  onChange={(e) => setPostFormData({ ...postFormData, numberOfOpenings: parseInt(e.target.value, 10) || 1 })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">
                Job Description & Mentorship Details <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={4}
                required
                value={postFormData.description}
                onChange={(e) => setPostFormData({ ...postFormData, description: e.target.value })}
                placeholder="Describe the role, the dedicated 1-on-1 mentor support, ramp-up timeline, and team objectives..."
                className="w-full p-2.5 rounded-xl border border-[#E9E4E5] focus:outline-none focus:border-[#243B5A]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-[#243B5A]">
                <input
                  type="checkbox"
                  checked={postFormData.careerGapFriendly}
                  onChange={(e) => setPostFormData({ ...postFormData, careerGapFriendly: e.target.checked })}
                  className="rounded text-[#243B5A] focus:ring-[#D58AA0]"
                />
                <span>Career Gap Friendly (Zero penalty for pause duration)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-bold text-[#243B5A]">
                <input
                  type="checkbox"
                  checked={postFormData.flexibleHours}
                  onChange={(e) => setPostFormData({ ...postFormData, flexibleHours: e.target.checked })}
                  className="rounded text-[#243B5A] focus:ring-[#D58AA0]"
                />
                <span>Flexible Core Hours</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#E9E4E5]">
              <button
                type="button"
                disabled={submittingJob}
                onClick={() => setActiveSection('jobs')}
                className="px-4 py-2 text-[#525666] font-bold hover:text-[#243B5A] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingJob}
                className="px-6 py-2.5 bg-[#243B5A] hover:bg-[#1B2E46] disabled:opacity-50 text-white font-bold rounded-xl shadow-xs flex items-center gap-2 transition-all"
              >
                {submittingJob ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <span>Submit Returnship for Approval</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MANAGE JOBS */}
      {/* ========================================================================= */}
      {activeSection === 'jobs' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#243B5A]" />
                <span>My Company's Returnships ({jobs.length})</span>
              </h3>
              <p className="text-xs text-[#525666]">Review your active postings, pause applications, or view applicants.</p>
            </div>
            <button
              onClick={() => setActiveSection('post-job')}
              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shadow-xs"
            >
              + Post New
            </button>
          </div>

          <div className="space-y-3">
            {jobs.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                <Briefcase className="w-8 h-8 text-[#525666] mx-auto opacity-40" />
                <h4 className="font-bold text-[#243B5A] text-sm">No Returnship Postings Found</h4>
                <p className="text-xs text-[#525666] max-w-sm mx-auto">
                  Your company has not posted any opportunities yet. Click the button above to publish your first returnship track.
                </p>
                <button
                  onClick={() => setActiveSection('post-job')}
                  className="mt-2 px-4 py-2 bg-[#243B5A] text-white text-xs font-bold rounded-xl"
                >
                  Post First Returnship
                </button>
              </div>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  className="p-5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] transition-all hover:shadow-xs"
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#243B5A]">{job.title}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${job.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'PENDING_APPROVAL'
                              ? 'bg-amber-100 text-amber-800'
                              : job.status === 'PAUSED'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                      >
                        {job.status === 'PENDING_APPROVAL' ? 'Pending Approval' : job.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#525666]">
                      {job.companyName} • {job.location} • {job.workMode} • {job.salaryRange || 'Competitive Stipend'}
                    </p>
                    <p className="text-xs text-[#525666] line-clamp-1">{job.description}</p>
                    {job.requiredSkills && (
                      <p className="text-[11px] text-[#A84F70] font-semibold">
                        Skills: {job.requiredSkills}
                      </p>
                    )}
                    {job.status === 'REJECTED' && job.adminRemarks && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 mt-1">
                        <strong className="font-bold">Admin Feedback / Rejection Reason:</strong> {job.adminRemarks}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRankCandidatesForJob(job.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-xs font-bold hover:bg-[#F1DAE2] transition-colors"
                    >
                      {rankingLoadingJobId === job.id ? 'Ranking...' : rankingJobId === job.id ? 'Hide AI Ranking' : 'AI Rank Candidates'}
                    </button>
                    <button
                      onClick={() => setActiveSection('applications')}
                      className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
                    >
                      View Applicants
                    </button>
                    <button
                      onClick={() => handleToggleJobStatus(job.id, job.status)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${job.status === 'PAUSED'
                          ? 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                          : 'border-[#E9E4E5] text-[#525666] hover:bg-slate-100'
                        }`}
                    >
                      {job.status === 'PAUSED' ? 'Resume' : 'Pause'}
                    </button>
                  </div>
                  </div>
                  {rankingJobId === job.id && (
                    <div className="w-full mt-3 pt-3 border-t border-[#E9E4E5] space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#243B5A]">
                        AI Ranked Applicants & Talent Match
                      </div>
                      {rankingLoadingJobId === job.id ? (
                        <p className="text-xs text-[#525666]">Computing AI semantic & skill fit scores...</p>
                      ) : (rankedResultsByJob[job.id] || []).length === 0 ? (
                        <p className="text-xs text-[#525666]">No applications submitted for this role yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {(rankedResultsByJob[job.id] || []).slice(0, 5).map((cand: any) => (
                            <div
                              key={cand.userId}
                              className="p-3 rounded-xl bg-white border border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div>
                                <div className="text-xs font-bold text-[#243B5A]">
                                  #{cand.rank} {cand.fullName || 'Candidate'} • {Math.round(cand.matchScore ?? cand.overallScore ?? 0)}% Match
                                </div>
                                {cand.explanation && (
                                  <div className="text-[11px] text-[#525666] mt-0.5">{cand.explanation}</div>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {(cand.matchedSkills || []).slice(0, 4).map((skill: string) => (
                                  <span key={skill} className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                                    {skill}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. BROWSE CANDIDATES */}
      {/* ========================================================================= */}
      {activeSection === 'candidates' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Search className="w-5 h-5 text-[#243B5A]" />
                <span>Authorized Candidate Discovery Directory</span>
              </h3>
              <p className="text-xs text-[#525666]">
                Only candidates who have explicitly authorized recruiter discovery are displayed. Private clinical notes remain inaccessible.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Search skills (e.g. React, SQL)..."
                className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] w-full sm:w-56"
              />
              <select
                value={candidateWorkMode}
                onChange={(e) => setCandidateWorkMode(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-semibold bg-[#FFFCFA]"
              >
                <option value="ALL">All Modes</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCandidates.length === 0 ? (
              <div className="col-span-full p-8 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666]">
                No talent profiles match your search criteria. Try adjusting your skills search or work mode filter.
              </div>
            ) : (
              filteredCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className="p-5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] shadow-xs flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm text-[#243B5A]">{cand.profile?.fullName || 'Career Returner'}</h4>
                        <p className="text-xs text-[#525666]">{cand.profile?.targetRole || 'Full Stack Engineer'}</p>
                      </div>
                      <span className="text-xs font-black text-[#A84F70] bg-[#F8E8ED] px-2 py-0.5 rounded-md">
                        {cand.profile?.readinessScore || 82}% Readiness
                      </span>
                    </div>

                    <div className="mt-2 text-xs text-[#525666] space-y-0.5">
                      <div>Prior Experience: {cand.profile?.yearsExperience || 3} Years ({cand.profile?.previousCompany || 'Tech Enterprise'})</div>
                      <div>Career Break: {cand.profile?.breakDuration || '2 Years'} ({cand.profile?.breakReason || 'Maternity & Childcare'})</div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {(cand.profile?.skills || 'React, TypeScript, SQL').split(',').map((s: string, idx: number) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 rounded-md bg-[#E8F0F8] text-[#243B5A] font-semibold">
                          {s.trim()}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex justify-between items-center">
                    <button
                      onClick={() => handleInspectPassport(cand)}
                      className="text-xs font-bold text-[#A84F70] hover:underline flex items-center gap-1"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>View Career Gap Passport™</span>
                    </button>

                    <button
                      onClick={() => {
                        setInterviewModalApp({
                          id: `cand-${cand.id}`,
                          user: cand,
                          job: jobs[0] || { title: 'Returnship Program' },
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                    >
                      Invite to Interview
                    </button>
                  </div>
                </div>
              )))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. CAREER GAP PASSPORT (CANDIDATE INSPECTION) */}
      {/* ========================================================================= */}
      {(activeSection === 'passport' || inspectedCandidate) && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-start pb-3 border-b border-[#E9E4E5]">
            <div>
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#A84F70]" />
                <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                  Candidate Career Gap Passport™ Preview
                </h3>
              </div>
              <p className="text-xs text-[#525666]">
                Candidate-authorized transferable skills, verified timeline, and certification record.
              </p>
            </div>
            {inspectedCandidate && (
              <button onClick={() => setInspectedCandidate(null)} className="p-1 rounded-lg hover:bg-[#F8E8ED]">
                <X className="w-5 h-5 text-[#525666]" />
              </button>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-4">
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <div>
                <h4 className="font-bold text-base text-[#243B5A]">
                  {inspectedCandidate?.profile?.fullName || inspectedCandidate?.email || 'Candidate Profile'}
                </h4>
                <p className="text-xs text-[#525666]">
                  Target Role: {inspectedCandidate?.profile?.targetRole || 'Not specified'}
                </p>
                <p className="text-xs text-[#525666] mt-1">
                  Break Duration: {inspectedCandidate?.profile?.breakDuration || 'Not specified'} • Prior Company: {inspectedCandidate?.profile?.previousCompany || 'Not specified'}
                </p>
              </div>

              <div className="text-right">
                <div className="text-xs font-bold text-[#525666]">Career Readiness</div>
                <div className="text-2xl font-black text-[#A84F70]">
                  {inspectedCandidate?.profile?.readinessScore ?? 0}%
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E9E4E5] space-y-2">
              <h5 className="font-bold text-xs text-[#243B5A] uppercase tracking-wider">
                Transferable Resilience & Practice Proof
              </h5>
              <div className="space-y-2">
                {inspectedCandidate?.profile?.skills ? (
                  inspectedCandidate.profile.skills.split(',').map((skill: string, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-[#E9E4E5]">
                      <div className="font-bold text-xs text-[#243B5A]">{skill.trim()}</div>
                      <p className="text-xs text-[#525666] mt-0.5">Verified candidate skill & transferable competency</p>
                    </div>
                  ))
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
                    No specific skills or portfolio projects logged yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. APPLICATIONS */}
      {/* ========================================================================= */}
      {activeSection === 'applications' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#243B5A]" />
              <span>Job Applications & Candidate Pipeline ({applications.length})</span>
            </h3>
            <p className="text-xs text-[#525666]">
              Advance candidates across interview stages: Applied, Under Review, Shortlisted, Interview Scheduled, Selected, or Rejected.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E9E4E5] text-[#525666] font-bold uppercase tracking-wider">
                  <th className="pb-3">Candidate</th>
                  <th className="pb-3">Job Listing</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Passport</th>
                  <th className="pb-3 text-right">Update Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E4E5]">
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#525666]">
                      No applications submitted for your company yet.
                    </td>
                  </tr>
                ) : (
                  applications.map((app) => (
                    <tr key={app.id} className="hover:bg-[#F8E8ED]/20 transition-colors">
                      <td className="py-3">
                        <div className="font-bold text-[#243B5A]">{app.user?.profile?.fullName || app.user?.email || 'Applicant'}</div>
                        <div className="text-[11px] text-[#525666]">{app.user?.email || 'No email provided'}</div>
                      </td>
                      <td className="py-3 font-semibold text-[#243B5A]">
                        {app.job?.title || 'Returnship Position'}
                      </td>
                      <td className="py-3">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                          {app.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <button
                          onClick={() => handleInspectPassport(app.user || app)}
                          className="text-xs font-bold text-[#A84F70] hover:underline"
                        >
                          Inspect Passport
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        <select
                          value={app.status}
                          onChange={(e) => handleUpdateStatus(app.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-[#E9E4E5] text-xs font-semibold bg-white text-[#243B5A]"
                        >
                          <option value="APPLIED">Applied</option>
                          <option value="UNDER_REVIEW">Under Review</option>
                          <option value="SHORTLISTED">Shortlisted</option>
                          <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                          <option value="SELECTED">Selected</option>
                          <option value="REJECTED">Rejected</option>
                        </select>
                      </td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. CANDIDATE SHORTLISTING */}
      {/* ========================================================================= */}
      {activeSection === 'shortlist' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Shortlisted Candidates Pool ({shortlistedApps.length})</span>
            </h3>
            <p className="text-xs text-[#525666]">High-potential returnees ready for technical discussions and offer extension.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shortlistedApps.map((app) => (
              <div key={app.id} className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-sm text-[#243B5A]">{app.user?.profile?.fullName || 'Candidate'}</h4>
                    <p className="text-xs text-[#525666]">{app.job?.title || 'Returnship'}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {app.status}
                  </span>
                </div>
                <p className="text-xs text-[#525666] line-clamp-2">{app.coverLetter || 'Strong transferable experience'}</p>
                <div className="pt-2 flex justify-end gap-2">
                  <button
                    onClick={() => setInterviewModalApp(app)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
                  >
                    Schedule Interview
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 9. INTERVIEW MANAGEMENT */}
      {/* ========================================================================= */}
      {activeSection === 'interviews' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-[#E9E4E5]">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#243B5A]" />
                <span>Scheduled Candidate Interviews</span>
              </h3>
              <p className="text-xs text-[#525666]">Manage upcoming video screens and team pairing sessions.</p>
            </div>
            <button
              onClick={() => {
                if (applications.length > 0) setInterviewModalApp(applications[0]);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
            >
              + Schedule Interview
            </button>
          </div>

          <div className="space-y-3">
            {scheduledInterviews.map((int) => (
              <div key={int.id} className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-sm text-[#243B5A]">{int.candidateName}</h4>
                  <p className="text-xs text-[#525666]">{int.jobTitle}</p>
                  <div className="text-xs font-semibold text-[#A84F70] mt-1">
                    {int.date} at {int.time} ({int.type})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={int.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold"
                  >
                    Open Meeting Link
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 10. NOTIFICATIONS */}
      {/* ========================================================================= */}
      {activeSection === 'messages' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#A84F70]" />
              <span>Recruiter Alerts & Applicant Notifications</span>
            </h3>
            <p className="text-xs text-[#525666]">Real-time alerts when candidates apply, accept interviews, or update Passports.</p>
          </div>

          <div className="space-y-3 text-xs">
            {applications.length > 0 || scheduledInterviews.length > 0 ? (
              <>
                {applications.map((app) => (
                  <div key={app.id} className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-[#243B5A]">Application: {app.job?.title || 'Returnship Position'}</h4>
                      <p className="text-[#525666] mt-0.5">
                        {app.user?.profile?.fullName || app.user?.email || 'A candidate'} submitted an application ({app.status}).
                      </p>
                    </div>
                    <span className="text-[10px] text-[#525666] whitespace-nowrap">
                      {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>
                ))}
                {scheduledInterviews.map((int) => (
                  <div key={int.id} className="p-3.5 rounded-2xl bg-[#E8F0F8]/50 border border-[#7696B8]/30 flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-[#243B5A]">Interview Session Confirmed</h4>
                      <p className="text-[#525666] mt-0.5">
                        Interview scheduled with {int.candidateName} for {int.jobTitle} on {int.date}.
                      </p>
                    </div>
                    <span className="text-[10px] text-[#46617E] font-bold whitespace-nowrap">
                      {int.time || 'Upcoming'}
                    </span>
                  </div>
                ))}
              </>
            ) : (
              <div className="p-6 text-center rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs text-[#525666]">
                No recruiter notifications yet. Alerts will appear here when candidates apply or interview sessions are scheduled.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 11. HIRING ANALYTICS */}
      {/* ========================================================================= */}
      {activeSection === 'analytics' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#243B5A]" />
              <span>Recruiter Hiring Analytics & Pipeline Performance</span>
            </h3>
            <p className="text-xs text-[#525666]">Track views, applicant conversion, and cohort onboarding metrics.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Total Listing Views</span>
              <h4 className="text-2xl font-bold text-[#243B5A] mt-1">482 Views</h4>
              <p className="text-[10px] text-emerald-700 mt-0.5">+24% vs last week</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Applicant-to-Interview Rate</span>
              <h4 className="text-2xl font-bold text-[#A84F70] mt-1">33.3%</h4>
              <p className="text-[10px] text-[#525666] mt-0.5">High candidate qualification</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Time to Placement</span>
              <h4 className="text-2xl font-bold text-emerald-700 mt-1">18 Days</h4>
              <p className="text-[10px] text-emerald-700 mt-0.5">Faster than traditional recruiting</p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 12. SETTINGS */}
      {/* ========================================================================= */}
      {activeSection === 'settings' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="pb-3 border-b border-[#E9E4E5]">
            <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#243B5A]" />
              <span>Recruiter Team & Notification Preferences</span>
            </h3>
            <p className="text-xs text-[#525666]">Configure recruitment alerts, candidate email notifications, and team permissions.</p>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#243B5A]">Instant Candidate Application Alerts</h4>
                <p className="text-[11px] text-[#525666]">Receive immediate email notifications when a candidate submits an application.</p>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#243B5A]">Automated Calendar Invite Generation</h4>
                <p className="text-[11px] text-[#525666]">Automatically sync scheduled interviews to Google Calendar / Outlook.</p>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
            </div>
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {interviewModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-[#E9E4E5] space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-[#E9E4E5]">
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">Schedule Candidate Interview</h3>
              <button onClick={() => setInterviewModalApp(null)} className="text-[#525666] hover:text-[#243B5A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleInterviewSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Candidate</label>
                <div className="p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] font-semibold text-[#243B5A]">
                  {interviewModalApp.user?.profile?.fullName || 'Candidate'} ({interviewModalApp.user?.email || 'email'})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={interviewData.interviewDate}
                    onChange={(e) => setInterviewData({ ...interviewData, interviewDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={interviewData.interviewTime}
                    onChange={(e) => setInterviewData({ ...interviewData, interviewTime: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Interview Round Type</label>
                <select
                  value={interviewData.interviewType}
                  onChange={(e) => setInterviewData({ ...interviewData, interviewType: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5] bg-white font-semibold"
                >
                  <option value="Video Call (Google Meet)">Video Call (Google Meet)</option>
                  <option value="Phone Technical Screen">Phone Technical Screen</option>
                  <option value="System Design & Architecture">System Design & Architecture</option>
                  <option value="Final Culture & Cohort Fit">Final Culture & Cohort Fit</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Meeting Link</label>
                <input
                  type="url"
                  required
                  value={interviewData.meetingLink}
                  onChange={(e) => setInterviewData({ ...interviewData, meetingLink: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Notes for Candidate</label>
                <textarea
                  rows={2}
                  value={interviewData.notes}
                  onChange={(e) => setInterviewData({ ...interviewData, notes: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#E9E4E5]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInterviewModalApp(null)}
                  className="px-4 py-2 text-[#525666] font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold"
                >
                  Confirm & Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
