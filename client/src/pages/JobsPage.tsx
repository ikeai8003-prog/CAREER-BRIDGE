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
} from 'lucide-react';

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
  const [workModeFilter, setWorkModeFilter] = useState(initialWorkMode);
  const [returnshipOnly, setReturnshipOnly] = useState(initialTab === 'returnships');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      if (initialTab === 'returnships') {
        setReturnshipOnly(true);
      }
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

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const [jobsRes, appsRes, savedRes, aiRecRes] = await Promise.all([
        api.getJobs({
          q: searchQuery,
          workMode: workModeFilter,
          isReturnship: returnshipOnly,
        }),
        api.getMyApplications().catch(() => ({ applications: [] })),
        api.getMySavedJobs().catch(() => ({ savedJobs: [] })),
        api.getAiRecommendedJobs().catch(() => ({ recommendations: [] })),
      ]);

      setJobs(jobsRes.jobs || []);
      setMyApplications(appsRes.applications || []);
      setSavedJobIds((savedRes.savedJobs || []).map((j: any) => j.id));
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
  }, [workModeFilter, returnshipOnly]);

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

  // Four categories of available jobs for returning professionals
  const exploreJobs = jobs;
  const recommendedJobs = [...jobs]
    .filter((j) => {
      if (aiMatches[j.id]?.matchScore !== undefined) return aiMatches[j.id].matchScore > 0 || j.isReturnship;
      if (user?.profile?.targetRole && j.title?.toLowerCase().includes(user.profile.targetRole.toLowerCase())) return true;
      if (user?.profile?.skills) {
        const userSkills = user.profile.skills.toLowerCase().split(',').map((s) => s.trim());
        const hasSkillMatch = userSkills.some((s) => s && j.requiredSkills?.toLowerCase().includes(s));
        if (hasSkillMatch) return true;
      }
      return j.isReturnship || (j.minExperienceYears ?? 2) <= 3;
    })
    .sort((a, b) => (aiMatches[b.id]?.matchScore ?? 0) - (aiMatches[a.id]?.matchScore ?? 0));
  const returnshipOpportunities = jobs.filter(
    (j) => j.isReturnship || j.employmentType === 'RETURNERSHIP'
  );
  const careerFriendlyJobs = jobs.filter(
    (j) =>
      j.isReturnship ||
      j.workMode === 'REMOTE' ||
      j.workMode === 'HYBRID' ||
      /gap|break|flexible|mentor|support/i.test(j.description || '') ||
      /gap|break|flexible|mentor|return/i.test(j.requirements || '')
  );

  const activeJobsToDisplay =
    activeTab === 'explore'
      ? exploreJobs
      : activeTab === 'recommended'
        ? (recommendedJobs.length > 0 ? recommendedJobs : exploreJobs)
        : activeTab === 'returnships'
          ? (returnshipOpportunities.length > 0 ? returnshipOpportunities : exploreJobs)
          : activeTab === 'career-friendly'
            ? (careerFriendlyJobs.length > 0 ? careerFriendlyJobs : exploreJobs)
            : [];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#243B5A] text-xs font-bold mb-2 border border-[#D58AA0]/30">
              <Briefcase className="w-3.5 h-3.5 text-[#D58AA0]" />
              <span>Inclusive Returnships & Comeback Marketplace</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
              Jobs & Returnships
            </h2>
            <p className="mt-1 text-xs text-[#777985] max-w-2xl">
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
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            Explore Jobs ({exploreJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('recommended')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'recommended'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            Recommended Jobs ({recommendedJobs.length || exploreJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('returnships')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'returnships'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            Returnship Opportunities ({returnshipOpportunities.length})
          </button>
          <button
            onClick={() => setActiveTab('career-friendly')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'career-friendly'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            Career-Friendly Jobs ({careerFriendlyJobs.length})
          </button>
          <button
            onClick={() => setActiveTab('applications')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'applications'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            My Applications ({myApplications.length})
          </button>
          <button
            onClick={() => setActiveTab('saved')}
            className={`px-3.5 py-2 rounded-xl transition-all ${activeTab === 'saved'
                ? 'bg-white text-[#243B5A] shadow-xs font-bold border-b-2 border-[#D58AA0]'
                : 'text-[#777985] hover:text-[#243B5A]'
              }`}
          >
            Saved ({savedJobIds.length})
          </button>
        </div>
      </div>

      {/* Search & Filter Bar (Active for explore, recommended, returnships, and career-friendly views) */}
      {['explore', 'recommended', 'returnships', 'career-friendly'].includes(activeTab) && (
        <form onSubmit={handleSearchSubmit} className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col md:flex-row items-center gap-3">
          <div className="flex-1 relative w-full">
            <Search className="w-4 h-4 text-[#777985] absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, skill (e.g. React, Agile, Leadership), or company..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#D58AA0] focus:outline-none bg-[#FFFCFA]"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={workModeFilter}
              onChange={(e) => setWorkModeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs focus:ring-2 focus:ring-[#D58AA0] bg-white font-medium"
            >
              <option value="ALL">All Work Modes</option>
              <option value="REMOTE">Remote Only</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">On-site</option>
            </select>

            <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs font-semibold text-[#243B5A] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={returnshipOnly}
                onChange={(e) => setReturnshipOnly(e.target.checked)}
                className="w-3.5 h-3.5 text-[#A84F70] rounded border-slate-300"
              />
              <span>Returnships Only</span>
            </label>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shadow-xs"
            >
              Search
            </button>
          </div>
        </form>
      )}

      {/* Main Tab Content for Job Views */}
      {['explore', 'recommended', 'returnships', 'career-friendly'].includes(activeTab) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeJobsToDisplay.length === 0 ? (
            <div className="col-span-full p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#777985]">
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
                        <div className="text-xs font-medium text-[#777985] flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="flex items-center gap-1 font-bold text-[#243B5A]">
                            <Building className="w-3.5 h-3.5 text-[#7696B8]" />
                            <span>{job.companyName}</span>
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            <span>{job.location}</span>
                          </span>
                          <span>•</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {job.workMode}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                            {job.employmentType}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleSave(job.id)}
                        className={`p-2 rounded-xl border transition-colors shrink-0 ${isSaved
                            ? 'border-[#D58AA0] bg-[#F8E8ED] text-[#A84F70]'
                            : 'border-[#E9E4E5] hover:bg-slate-50 text-slate-400'
                          }`}
                        title={isSaved ? 'Remove from saved' : 'Save job'}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#A84F70]' : ''}`} />
                      </button>
                    </div>

                    {/* Job Description Preview */}
                    <p className="text-xs text-[#777985] line-clamp-2 leading-relaxed">
                      {job.description}
                    </p>

                    {/* Salary Range & Application Deadline */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                      {job.salaryRange && (
                        <div className="flex items-center gap-1 font-bold text-emerald-700">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{job.salaryRange}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1 text-[11px] font-medium text-[#777985]">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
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
                    <h3 className="text-base font-bold text-[#243B5A]">{app.job.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {app.job.workMode}
                    </span>
                  </div>
                  <p className="text-xs text-[#777985] mt-1">
                    {app.job.companyName} • Applied on {new Date(app.appliedAt).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-[#243B5A] mt-2 italic bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E9E4E5] max-w-xl">
                    "{app.coverLetter}"
                  </p>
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
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-[#777985] text-xs">
              You haven't submitted any applications yet. Browse Explore Jobs or Returnship Opportunities to apply!
            </div>
          )}
        </div>
      )}

      {/* Saved Jobs Tab */}
      {activeTab === 'saved' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.filter(j => savedJobIds.includes(j.id)).map((job) => (
            <div
              key={job.id}
              className="p-6 rounded-3xl bg-white border border-slate-200 shadow-card flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                <p className="text-xs text-slate-500">{job.companyName} • {job.location}</p>
                <p className="text-xs text-slate-600 mt-2">{job.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
                <button
                  onClick={() => handleToggleSave(job.id)}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Remove from saved
                </button>
                <button
                  onClick={() => handleOpenApplyModal(job)}
                  className="px-4 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                >
                  Apply Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl p-6 max-h-[80vh] overflow-y-auto">
            <button
              onClick={() => setSelectedJob(null)}
              className="absolute top-5 right-5 p-1 rounded-full hover:bg-slate-100 text-slate-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-100 text-brand-700">
                {selectedJob.isReturnship ? 'Returnship Program' : 'Direct Opportunity'}
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">{selectedJob.title}</h2>
              <p className="text-xs font-medium text-slate-500 mt-0.5">
                {selectedJob.companyName} • {selectedJob.location} • {selectedJob.workMode}
              </p>
              {selectedJob.salaryRange && (
                <p className="text-xs font-bold text-emerald-700 mt-1">{selectedJob.salaryRange}</p>
              )}
            </div>

            <div className="space-y-4 text-xs text-slate-700 leading-relaxed border-t border-slate-100 pt-4">
              <div>
                <h4 className="font-bold text-slate-900 mb-1">About the Role</h4>
                <p>{selectedJob.description}</p>
              </div>

              {selectedJob.responsibilities && (
                <div>
                  <h4 className="font-bold text-slate-900 mb-1">Key Responsibilities</h4>
                  <p className="whitespace-pre-line">{selectedJob.responsibilities}</p>
                </div>
              )}

              {selectedJob.requirements && (
                <div>
                  <h4 className="font-bold text-slate-900 mb-1">Requirements & Returner Friendly Qualifications</h4>
                  <p className="whitespace-pre-line">{selectedJob.requirements}</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end gap-2">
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
                className="px-5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 shadow-sm"
              >
                Apply with Career Gap Passport
              </button>
            </div>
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
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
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
