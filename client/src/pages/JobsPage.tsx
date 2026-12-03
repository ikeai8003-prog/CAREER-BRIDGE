import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Job, JobApplication } from '../types';
import {
  Briefcase,
  Search,
  Filter,
  Bookmark,
  CheckCircle2,
  Clock,
  MapPin,
  Building,
  DollarSign,
  Compass,
  ArrowRight,
  X,
  Award,
  Send,
  FileText,
  Eye,
  Download,
  HeartHandshake,
  GraduationCap,
  Calendar,
} from 'lucide-react';
import { SafeJobDescription, stripHtmlToText } from '../components/jobs/SafeJobDescription';
import { formatFileSize } from '../components/jobs/JobDocumentUploadBox';

export type JobTab =
  | 'explore'
  | 'recommended'
  | 'returnships'
  | 'career-friendly'
  | 'applications'
  | 'saved';

interface JobsPageProps {
  initialTab?: JobTab;
  initialWorkMode?: string;
  onNavigateTab?: (tab: string) => void;
}

export const JobsPage: React.FC<JobsPageProps> = ({
  initialTab = 'explore',
  initialWorkMode = 'ALL',
  onNavigateTab,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<JobTab>(initialTab);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [myApplications, setMyApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState(initialWorkMode || 'ALL');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState('ALL');
  const [experienceFilter, setExperienceFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('');
  const [salaryFilter, setSalaryFilter] = useState('');
  const [returnshipOnly, setReturnshipOnly] = useState(false);
  const [careerBreakFriendlyOnly, setCareerBreakFriendlyOnly] = useState(false);
  const [partTimeOnly, setPartTimeOnly] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (initialWorkMode) {
      setWorkModeFilter(initialWorkMode);
    }
  }, [initialWorkMode]);

  // Modals
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [applyJob, setApplyJob] = useState<Job | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [includePassport, setIncludePassport] = useState(true);
  const [applying, setApplying] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);
  const [aiMatches, setAiMatches] = useState<Record<string, { matchScore: number; matchedSkills: string[]; missingSkills: string[]; reasons?: string[] }>>({});
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  const handleCandidateDocumentAction = async (job: Job, mode: 'preview' | 'download') => {
    if (!job.document) return;
    setDocError('');
    setDocBusy(true);
    try {
      const isPdf = job.document.mimeType?.includes('pdf');
      const disp = mode === 'preview' && isPdf ? 'inline' : 'attachment';
      const { blob, filename } = await api.fetchJobDocumentBlob({ jobId: job.id }, disp);
      const url = URL.createObjectURL(blob);
      if (mode === 'preview' && isPdf) {
        setPdfPreviewUrl(url);
      } else {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = job.document.originalFilename || filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err: any) {
      setDocError(err.message || 'Unable to load uploaded job description document.');
    } finally {
      setDocBusy(false);
    }
  };

  const fetchJobs = async (overrideSearch?: string) => {
    try {
      setLoading(true);
      const effectiveSearch = overrideSearch !== undefined ? overrideSearch : searchQuery;
      const [jobsRes, appsRes, savedRes, aiRecRes] = await Promise.all([
        api.getJobs({
          search: effectiveSearch || undefined,
          limit: 100,
        }),
        api.getMyApplications().catch(() => ({ applications: [] })),
        api.getMySavedJobs().catch(() => ({ savedJobs: [] })),
        api.getAiRecommendedJobs().catch(() => ({ recommendations: [] })),
      ]);

      setJobs(jobsRes.jobs || []);
      setMyApplications(appsRes.applications || []);
      setSavedJobIds(
        (savedRes.savedJobs || [])
          .map((j: any) => j.jobId || j.job?.id || j.id)
          .filter(Boolean)
      );
      const matchMap: Record<string, { matchScore: number; matchedSkills: string[]; missingSkills: string[]; reasons?: string[] }> = {};
      for (const rec of aiRecRes.recommendations || []) {
        if (rec?.jobId) {
          matchMap[rec.jobId] = rec;
        }
      }
      setAiMatches(matchMap);
    } catch (err) {
      console.error('Failed to load jobs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchJobs();
  };

  const handleToggleSave = async (jobId: string) => {
    try {
      const res = await api.toggleSaveJob(jobId);
      if (res.saved) {
        setSavedJobIds([...savedJobIds, jobId]);
      } else {
        setSavedJobIds(savedJobIds.filter(id => id !== jobId));
      }
    } catch (err) {
      console.error('Failed to toggle save:', err);
    }
  };

  const handleOpenApplyModal = (job: Job) => {
    setApplyJob(job);
    setCoverLetter(
      `I am excited to submit my candidacy for the ${job.title} role. Having maintained active continuous learning throughout my career break, my verified Career Gap Passport details my foundational background, modern upskilling, and transferable strengths.`
    );
    setIncludePassport(true);
    setApplySuccess(false);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    setApplying(true);
    try {
      await api.applyToJob(applyJob.id, coverLetter, includePassport);
      setApplySuccess(true);
      setTimeout(() => {
        setApplyJob(null);
        fetchJobs();
      }, 1500);
    } catch (err: any) {
      alert(err.message || 'Application failed');
    } finally {
      setApplying(false);
    }
  };

  const isApplied = (jobId: string) => {
    return myApplications.some(app => app.jobId === jobId);
  };

  const matchesCommonFilters = (j: Job) => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const textHit =
        j.title?.toLowerCase().includes(q) ||
        j.jobRole?.toLowerCase().includes(q) ||
        j.department?.toLowerCase().includes(q) ||
        j.companyName?.toLowerCase().includes(q) ||
        j.requiredSkills?.toLowerCase().includes(q) ||
        j.location?.toLowerCase().includes(q) ||
        stripHtmlToText(j.description).toLowerCase().includes(q);
      if (!textHit) return false;
    }
    if (workModeFilter !== 'ALL' && j.workMode?.toUpperCase() !== workModeFilter) {
      return false;
    }
    if (employmentTypeFilter !== 'ALL') {
      if (employmentTypeFilter === 'PART_TIME') {
        if (j.employmentType?.toUpperCase() !== 'PART_TIME' && !j.partTimeAvailable) return false;
      } else if (j.employmentType?.toUpperCase() !== employmentTypeFilter) {
        return false;
      }
    }
    if (returnshipOnly && !(j.isReturnship || j.employmentType === 'RETURNERSHIP')) {
      return false;
    }
    if (
      careerBreakFriendlyOnly &&
      !(j.careerBreakFriendly || j.isReturnship || j.maternityReturnerFriendly)
    ) {
      return false;
    }
    if (partTimeOnly && !(j.partTimeAvailable || j.employmentType === 'PART_TIME')) {
      return false;
    }
    if (departmentFilter !== 'ALL') {
      const deptNeedle = departmentFilter.toLowerCase();
      const deptMatch =
        j.department?.toLowerCase() === deptNeedle ||
        j.jobRole?.toLowerCase() === deptNeedle;
      if (!deptMatch) return false;
    }
    if (locationFilter.trim()) {
      const locNeedle = locationFilter.trim().toLowerCase();
      const locMatch =
        j.location?.toLowerCase().includes(locNeedle) ||
        (locNeedle === 'remote' && j.workMode === 'REMOTE');
      if (!locMatch) return false;
    }
    if (salaryFilter.trim()) {
      const salNeedle = salaryFilter.trim().toLowerCase();
      if (!j.salaryRange?.toLowerCase().includes(salNeedle)) return false;
    }
    if (experienceFilter !== 'ALL') {
      const expYrs = j.minExperienceYears;
      if (expYrs !== undefined && expYrs !== null) {
        if (experienceFilter === 'ENTRY' && expYrs > 2) return false;
        if (experienceFilter === 'MID' && (expYrs < 1 || expYrs > 5)) return false;
        if (experienceFilter === 'SENIOR' && expYrs < 5) return false;
      }
    }
    return true;
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    workModeFilter !== 'ALL' ||
    employmentTypeFilter !== 'ALL' ||
    experienceFilter !== 'ALL' ||
    departmentFilter !== 'ALL' ||
    Boolean(locationFilter.trim()) ||
    Boolean(salaryFilter.trim()) ||
    returnshipOnly ||
    careerBreakFriendlyOnly ||
    partTimeOnly;

  const clearAllFilters = () => {
    setSearchQuery('');
    setWorkModeFilter('ALL');
    setEmploymentTypeFilter('ALL');
    setExperienceFilter('ALL');
    setDepartmentFilter('ALL');
    setLocationFilter('');
    setSalaryFilter('');
    setReturnshipOnly(false);
    setCareerBreakFriendlyOnly(false);
    setPartTimeOnly(false);
    fetchJobs('');
  };

  const availableDepartments = Array.from(
    new Set(jobs.map((j) => j.department?.trim()).filter(Boolean) as string[])
  ).sort();

  const filteredPool = jobs.filter(matchesCommonFilters);

  // Four categories of available jobs for returning professionals (never drop valid optional-null jobs)
  const exploreJobs = filteredPool;
  const recommendedJobs = [...filteredPool].sort((a, b) => {
    const scoreOf = (job: Job) => {
      let score = aiMatches[job.id]?.matchScore ?? 0;
      if (user?.profile?.targetRole && job.title?.toLowerCase().includes(user.profile.targetRole.toLowerCase())) {
        score += 35;
      }
      if (user?.profile?.skills) {
        const userSkills = user.profile.skills.toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
        const matches = userSkills.filter((s) => job.requiredSkills?.toLowerCase().includes(s)).length;
        score += matches * 15;
      }
      if (job.isReturnship) score += 10;
      if (job.careerBreakFriendly) score += 10;
      if (job.flexibleWorkingHours || job.workMode === 'REMOTE') score += 5;
      return score;
    };
    return scoreOf(b) - scoreOf(a);
  });
  const returnshipOpportunities = filteredPool.filter(
    (j) => j.isReturnship === true || j.employmentType === 'RETURNERSHIP'
  );
  const careerFriendlyJobs = filteredPool.filter(
    (j) =>
      j.careerBreakFriendly !== false ||
      j.isReturnship ||
      j.maternityReturnerFriendly ||
      j.flexibleWorkingHours ||
      j.partTimeAvailable ||
      j.workMode === 'REMOTE' ||
      j.workMode === 'HYBRID' ||
      /gap|break|flexible|mentor|support/i.test(j.description || '') ||
      /gap|break|flexible|mentor|return/i.test(j.requirements || '')
  );

  const activeJobsToDisplay =
    activeTab === 'explore'
      ? exploreJobs
      : activeTab === 'recommended'
        ? recommendedJobs
        : activeTab === 'returnships'
          ? returnshipOpportunities
          : activeTab === 'career-friendly'
            ? careerFriendlyJobs
            : [];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-2 border border-[#D58AA0]/30">
              <Briefcase className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>Inclusive Returnships & Comeback Marketplace</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
              Jobs & Returnships
            </h2>
            <p className="mt-1 text-xs text-[#525666] max-w-2xl">
              Vetted opportunities with supportive onboarding, structured mentorship cohorts, and 1-click Career Gap Passport integration.
            </p>
          </div>
        </div>

        {/* View Switcher: 4 Main Job Views + Applications & Saved */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F8E8ED]/35 border border-[#E9E4E5] p-1.5 rounded-2xl text-xs font-bold">
          <button
            onClick={() => setActiveTab('explore')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'explore'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            Explore Jobs ({exploreJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('recommended')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'recommended'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            Recommended Jobs ({recommendedJobs.length || exploreJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('returnships')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'returnships'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            Returnship Opportunities ({returnshipOpportunities.length})
          </button>
          <button
            onClick={() => setActiveTab('career-friendly')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'career-friendly'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            Career-Friendly Jobs ({careerFriendlyJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('applications')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'applications'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            My Applications ({myApplications.length})
          </button>
          <button
            onClick={() => setActiveTab('saved')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'saved'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#525666] hover:text-[#243B5A]'
              }`}
          >
            Saved ({savedJobIds.length})
          </button>
        </div>
      </div>

      {/* Search & Comprehensive Filter Bar (Active for explore, recommended, returnships, and career-friendly views) */}
      {['explore', 'recommended', 'returnships', 'career-friendly'].includes(activeTab) && (
        <form onSubmit={handleSearchSubmit} className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="flex-1 relative w-full">
              <Search className="w-4 h-4 text-[#525666] absolute left-3.5 top-3" />
              <input
                type="text"
                aria-label="Search jobs"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, job role, skill (e.g. Java, React), department, or company..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] focus:outline-none bg-[#FFFCFA]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shadow-xs"
              >
                Search
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-3.5 py-2 rounded-xl border border-[#DDD5D7] bg-white text-[#A84F70] text-xs font-bold hover:bg-[#F8E8ED] transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <select
              aria-label="Filter by work mode"
              value={workModeFilter}
              onChange={(e) => setWorkModeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
            >
              <option value="ALL">All Work Modes</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">On-site</option>
            </select>

            <select
              aria-label="Filter by employment type"
              value={employmentTypeFilter}
              onChange={(e) => setEmploymentTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
            >
              <option value="ALL">All Employment Types</option>
              <option value="RETURNERSHIP">Returnship</option>
              <option value="FULL_TIME">Full-Time</option>
              <option value="PART_TIME">Part-Time</option>
              <option value="CONTRACT">Contract</option>
            </select>

            <select
              aria-label="Filter by experience level"
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
            >
              <option value="ALL">Any Experience</option>
              <option value="ENTRY">Entry (0-2 yrs)</option>
              <option value="MID">Mid-Level (1-5 yrs)</option>
              <option value="SENIOR">Senior (5+ yrs)</option>
            </select>

            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
            >
              <option value="ALL">All Departments</option>
              {availableDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Location (e.g. Bengaluru, Remote)"
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={careerBreakFriendlyOnly}
                onChange={(e) => setCareerBreakFriendlyOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-[#A84F70] rounded border-slate-300"
              />
              <span>Career-Break Friendly</span>
            </label>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={returnshipOnly}
                onChange={(e) => setReturnshipOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-[#A84F70] rounded border-slate-300"
              />
              <span>Returnships Only</span>
            </label>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={partTimeOnly}
                onChange={(e) => setPartTimeOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-[#A84F70] rounded border-slate-300"
              />
              <span>Part-Time Available</span>
            </label>

            <div className="flex-1 min-w-[160px] max-w-xs ml-auto">
              <input
                type="text"
                aria-label="Filter by salary range"
                value={salaryFilter}
                onChange={(e) => setSalaryFilter(e.target.value)}
                placeholder="Salary filter (e.g. 12 LPA, 15)"
                className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs text-[#243B5A] focus:ring-2 focus:ring-[#D58AA0] bg-[#FFFCFA] font-medium"
              />
            </div>
          </div>
        </form>
      )}

      {/* Main Tab Content for Job Views */}
      {['explore', 'recommended', 'returnships', 'career-friendly'].includes(activeTab) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeJobsToDisplay.length === 0 ? (
            <div className="col-span-full p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
              No active job opportunities currently match this category filter. Check back soon as new returnships are approved!
            </div>
          ) : (
            activeJobsToDisplay.map((job) => {
              const hasApplied = isApplied(job.id);
              const isSaved = savedJobIds.includes(job.id);

              return (
                <div
                  key={job.id}
                  className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs hover:shadow-card hover:border-[#D58AA0]/50 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    {/* Header: Title, Returnship Badge, Save Bookmark */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            onClick={() => setSelectedJob(job)}
                            className="text-base font-bold text-[#243B5A] hover:text-[#A84F70] cursor-pointer transition-colors"
                          >
                            {job.title}
                          </h3>
                          {job.isReturnship && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                              Verified Returnship
                            </span>
                          )}
                          {aiMatches[job.id]?.matchScore !== undefined && (
                            <span
                              title={aiMatches[job.id].reasons?.join(' • ') || 'Hybrid AI Skill & Semantic Match'}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] border border-[#7696B8]/30"
                            >
                              {Math.round(aiMatches[job.id].matchScore)}% AI Match
                            </span>
                          )}
                        </div>

                        {/* Company, Location, Work Mode, Employment Type */}
                        <div className="text-xs font-medium text-[#525666] flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="flex items-center gap-1 font-bold text-[#243B5A]">
                            <Building className="w-3.5 h-3.5 text-[#46617E]" />
                            <span>{job.companyName}</span>
                          </span>
                          {job.jobRole && (
                            <>
                              <span>•</span>
                              <span className="px-2 py-0.5 rounded bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold">
                                {job.jobRole}
                              </span>
                            </>
                          )}
                          {job.department && (
                            <>
                              <span>•</span>
                              <span className="px-2 py-0.5 rounded bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A] text-[10px] font-bold">
                                {job.department}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#525666]" />
                            <span>{job.location}</span>
                          </span>
                          <span>•</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {job.workMode}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                            {job.employmentType}
                          </span>
                          {(job.requiredExperience || job.minExperienceYears !== undefined) && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#525666] text-[10px] font-bold">
                              {job.requiredExperience || `${job.minExperienceYears}+ yrs`}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleSave(job.id)}
                        className={`p-2 rounded-xl border transition-colors shrink-0 ${isSaved
                            ? 'border-[#D58AA0] bg-[#F8E8ED] text-[#A84F70]'
                            : 'border-[#E9E4E5] hover:bg-slate-50 text-[#525666]'
                          }`}
                        title={isSaved ? 'Remove from saved' : 'Save job'}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#A84F70]' : ''}`} />
                      </button>
                    </div>

                    {/* Job Description Preview */}
                    <p className="text-xs text-[#525666] line-clamp-2 leading-relaxed">
                      {stripHtmlToText(job.description)}
                    </p>

                    {(job.careerBreakFriendly || job.flexibleWorkingHours || job.partTimeAvailable || job.document) && (
                      <div className="flex flex-wrap gap-1.5">
                        {job.careerBreakFriendly && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Career Break Friendly
                          </span>
                        )}
                        {job.flexibleWorkingHours && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                            Flexible Hours
                          </span>
                        )}
                        {job.partTimeAvailable && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                            Part-time Option
                          </span>
                        )}
                        {job.document && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] inline-flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            <span>JD Doc</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Salary Range & Application Deadline */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                      {job.salaryRange && (
                        <div className="flex items-center gap-1 font-bold text-emerald-700">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{job.salaryRange}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1 text-[11px] font-medium text-[#525666]">
                        <Clock className="w-3.5 h-3.5 text-[#525666]" />
                        <span>
                          {job.applicationDeadline
                            ? `Deadline: ${new Date(job.applicationDeadline).toLocaleDateString()}`
                            : 'Open Rolling Admission'}
                        </span>
                      </div>
                    </div>

                    {/* Required Skills Tags */}
                    {job.requiredSkills && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {job.requiredSkills.split(',').map((skill, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]"
                          >
                            {skill.trim()}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: View Details & Apply Now Button */}
                  <div className="mt-5 pt-3.5 border-t border-[#E9E4E5] flex items-center justify-between gap-2">
                    <button
                      onClick={() => setSelectedJob(job)}
                      className="text-xs font-bold text-[#243B5A] hover:text-[#A84F70] transition-colors"
                    >
                      View Details
                    </button>

                    {hasApplied ? (
                      <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Applied</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => handleOpenApplyModal(job)}
                        className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#D58AA0]" />
                        <span>Apply Now</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Applications Pipeline Tab */}
      {activeTab === 'applications' && (
        <div className="space-y-4">
          {myApplications.length > 0 ? (
            myApplications.map((app) => (
              <div
                key={app.id}
                className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#243B5A]">{app.job?.title || 'Job Opportunity'}</h3>
                    {app.job?.workMode && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {app.job.workMode}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#525666] mt-1">
                    {app.job?.companyName || 'Verified Company'} • Applied on {new Date(app.appliedAt).toLocaleDateString()}
                  </p>
                  {app.coverLetter && (
                    <p className="text-xs text-[#243B5A] mt-2 italic bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E9E4E5] max-w-xl">
                      "{app.coverLetter}"
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span
                    className={`inline-block px-3.5 py-1.5 rounded-xl text-xs font-extrabold capitalize ${app.status === 'INTERVIEW_SCHEDULED'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : app.status === 'UNDER_REVIEW'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                  >
                    {app.status.replace('_', ' ')}
                  </span>
                  {app.employerNotes && (
                    <p className="text-[11px] text-[#A84F70] font-semibold mt-1">
                      Employer note: {app.employerNotes}
                    </p>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-[#525666] text-xs">
              You haven't submitted any applications yet. Browse Explore Jobs or Returnship Opportunities to apply!
            </div>
          )}
        </div>
      )}

      {/* Saved Jobs Tab */}
      {activeTab === 'saved' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.filter(j => savedJobIds.includes(j.id)).length > 0 ? (
            jobs.filter(j => savedJobIds.includes(j.id)).map((job) => (
              <div
                key={job.id}
                className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col justify-between"
              >
                <div>
                  <h3
                    onClick={() => setSelectedJob(job)}
                    className="text-base font-bold text-[#243B5A] hover:text-[#A84F70] cursor-pointer transition-colors"
                  >
                    {job.title}
                  </h3>
                  <p className="text-xs text-[#525666] mt-0.5">{job.companyName} • {job.location} • {job.workMode}</p>
                  <p className="text-xs text-[#525666] mt-2 line-clamp-2">{stripHtmlToText(job.description)}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E9E4E5] flex justify-between items-center">
                  <button
                    onClick={() => handleToggleSave(job.id)}
                    className="text-xs font-semibold text-rose-700 hover:underline"
                  >
                    Remove from saved
                  </button>
                  {isApplied(job.id) ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                      Applied
                    </span>
                  ) : (
                    <button
                      onClick={() => handleOpenApplyModal(job)}
                      className="px-4 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                    >
                      Apply Now
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-[#525666] text-xs">
              You have no saved jobs yet. Bookmark opportunities in Explore Jobs to compare them here!
            </div>
          )}
        </div>
      )}

      {/* Structured Candidate Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[88vh] overflow-y-auto space-y-6">
            <button
              onClick={() => {
                setSelectedJob(null);
                setDocError('');
              }}
              className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-slate-100 text-[#525666]"
              aria-label="Close job details"
            >
              <X className="w-5 h-5" />
            </button>

            {/* 1. Job Title and Company */}
            <div className="space-y-1.5 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                {selectedJob.isReturnship && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/30">
                    Returnship Opportunity
                  </span>
                )}
                {selectedJob.jobRole && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#243B5A] text-white">
                    Role: {selectedJob.jobRole}
                  </span>
                )}
                {selectedJob.department && (
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A]">
                    {selectedJob.department}
                  </span>
                )}
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#243B5A]">{selectedJob.title}</h2>
              <p className="text-xs sm:text-sm font-semibold text-[#525666]">
                {selectedJob.companyName} • {selectedJob.location}
                {selectedJob.applicationDeadline
                  ? ` • Apply before ${new Date(selectedJob.applicationDeadline).toLocaleDateString()}`
                  : ''}
              </p>
            </div>

            {/* 2. Job Highlights */}
            <div className="p-4 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB] space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#243B5A]">
                Job Highlights
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Work Mode</div>
                  <div className="font-bold text-[#243B5A] mt-0.5">{selectedJob.workMode}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Salary Range</div>
                  <div className="font-bold text-emerald-700 mt-0.5">
                    {selectedJob.salaryRange || 'Competitive Package'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Experience Required</div>
                  <div className="font-bold text-[#243B5A] mt-0.5">
                    {selectedJob.requiredExperience || `${selectedJob.minExperienceYears ?? 2}+ years`}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Flexible Hours</div>
                  <div className="font-bold text-[#243B5A] mt-0.5">
                    {selectedJob.flexibleWorkingHours ? 'Yes' : 'Standard Schedule'}
                    {selectedJob.workingHours ? ` (${selectedJob.workingHours})` : ''}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Career Break Friendly</div>
                  <div className="font-bold text-[#243B5A] mt-0.5">
                    {selectedJob.careerBreakFriendly !== false ? 'Yes — Career gaps welcomed' : 'No'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E9E4E5]">
                  <div className="text-[10px] font-bold text-[#525666]">Returnship Opportunity</div>
                  <div className="font-bold text-[#A84F70] mt-0.5">
                    {selectedJob.isReturnship ? 'Yes' : 'Direct Role'}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Job Description */}
            <div className="space-y-2 border-t border-[#EFE9EB] pt-4">
              <h4 className="text-sm font-bold text-[#243B5A]">Job Description</h4>
              <SafeJobDescription html={selectedJob.description} />
            </div>

            {/* 4. Responsibilities */}
            {((selectedJob.responsibilitiesList && selectedJob.responsibilitiesList.length > 0) ||
              selectedJob.responsibilities) && (
              <div className="space-y-2 border-t border-[#EFE9EB] pt-4">
                <h4 className="text-sm font-bold text-[#243B5A]">Responsibilities</h4>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[#3B4256]">
                  {(selectedJob.responsibilitiesList && selectedJob.responsibilitiesList.length > 0
                    ? selectedJob.responsibilitiesList
                    : (selectedJob.responsibilities || '')
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                  ).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* 5. Required Skills */}
            {((selectedJob.requiredSkillsList && selectedJob.requiredSkillsList.length > 0) ||
              selectedJob.requiredSkills) && (
              <div className="space-y-2 border-t border-[#EFE9EB] pt-4">
                <h4 className="text-sm font-bold text-[#243B5A]">Required Skills</h4>
                <ul className="list-disc pl-5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs sm:text-sm text-[#3B4256]">
                  {(selectedJob.requiredSkillsList && selectedJob.requiredSkillsList.length > 0
                    ? selectedJob.requiredSkillsList
                    : (selectedJob.requiredSkills || '')
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                  ).map((skill, idx) => (
                    <li key={idx} className="font-medium text-[#243B5A]">
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 6. Eligibility and Qualifications */}
            <div className="space-y-2 border-t border-[#EFE9EB] pt-4">
              <h4 className="text-sm font-bold text-[#243B5A] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#46617E]" />
                <span>Eligibility and Qualifications</span>
              </h4>
              <p className="text-xs text-[#525666]">
                <strong>Experience Required:</strong>{' '}
                {selectedJob.requiredExperience || `${selectedJob.minExperienceYears ?? 2}+ years`}
              </p>
              {selectedJob.qualificationsList && selectedJob.qualificationsList.length > 0 ? (
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[#3B4256]">
                  {selectedJob.qualificationsList.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              ) : selectedJob.requirements ? (
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[#3B4256]">
                  {selectedJob.requirements
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                </ul>
              ) : (
                <p className="text-xs text-[#525666]">
                  Open to candidates re-entering the workforce with relevant foundational skills.
                </p>
              )}
            </div>

            {/* 7. Return-to-Work Support */}
            {(selectedJob.isReturnship ||
              selectedJob.careerBreakFriendly ||
              selectedJob.maternityReturnerFriendly ||
              selectedJob.flexibleWorkingHours ||
              selectedJob.partTimeAvailable ||
              selectedJob.trainingAndRejoiningSupport ||
              (selectedJob.benefitsList && selectedJob.benefitsList.length > 0)) && (
              <div className="p-4 rounded-2xl bg-[#F8E8ED]/40 border border-[#D58AA0]/35 space-y-2.5">
                <h4 className="text-sm font-bold text-[#243B5A] flex items-center gap-1.5">
                  <HeartHandshake className="w-4 h-4 text-[#A84F70]" />
                  <span>Return-to-Work Support</span>
                </h4>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {selectedJob.isReturnship && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#D58AA0]/40 text-[#A84F70] font-bold">
                      Returnship Opportunity
                    </span>
                  )}
                  {selectedJob.careerBreakFriendly && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800 font-bold">
                      Career Break Friendly
                    </span>
                  )}
                  {selectedJob.maternityReturnerFriendly && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#D58AA0]/40 text-[#A84F70] font-bold">
                      Maternity Returner Friendly
                    </span>
                  )}
                  {selectedJob.flexibleWorkingHours && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#7696B8]/40 text-[#243B5A] font-bold">
                      Flexible Working Hours
                    </span>
                  )}
                  {selectedJob.partTimeAvailable && (
                    <span className="px-2.5 py-1 rounded-full bg-white border border-amber-200 text-amber-800 font-bold">
                      Part-time Available
                    </span>
                  )}
                </div>
                {selectedJob.trainingAndRejoiningSupport && (
                  <p className="text-xs text-[#243B5A] leading-relaxed">
                    <strong>Training &amp; Rejoining Support:</strong>{' '}
                    {selectedJob.trainingAndRejoiningSupport}
                  </p>
                )}
                {selectedJob.benefitsList && selectedJob.benefitsList.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-[#243B5A] mb-1">Benefits</div>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-[#3B4256]">
                      {selectedJob.benefitsList.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* 8. Uploaded Job Description Document */}
            {selectedJob.document && (
              <div className="p-4 rounded-2xl bg-[#FAF7F8] border border-[#E9E4E5] space-y-2.5">
                <h4 className="text-sm font-bold text-[#243B5A]">Uploaded Job Description</h4>
                {docError && (
                  <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    {docError}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#E9E4E5]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#243B5A] truncate">
                        {selectedJob.document.originalFilename}
                      </div>
                      <div className="text-[11px] text-[#525666]">
                        {formatFileSize(selectedJob.document.fileSize)} •{' '}
                        {selectedJob.document.mimeType?.includes('pdf') ? 'PDF' : 'Word Document'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedJob.document.mimeType?.includes('pdf') && (
                      <button
                        type="button"
                        disabled={docBusy}
                        onClick={() => handleCandidateDocumentAction(selectedJob, 'preview')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#243B5A] hover:bg-[#FAF7F8]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={docBusy}
                      onClick={() => handleCandidateDocumentAction(selectedJob, 'download')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
              >
                Close
              </button>
              <button
                onClick={() => {
                  const j = selectedJob;
                  setSelectedJob(null);
                  handleOpenApplyModal(j);
                }}
                className="px-5 py-2 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3E5C] shadow-sm"
              >
                Apply with Career Gap Passport
              </button>
            </div>
          </div>
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full h-[80vh] flex flex-col overflow-hidden border border-[#E9E4E5] shadow-2xl">
            <div className="px-5 py-3.5 border-b border-[#E9E4E5] flex items-center justify-between">
              <span className="text-xs font-bold text-[#243B5A]">Job Description Preview</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(pdfPreviewUrl);
                  setPdfPreviewUrl(null);
                }}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F8] text-[#525666]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              src={pdfPreviewUrl}
              title="Candidate Job Description Preview"
              className="w-full flex-1 border-0"
            />
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {applyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Apply for {applyJob.title}
                </h3>
                <p className="text-xs text-slate-500">{applyJob.companyName}</p>
              </div>
              <button
                onClick={() => setApplyJob(null)}
                className="p-1 rounded-full hover:bg-slate-100 text-[#525666]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {applySuccess ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <h4 className="text-base font-bold text-slate-900">Application Submitted!</h4>
                <p className="text-xs text-slate-500">
                  The employer has received your cover note and full verified Career Gap Passport.
                </p>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                {/* Passport Attachment Banner */}
                <div className="p-3 rounded-2xl bg-brand-50 border border-brand-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-brand-800">
                    <Compass className="w-4 h-4 text-brand-600" />
                    <span>Attach Career Gap Passport™</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={includePassport}
                    onChange={(e) => setIncludePassport(e.target.checked)}
                    className="w-4 h-4 text-brand-600 rounded border-slate-300"
                  />
                </div>

                {/* Stored Master Resume Banner */}
                {localStorage.getItem('careerbridge_resume_url') && (
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Master Resume Document</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Stored on Server
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Personalized Comeback Note
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setApplyJob(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applying}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-rosebud-500 hover:from-brand-700 hover:to-rosebud-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-brand-500/20 disabled:opacity-50"
                  >
                    {applying ? 'Sending...' : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
