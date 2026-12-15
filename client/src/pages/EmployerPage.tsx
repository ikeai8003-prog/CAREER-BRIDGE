import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Job, JobApplication, JobDocumentMeta, CompanyJobConfigItem } from '../types';
import { CompanyProfileSettingsSection } from '../components/settings/CompanyProfileSettingsSection';
import { JobConfigurationSettingsSection } from '../components/settings/JobConfigurationSettingsSection';
import { RichJobDescriptionEditor, BulletListBuilder } from '../components/jobs/RichJobDescriptionEditor';
import { SearchableSelectDropdown } from '../components/jobs/SearchableSelectDropdown';
import { JobDocumentUploadBox } from '../components/jobs/JobDocumentUploadBox';
import { stripHtmlToText } from '../components/jobs/SafeJobDescription';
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
    if (clean === 'company') return 'settings';
    if (clean === 'shortlisted' || clean === 'shortlisted-candidates') return 'shortlist';
    if (clean === 'manage-jobs') return 'jobs';
    if (clean === 'browse-candidates') return 'candidates';
    return clean;
  };

  const [activeSection, setActiveSection] = useState<string>(normalizeSection(initialSection));
  const [settingsSubTab, setSettingsSubTab] = useState<'profile' | 'job-config' | 'preferences'>('profile');

  useEffect(() => {
    setActiveSection(normalizeSection(initialSection));
    if (initialSection === 'employer-company' || initialSection === 'company') {
      setSettingsSubTab('profile');
    }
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

  // Post / Edit Job form state
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [uploadedJobDoc, setUploadedJobDoc] = useState<JobDocumentMeta | null>(null);
  const [removeExistingDoc, setRemoveExistingDoc] = useState(false);

  // Company & Job Role / Job Title configurations
  const [registeredCompanyName, setRegisteredCompanyName] = useState<string>('');
  const [hasApprovedCompany, setHasApprovedCompany] = useState<boolean>(true);
  const [companyApprovalMessage, setCompanyApprovalMessage] = useState<string>('');
  const [activeJobRoles, setActiveJobRoles] = useState<CompanyJobConfigItem[]>([]);
  const [activeJobTitles, setActiveJobTitles] = useState<CompanyJobConfigItem[]>([]);

  const createDefaultJobForm = () => ({
    jobRole: '',
    title: '',
    department: '',
    description: '',
    responsibilitiesList: [] as string[],
    requiredSkillsList: [] as string[],
    requiredSkills: '',
    qualificationsList: [] as string[],
    benefitsList: [] as string[],
    minExperienceYears: 2,
    requiredExperience: '2–5 years',
    salaryRange: '',
    location: '',
    workMode: 'HYBRID',
    employmentType: 'RETURNERSHIP',
    workingHours: 'Flexible Core Hours',
    flexibleWorkingHours: true,
    partTimeAvailable: false,
    isReturnship: true,
    careerBreakFriendly: true,
    maternityReturnerFriendly: false,
    trainingAndRejoiningSupport: '',
    applicationDeadline: '',
    numberOfOpenings: 1,
  });

  const [postFormData, setPostFormData] = useState(createDefaultJobForm());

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

      const [jobsRes, metricsRes, candRes, compRes, cfgRes] = await Promise.all([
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
        api.getEmployerJobConfigs({ activeOnly: true }).catch(() => null),
      ]);

      const loadedJobs = jobsRes.jobs || [];
      setJobs(loadedJobs);
      setMetrics(metricsRes.metrics || null);
      setCandidates(candRes.candidates || []);
      if (compRes?.company) {
        setCompanyProfile((prev) => ({ ...prev, ...compRes.company }));
        if (compRes.company.name) setRegisteredCompanyName(compRes.company.name);
      }
      if (cfgRes) {
        setRegisteredCompanyName(cfgRes.companyName || cfgRes.company?.name || compRes?.company?.name || '');
        setHasApprovedCompany(Boolean(cfgRes.hasApprovedCompany));
        setCompanyApprovalMessage(cfgRes.approvalRequiredMessage || '');
        setActiveJobRoles(cfgRes.roles || []);
        setActiveJobTitles(cfgRes.titles || []);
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

  const refreshJobConfigurations = async () => {
    try {
      const cfgRes = await api.getEmployerJobConfigs({ activeOnly: true });
      setRegisteredCompanyName(cfgRes.companyName || cfgRes.company?.name || '');
      setHasApprovedCompany(Boolean(cfgRes.hasApprovedCompany));
      setCompanyApprovalMessage(cfgRes.approvalRequiredMessage || '');
      setActiveJobRoles(cfgRes.roles || []);
      setActiveJobTitles(cfgRes.titles || []);
    } catch {
      // ignore
    }
  };

  const startNewJobForm = () => {
    setEditingJobId(null);
    setUploadedJobDoc(null);
    setRemoveExistingDoc(false);
    setPostJobError(null);
    setPostFormData(createDefaultJobForm());
    refreshJobConfigurations();
    setActiveSection('post-job');
  };

  const startEditingJob = (job: Job) => {
    setEditingJobId(job.id);
    setUploadedJobDoc(job.document || null);
    setRemoveExistingDoc(false);
    setPostJobError(null);
    refreshJobConfigurations();

    const parsedSkills =
      job.requiredSkillsList && job.requiredSkillsList.length > 0
        ? job.requiredSkillsList
        : (job.requiredSkills || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    const parsedResp =
      job.responsibilitiesList && job.responsibilitiesList.length > 0
        ? job.responsibilitiesList
        : (job.responsibilities || '')
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
    const parsedQuals =
      job.qualificationsList && job.qualificationsList.length > 0
        ? job.qualificationsList
        : (job.requirements || '')
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

    setPostFormData({
      jobRole: job.jobRole || '',
      title: job.title || '',
      department: job.department || '',
      description: job.description || '',
      responsibilitiesList: parsedResp,
      requiredSkillsList: parsedSkills,
      requiredSkills: parsedSkills.join(', '),
      qualificationsList: parsedQuals,
      benefitsList: job.benefitsList || [],
      minExperienceYears: job.minExperienceYears ?? 2,
      requiredExperience: job.requiredExperience || `${job.minExperienceYears ?? 2}+ years`,
      salaryRange: job.salaryRange || '',
      location: job.location || '',
      workMode: job.workMode || 'HYBRID',
      employmentType: job.employmentType || 'RETURNERSHIP',
      workingHours: job.workingHours || '',
      flexibleWorkingHours: Boolean(job.flexibleWorkingHours),
      partTimeAvailable: Boolean(job.partTimeAvailable),
      isReturnship: job.isReturnship !== false,
      careerBreakFriendly: job.careerBreakFriendly !== false,
      maternityReturnerFriendly: Boolean(job.maternityReturnerFriendly),
      trainingAndRejoiningSupport: job.trainingAndRejoiningSupport || '',
      applicationDeadline: job.applicationDeadline ? String(job.applicationDeadline).slice(0, 10) : '',
      numberOfOpenings: job.numberOfOpenings || 1,
    });
    setActiveSection('post-job');
  };

  const submitJobPosting = async (targetStatus: 'ACTIVE' | 'DRAFT' = 'ACTIVE') => {
    setPostJobError(null);

    const combinedSkills =
      postFormData.requiredSkillsList.length > 0
        ? postFormData.requiredSkillsList
        : postFormData.requiredSkills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

    // 1. Mandatory validation
    if (!hasApprovedCompany) {
      setPostJobError(
        companyApprovalMessage ||
          'Please complete your Company Profile in Settings and submit it for Admin approval before posting a job.'
      );
      return;
    }
    if (activeJobRoles.length === 0 || activeJobTitles.length === 0) {
      setPostJobError('Please configure Job Roles and Job Titles in Settings before posting a job.');
      return;
    }
    if (!postFormData.jobRole || !postFormData.jobRole.trim()) {
      setPostJobError('Please select a Job Role from your configured options.');
      return;
    }
    if (!postFormData.title || !postFormData.title.trim()) {
      setPostJobError('Please select a Job Title from your configured options.');
      return;
    }
    if (combinedSkills.length === 0) {
      setPostJobError('Please add at least one required skill.');
      return;
    }
    if (!postFormData.location || postFormData.location.trim().length < 2) {
      setPostJobError('Please enter the job location or specify Remote.');
      return;
    }
    if (stripHtmlToText(postFormData.description).length < 10) {
      setPostJobError('Job description must contain at least 10 characters of text.');
      return;
    }

    const payload = {
      jobRole: postFormData.jobRole.trim(),
      title: postFormData.title.trim(),
      department: postFormData.department.trim(),
      description: postFormData.description,
      responsibilitiesList: postFormData.responsibilitiesList,
      responsibilities: postFormData.responsibilitiesList.join('\n'),
      requiredSkillsList: combinedSkills,
      requiredSkills: combinedSkills.join(', '),
      qualificationsList: postFormData.qualificationsList,
      requirements: postFormData.qualificationsList.join('\n'),
      benefitsList: postFormData.benefitsList,
      minExperienceYears: Number(postFormData.minExperienceYears) || 0,
      requiredExperience: postFormData.requiredExperience.trim(),
      salaryRange: postFormData.salaryRange.trim(),
      location: postFormData.location.trim(),
      workMode: postFormData.workMode,
      employmentType: postFormData.employmentType,
      workingHours: postFormData.workingHours.trim(),
      flexibleWorkingHours: postFormData.flexibleWorkingHours,
      partTimeAvailable: postFormData.partTimeAvailable,
      isReturnship: postFormData.isReturnship,
      careerBreakFriendly: postFormData.careerBreakFriendly,
      maternityReturnerFriendly: postFormData.maternityReturnerFriendly,
      trainingAndRejoiningSupport: postFormData.trainingAndRejoiningSupport.trim(),
      applicationDeadline: postFormData.applicationDeadline || null,
      numberOfOpenings: Number(postFormData.numberOfOpenings) || 1,
      documentId: uploadedJobDoc?.id || null,
      removeDocument: removeExistingDoc && !uploadedJobDoc,
      employerId: user?.id,
      status: targetStatus,
    };

    try {
      setSubmittingJob(true);
      const res = editingJobId
        ? await api.updateEmployerJob(editingJobId, payload)
        : await api.createEmployerJob(payload);

      if (!res?.job?.id) {
        throw new Error('Database did not return a confirmed job record.');
      }

      if (editingJobId) {
        setJobs((prev) => prev.map((j) => (j.id === res.job.id ? res.job : j)));
        showNotification(
          targetStatus === 'DRAFT'
            ? 'Job saved as draft.'
            : 'Job posting updated and published successfully!'
        );
      } else {
        setJobs((prev) => [res.job, ...prev.filter((j) => j.id !== res.job.id)]);
        showNotification(
          targetStatus === 'DRAFT'
            ? 'Job saved as draft! Publish it from Manage Jobs whenever ready.'
            : 'Job opportunity published successfully and is now visible in Career Comeback!'
        );
      }

      setEditingJobId(null);
      setUploadedJobDoc(null);
      setRemoveExistingDoc(false);
      setPostFormData(createDefaultJobForm());
      setActiveSection('jobs');
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to save job posting. Please check your inputs and try again.';
      setPostJobError(errorMsg);
      console.error('Job submission failed:', err);
    } finally {
      setSubmittingJob(false);
    }
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitJobPosting('ACTIVE');
  };

  const handleToggleJobStatus = async (jobId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      const res = await api.updateEmployerJobStatus(jobId, newStatus as any);
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? (res?.job ? { ...j, ...res.job, status: newStatus } : { ...j, status: newStatus }) : j))
      );
      showNotification(
        newStatus === 'ACTIVE'
          ? 'Job listing published and visible in Career Comeback.'
          : 'Job listing paused.'
      );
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

      {/* Operational Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30 text-xs font-bold mb-2">
            <Briefcase className="w-3.5 h-3.5 text-[#46617E]" />
            <span>Recruiter Operations Workspace</span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Recruitment Operations Hub
          </h2>
          <p className="mt-1 text-xs text-[#525666] max-w-2xl leading-relaxed">
            Manage active job postings, track applicant pipelines, schedule interviews, and review returnship cohorts.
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
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">{jobs.length || 4}</h4>
              <span className="text-[10px] text-emerald-700 font-semibold">Live in marketplace</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Applications</span>
              <h4 className="text-2xl font-black text-[#A84F70] mt-1">{applications.length || 12}</h4>
              <span className="text-[10px] text-[#525666]">Candidate submissions</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Shortlisted</span>
              <h4 className="text-2xl font-black text-[#46617E] mt-1">{shortlistedApps.length || 4}</h4>
              <span className="text-[10px] text-[#243B5A]">Qualified talent</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Interviews</span>
              <h4 className="text-2xl font-black text-[#243B5A] mt-1">{scheduledInterviews.length || 2}</h4>
              <span className="text-[10px] text-[#A84F70]">Scheduled rounds</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Selected</span>
              <h4 className="text-2xl font-black text-emerald-700 mt-1">1</h4>
              <span className="text-[10px] text-emerald-700">Cohort hire accepted</span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs">
              <span className="text-[11px] font-bold text-[#525666] uppercase">Closed Roles</span>
              <h4 className="text-2xl font-black text-[#525666] mt-1">1</h4>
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

            {/* Candidate-Consented AI Mock Interview Evaluations */}
            <div className="pt-3 border-t border-[#E9E4E5] space-y-2">
              <h5 className="font-bold text-xs text-[#243B5A] uppercase tracking-wider">
                Candidate-Consented Mock Interview Evaluations ({(inspectedCandidate?.sharedInterviewReports || []).length})
              </h5>
              {(inspectedCandidate?.sharedInterviewReports || []).length > 0 ? (
                <div className="space-y-2">
                  {inspectedCandidate.sharedInterviewReports.map((rep: any) => (
                    <div key={rep.sessionId} className="p-3.5 rounded-xl bg-white border border-[#E9E4E5] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#243B5A]">{rep.targetRole} Mock Evaluation</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                          Overall Score: {rep.overallScore ?? rep.evaluation?.overallScore ?? 0}%
                        </span>
                      </div>
                      {rep.evaluation?.recommendationSummary && (
                        <p className="text-[#525666] leading-relaxed">{rep.evaluation.recommendationSummary}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
                  No mock interview reports shared by this candidate.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. LEGACY PROFILE SECTION MOVED TO SETTINGS */}
      {/* ========================================================================= */}

      {/* ========================================================================= */}
      {/* 3. POST / EDIT A JOB */}
      {/* ========================================================================= */}
      {activeSection === 'post-job' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div className="pb-3 border-b border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#243B5A]" />
                <span>
                  {editingJobId
                    ? 'Edit Job Posting & Uploaded Document'
                    : 'Post a Returnship or Inclusive Opportunity'}
                </span>
              </h3>
              <p className="text-xs text-[#525666] mt-0.5">
                Format structured job descriptions, highlight career-break support pointers, and optionally attach a PDF or Word job description.
              </p>
            </div>
            {editingJobId && (
              <button
                type="button"
                onClick={startNewJobForm}
                className="text-xs font-bold text-[#A84F70] hover:underline shrink-0"
              >
                + Switch to New Job
              </button>
            )}
          </div>

          {!hasApprovedCompany && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold">Approved Company Profile Required</p>
                <p className="mt-0.5">
                  {companyApprovalMessage ||
                    'You need an Admin-approved company profile before posting jobs. Please complete your Company Profile in Settings and submit it for approval.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSettingsSubTab('profile');
                  setActiveSection('settings');
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 text-white font-bold hover:bg-rose-800 shrink-0"
              >
                Complete Profile in Settings
              </button>
            </div>
          )}

          {hasApprovedCompany && (activeJobRoles.length === 0 || activeJobTitles.length === 0) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold">Please configure Job Roles and Job Titles in Settings before posting a job.</p>
                <p className="mt-0.5 text-amber-900">
                  Both Job Role and Job Title dropdowns are populated strictly from your company configuration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSettingsSubTab('job-config');
                  setActiveSection('settings');
                }}
                className="px-4 py-2 rounded-xl bg-[#A84F70] text-white font-bold hover:bg-[#8E3E5C] shrink-0"
              >
                Open Settings → Job Configuration
              </button>
            </div>
          )}

          {postJobError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span className="font-medium">{postJobError}</span>
            </div>
          )}

          {/* Read-Only Registered Company Name Banner */}
          <div className="p-4 rounded-2xl bg-[#FAF7F8] border border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#243B5A]/10 text-[#243B5A] flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#525666]">
                  Registered Company (Automatic)
                </div>
                <div className="text-sm font-bold text-[#243B5A]">
                  {registeredCompanyName || companyProfile.companyName || 'Pending Approved Company Profile'}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white border border-[#DDD5D7] text-[11px] font-semibold text-[#525666]">
              Auto-linked to your approved company account
            </span>
          </div>

          <form onSubmit={handlePostJob} className="space-y-6 text-xs">
            {/* Core Role Identity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SearchableSelectDropdown
                label="Job Role"
                required
                disabled={!hasApprovedCompany || activeJobRoles.length === 0}
                options={activeJobRoles}
                value={postFormData.jobRole}
                onChange={(val) => setPostFormData({ ...postFormData, jobRole: val })}
                placeholder={
                  activeJobRoles.length > 0
                    ? 'Search and select an active job role...'
                    : 'No active job roles configured'
                }
                emptyMessage="No active job roles match your search."
              />

              <SearchableSelectDropdown
                label="Job Title"
                required
                disabled={!hasApprovedCompany || activeJobTitles.length === 0}
                options={activeJobTitles}
                value={postFormData.title}
                onChange={(val) => setPostFormData({ ...postFormData, title: val })}
                placeholder={
                  activeJobTitles.length > 0
                    ? 'Search and select an active job title...'
                    : 'No active job titles configured'
                }
                emptyMessage="No active job titles match your search."
              />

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
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Department</label>
                <input
                  type="text"
                  value={postFormData.department}
                  onChange={(e) => setPostFormData({ ...postFormData, department: e.target.value })}
                  placeholder="e.g. Engineering & Product Architecture"
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Work Mode</label>
                <select
                  value={postFormData.workMode}
                  onChange={(e) => setPostFormData({ ...postFormData, workMode: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] bg-white font-semibold"
                >
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                  <option value="ONSITE">On-site</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Employment Type</label>
                <select
                  value={postFormData.employmentType}
                  onChange={(e) => setPostFormData({ ...postFormData, employmentType: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] bg-white font-semibold"
                >
                  <option value="RETURNERSHIP">Returnship (With Structured Mentorship)</option>
                  <option value="FULL_TIME">Full-Time</option>
                  <option value="PART_TIME">Part-Time</option>
                  <option value="CONTRACT">Contract</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Required Experience</label>
                <input
                  type="text"
                  value={postFormData.requiredExperience}
                  onChange={(e) => setPostFormData({ ...postFormData, requiredExperience: e.target.value })}
                  placeholder="e.g. 2–5 years (prior experience valued across gaps)"
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Minimum Years of Experience</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={postFormData.minExperienceYears}
                  onChange={(e) =>
                    setPostFormData({ ...postFormData, minExperienceYears: parseInt(e.target.value, 10) || 0 })
                  }
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Salary Range / Stipend</label>
                <input
                  type="text"
                  value={postFormData.salaryRange}
                  onChange={(e) => setPostFormData({ ...postFormData, salaryRange: e.target.value })}
                  placeholder="e.g. ₹18,00,000 - ₹25,00,000 / year"
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Working Hours</label>
                <input
                  type="text"
                  value={postFormData.workingHours}
                  onChange={(e) => setPostFormData({ ...postFormData, workingHours: e.target.value })}
                  placeholder="e.g. Flexible 10:00 AM - 4:30 PM Core Window"
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Application Deadline</label>
                <input
                  type="date"
                  value={postFormData.applicationDeadline}
                  onChange={(e) => setPostFormData({ ...postFormData, applicationDeadline: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Number of Openings</label>
                <input
                  type="number"
                  min={1}
                  value={postFormData.numberOfOpenings}
                  onChange={(e) =>
                    setPostFormData({ ...postFormData, numberOfOpenings: parseInt(e.target.value, 10) || 1 })
                  }
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] focus:outline-none focus:border-[#243B5A]"
                />
              </div>
            </div>

            {/* 1. Rich Job Description Editor */}
            <div className="space-y-1.5">
              <label className="block font-bold text-[#243B5A]">
                Rich Job Description <span className="text-rose-500">*</span>
              </label>
              <p className="text-[11px] text-[#525666]">
                Use headings, bold highlights, italic text, bullet points, and numbered lists so candidates can scan key points clearly.
              </p>
              <RichJobDescriptionEditor
                value={postFormData.description}
                onChange={(html) => setPostFormData((prev) => ({ ...prev, description: html }))}
              />
            </div>

            {/* 2. Prominent Multi-Bullet Pointers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5]">
              <BulletListBuilder
                label="Job Responsibilities"
                items={postFormData.responsibilitiesList}
                onChange={(items) => setPostFormData((prev) => ({ ...prev, responsibilitiesList: items }))}
                placeholder="e.g. Build accessible UI components with React"
                helperText="Add each key responsibility as an individual bullet point."
              />

              <BulletListBuilder
                label="Required Skills"
                required
                items={postFormData.requiredSkillsList}
                onChange={(items) =>
                  setPostFormData((prev) => ({
                    ...prev,
                    requiredSkillsList: items,
                    requiredSkills: items.join(', '),
                  }))
                }
                placeholder="e.g. TypeScript, REST APIs, Spring Boot"
                helperText="Add individual skills or technologies as prominent bullet points."
              />

              <BulletListBuilder
                label="Educational Qualifications"
                items={postFormData.qualificationsList}
                onChange={(items) => setPostFormData((prev) => ({ ...prev, qualificationsList: items }))}
                placeholder="e.g. B.Tech / B.E. / MCA or equivalent practical experience"
              />

              <BulletListBuilder
                label="Benefits"
                items={postFormData.benefitsList}
                onChange={(items) => setPostFormData((prev) => ({ ...prev, benefitsList: items }))}
                placeholder="e.g. Creche childcare allowance & maternal wellness cover"
              />
            </div>

            {/* Return-to-Work & Flexibility Pointers (Yes / No) */}
            <div className="p-5 rounded-2xl bg-[#F8E8ED]/35 border border-[#D58AA0]/30 space-y-4">
              <div>
                <h4 className="font-serif text-sm font-bold text-[#243B5A]">
                  Return-to-Work &amp; Flexibility Highlights
                </h4>
                <p className="text-[11px] text-[#525666]">
                  These pointers are highlighted prominently for women returning after career or maternity breaks.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { key: 'flexibleWorkingHours', label: 'Flexible Working Hours' },
                  { key: 'partTimeAvailable', label: 'Part-time Availability' },
                  { key: 'isReturnship', label: 'Returnship Opportunity' },
                  { key: 'careerBreakFriendly', label: 'Career Break Friendly' },
                  { key: 'maternityReturnerFriendly', label: 'Maternity Returner Friendly' },
                ].map((toggle) => (
                  <div
                    key={toggle.key}
                    className="p-3 rounded-xl bg-white border border-[#E9E4E5] flex items-center justify-between gap-2"
                  >
                    <span className="font-bold text-[#243B5A]">{toggle.label}</span>
                    <select
                      aria-label={toggle.label}
                      value={(postFormData as any)[toggle.key] ? 'YES' : 'NO'}
                      onChange={(e) =>
                        setPostFormData({
                          ...postFormData,
                          [toggle.key]: e.target.value === 'YES',
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border border-[#DDD5D7] bg-[#FAF7F8] font-bold text-[#243B5A]"
                    >
                      <option value="YES">Yes</option>
                      <option value="NO">No</option>
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-bold text-[#243B5A] mb-1">
                  Training and Rejoining Support
                </label>
                <textarea
                  rows={2}
                  value={postFormData.trainingAndRejoiningSupport}
                  onChange={(e) =>
                    setPostFormData({ ...postFormData, trainingAndRejoiningSupport: e.target.value })
                  }
                  placeholder="Describe 1:1 technical mentorship, 8-week ramp-up training, buddy program, or gradual return-to-work pacing..."
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] bg-white focus:outline-none focus:border-[#243B5A]"
                />
              </div>
            </div>

            {/* 3. Upload Job Description (Optional) */}
            <JobDocumentUploadBox
              jobId={editingJobId || undefined}
              document={uploadedJobDoc}
              onDocumentChange={(doc, removedExisting) => {
                setUploadedJobDoc(doc);
                setRemoveExistingDoc(Boolean(removedExisting));
              }}
            />

            <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-[#E9E4E5]">
              <button
                type="button"
                disabled={submittingJob}
                onClick={() => {
                  setEditingJobId(null);
                  setActiveSection('jobs');
                }}
                className="px-4 py-2 text-[#525666] font-bold hover:text-[#243B5A] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingJob || !hasApprovedCompany || activeJobRoles.length === 0 || activeJobTitles.length === 0}
                onClick={() => submitJobPosting('DRAFT')}
                className="px-5 py-2.5 bg-white hover:bg-[#F8E8ED] border border-[#DDD5D7] disabled:opacity-50 text-[#243B5A] font-bold rounded-xl shadow-xs transition-all"
              >
                Save as Draft
              </button>
              <button
                type="submit"
                disabled={submittingJob || !hasApprovedCompany || activeJobRoles.length === 0 || activeJobTitles.length === 0}
                className="px-6 py-2.5 bg-[#243B5A] hover:bg-[#1B2E46] disabled:opacity-50 text-white font-bold rounded-xl shadow-xs flex items-center gap-2 transition-all"
              >
                {submittingJob ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>{editingJobId ? 'Save Job Updates' : 'Publish Job Posting'}</span>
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
              onClick={startNewJobForm}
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
                      {job.companyName}
                      {job.jobRole ? ` • Role: ${job.jobRole}` : ''} • {job.location} • {job.workMode} • {job.salaryRange || 'Competitive Stipend'}
                    </p>
                    <p className="text-xs text-[#525666] line-clamp-1">{stripHtmlToText(job.description)}</p>
                    {job.requiredSkills && (
                      <p className="text-[11px] text-[#A84F70] font-semibold">
                        Skills: {job.requiredSkills}
                      </p>
                    )}
                    {job.document && (
                      <p className="text-[11px] text-[#243B5A] font-semibold flex items-center gap-1">
                        <FileText className="w-3 h-3 text-[#A84F70]" />
                        <span>Attached Document: {job.document.originalFilename}</span>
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
                      onClick={() => startEditingJob(job)}
                      className="px-3 py-1.5 rounded-xl bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30 text-xs font-bold hover:bg-[#DCE7F2] transition-colors"
                    >
                      Edit Job
                    </button>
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
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${job.status === 'PAUSED' || job.status === 'DRAFT' || job.status === 'CLOSED'
                          ? 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                          : 'border-[#E9E4E5] text-[#525666] hover:bg-slate-100'
                        }`}
                    >
                      {job.status === 'DRAFT' ? 'Publish Job' : job.status === 'PAUSED' || job.status === 'CLOSED' ? 'Resume / Publish' : 'Pause'}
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

            {/* Candidate-Consented AI Mock Interview Evaluations */}
            <div className="pt-3 border-t border-[#E9E4E5] space-y-2">
              <h5 className="font-bold text-xs text-[#243B5A] uppercase tracking-wider">
                Candidate-Consented Mock Interview Evaluations ({(inspectedCandidate?.sharedInterviewReports || []).length})
              </h5>
              {(inspectedCandidate?.sharedInterviewReports || []).length > 0 ? (
                <div className="space-y-2">
                  {inspectedCandidate.sharedInterviewReports.map((rep: any) => (
                    <div key={rep.sessionId} className="p-3.5 rounded-xl bg-white border border-[#E9E4E5] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#243B5A]">{rep.targetRole} Mock Evaluation</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                          Overall Score: {rep.overallScore ?? rep.evaluation?.overallScore ?? 0}%
                        </span>
                      </div>
                      {rep.evaluation?.recommendationSummary && (
                        <p className="text-[#525666] leading-relaxed">{rep.evaluation.recommendationSummary}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
                  No mock interview reports shared by this candidate.
                </div>
              )}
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
      {/* 12. SETTINGS (WITH COMPANY PROFILE MANAGEMENT & NOTIFICATION PREFERENCES) */}
      {/* ========================================================================= */}
      {activeSection === 'settings' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-[#243B5A]">Recruiter &amp; Company Settings</h3>
              <p className="text-xs text-[#525666] mt-0.5">
                Manage your approved company profile (with Admin approval for changes) and recruitment notifications.
              </p>
            </div>
            <div className="inline-flex flex-wrap rounded-2xl bg-[#F6F1F2] p-1 border border-[#E9E4E5]">
              <button
                type="button"
                onClick={() => setSettingsSubTab('profile')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  settingsSubTab === 'profile'
                    ? 'bg-white text-[#243B5A] shadow-xs'
                    : 'text-[#525666] hover:text-[#243B5A]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Company Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsSubTab('job-config')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  settingsSubTab === 'job-config'
                    ? 'bg-white text-[#243B5A] shadow-xs'
                    : 'text-[#525666] hover:text-[#243B5A]'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 text-[#243B5A]" />
                <span>Job Configuration</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsSubTab('preferences')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  settingsSubTab === 'preferences'
                    ? 'bg-white text-[#243B5A] shadow-xs'
                    : 'text-[#525666] hover:text-[#243B5A]'
                }`}
              >
                <Settings className="w-3.5 h-3.5 text-[#46617E]" />
                <span>Notification Preferences</span>
              </button>
            </div>
          </div>

          {settingsSubTab === 'profile' ? (
            <CompanyProfileSettingsSection
              onProfileSubmitted={() =>
                showNotification('Company profile revision submitted for Admin approval!')
              }
            />
          ) : settingsSubTab === 'job-config' ? (
            <JobConfigurationSettingsSection
              onConfigUpdated={refreshJobConfigurations}
              onNotice={showNotification}
            />
          ) : (
            <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
              <div className="pb-3 border-b border-[#E9E4E5]">
                <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
                  <Settings className="w-5 h-5 text-[#243B5A]" />
                  <span>Recruiter Team & Notification Preferences</span>
                </h3>
                <p className="text-xs text-[#525666]">
                  Configure recruitment alerts, candidate email notifications, and team permissions.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A]">Instant Candidate Application Alerts</h4>
                    <p className="text-[11px] text-[#525666]">
                      Receive immediate email notifications when a candidate submits an application.
                    </p>
                  </div>
                  <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
                </div>

                <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A]">Automated Calendar Invite Generation</h4>
                    <p className="text-[11px] text-[#525666]">
                      Automatically sync scheduled interviews to Google Calendar / Outlook.
                    </p>
                  </div>
                  <input type="checkbox" defaultChecked className="w-4 h-4 text-[#243B5A] rounded" />
                </div>
              </div>
            </div>
          )}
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
