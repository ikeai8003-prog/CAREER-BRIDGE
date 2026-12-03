import React, { useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { connectStompTopic } from '../../utils/stompClient';

export const MentorshipHubSection: React.FC = () => {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState<'browse' | 'requests' | 'apply' | 'mentor-console'>('browse');
  const [mentors, setMentors] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [minExpFilter, setMinExpFilter] = useState<number>(0);

  const [myMentorState, setMyMentorState] = useState<{
    mentorProfile: any;
    hasApplication: boolean;
    isVerified: boolean;
    history: any[];
  }>({ mentorProfile: null, hasApplication: false, isVerified: false, history: [] });

  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  // Request Mentorship Modal
  const [requestTargetMentor, setRequestTargetMentor] = useState<any | null>(null);
  const [requestReason, setRequestReason] = useState('');
  const [requestTopics, setRequestTopics] = useState('');

  // Mentor Application Form
  const [appForm, setAppForm] = useState({
    companyName: user?.profile?.placementEmployer || user?.profile?.previousCompany || '',
    currentJobRole: user?.profile?.placementJobTitle || user?.profile?.targetRole || '',
    industry: user?.profile?.previousIndustry || 'Technology',
    yearsExperience: user?.profile?.yearsExperience || 5,
    skills: user?.profile?.skills || '',
    mentorshipAreas: 'Career Comeback, Technical Refresh, Interview Prep',
    languages: 'English',
    bio: user?.profile?.bio || '',
    linkedinUrl: '',
    supportingInfo: '',
    resumeDocumentKey: '',
    resumeFilename: '',
  });
  const [uploadingResume, setUploadingResume] = useState(false);

  // Availability form (verified mentors only)
  const [availabilityStatus, setAvailabilityStatus] = useState<'AVAILABLE' | 'BUSY' | 'UNAVAILABLE'>('AVAILABLE');
  const [availabilityNotes, setAvailabilityNotes] = useState('');

  // Schedule Session Modal (verified mentors only)
  const [sessionTargetReq, setSessionTargetReq] = useState<any | null>(null);
  const [sessionForm, setSessionForm] = useState({ title: '', scheduledAt: '', durationMinutes: 45, meetingLink: '', notes: '' });

  // Private 1:1 Conversation Drawer/Modal
  const [activeConversationReq, setActiveConversationReq] = useState<any | null>(null);
  const [privateMessages, setPrivateMessages] = useState<any[]>([]);
  const [privateMsgInput, setPrivateMsgInput] = useState('');
  const [privateMsgCanSend, setPrivateMsgCanSend] = useState(false);
  const [pendingPrivateAttachment, setPendingPrivateAttachment] = useState<{
    attachmentKey: string;
    attachmentFilename: string;
    attachmentMimeType: string;
    attachmentSize: number;
  } | null>(null);
  const [uploadingPrivateAtt, setUploadingPrivateAtt] = useState(false);

  const loadAllMentorshipData = async () => {
    setLoading(true);
    try {
      const [mentorsRes, meRes, reqRes] = await Promise.all([
        api.getVerifiedMentors({
          search: searchQuery || undefined,
          skill: skillFilter || undefined,
          industry: industryFilter || undefined,
          minExperience: minExpFilter > 0 ? minExpFilter : undefined,
        }),
        api.getMyMentorStatus().catch(() => ({ mentorProfile: null, hasApplication: false, isVerified: false, history: [] })),
        api.getMentorshipRequests().catch(() => ({ outgoingRequests: [], incomingRequests: [], isVerifiedMentor: false })),
      ]);
      setMentors(mentorsRes.mentors || []);
      setMyMentorState(meRes);
      if (meRes.mentorProfile?.availabilityStatus) {
        setAvailabilityStatus(meRes.mentorProfile.availabilityStatus);
        setAvailabilityNotes(meRes.mentorProfile.availabilityNotes || '');
      }
      setOutgoingRequests(reqRes.outgoingRequests || []);
      setIncomingRequests(reqRes.incomingRequests || []);
    } catch (err: any) {
      setBanner(err.message || 'Unable to load mentorship data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllMentorshipData();
  }, []);

  const openPrivateConversation = async (req: any) => {
    setActiveConversationReq(req);
    setPendingPrivateAttachment(null);
    try {
      const res = await api.getMentorshipMessages(req.id);
      setPrivateMessages(res.messages || []);
      setPrivateMsgCanSend(
        typeof res.canSend === 'boolean'
          ? res.canSend
          : req.mentorUserId === user?.id && myMentorState.isVerified
      );
    } catch (err: any) {
      setBanner(err.message || 'Unable to load mentorship messages.');
    }
  };

  useEffect(() => {
    if (!activeConversationReq) return;
    const token = localStorage.getItem('careerbridge_token') || '';
    if (!token) return;
    return connectStompTopic(`/topic/mentorship.${activeConversationReq.id}`, token, (evt) => {
      if (evt.type === 'MENTORSHIP_MESSAGE' && evt.payload) {
        setPrivateMessages((prev) => (prev.some((m) => m.id === evt.payload.id) ? prev : [...prev, evt.payload]));
      }
    });
  }, [activeConversationReq?.id]);

  const handleSendMentorshipRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTargetMentor || !requestReason.trim()) return;
    try {
      await api.createMentorshipRequest({
        mentorUserId: requestTargetMentor.userId,
        reason: requestReason.trim(),
        preferredTopics: requestTopics.trim() || undefined,
      });
      setRequestTargetMentor(null);
      setRequestReason('');
      setRequestTopics('');
      setBanner('Mentorship request sent! Track responses in My Mentorship.');
      setSubTab('requests');
      loadAllMentorshipData();
    } catch (err: any) {
      setBanner(err.message || 'Unable to send mentorship request.');
    }
  };

  const handleSubmitMentorApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.applyToBecomeMentor({
        ...appForm,
        yearsExperience: Number(appForm.yearsExperience) || 0,
      });
      setBanner(res.message || 'Mentor application submitted for Admin review.');
      loadAllMentorshipData();
    } catch (err: any) {
      setBanner(err.message || 'Failed to submit mentor application.');
    }
  };

  const handleSaveAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.updateMentorAvailability({ availabilityStatus, availabilityNotes });
      setBanner('Mentor availability updated.');
      loadAllMentorshipData();
    } catch (err: any) {
      setBanner(err.message || 'Unable to update availability.');
    }
  };

  const handleScheduleSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionTargetReq) return;
    try {
      await api.scheduleMentorshipSession(sessionTargetReq.id, {
        ...sessionForm,
        durationMinutes: Number(sessionForm.durationMinutes) || 45,
      });
      setSessionTargetReq(null);
      setSessionForm({ title: '', scheduledAt: '', durationMinutes: 45, meetingLink: '', notes: '' });
      setBanner('Mentoring session scheduled and mentee notified.');
      loadAllMentorshipData();
    } catch (err: any) {
      setBanner(err.message || 'Unable to schedule session.');
    }
  };

  const handleSendPrivateMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationReq || (!privateMsgInput.trim() && !pendingPrivateAttachment)) return;
    try {
      const res = await api.sendMentorshipMessage(
        activeConversationReq.id,
        privateMsgInput.trim(),
        pendingPrivateAttachment || undefined
      );
      setPrivateMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setPrivateMsgInput('');
      setPendingPrivateAttachment(null);
    } catch (err: any) {
      setBanner(err.message || 'Failed to send message.');
    }
  };

  const handleUploadPrivateAttachment = async (file: File) => {
    if (!activeConversationReq) return;
    setUploadingPrivateAtt(true);
    try {
      const uploaded = await api.uploadMentorshipAttachment(activeConversationReq.id, file);
      setPendingPrivateAttachment(uploaded);
    } catch (err: any) {
      setBanner(err.message || 'Failed to upload mentorship attachment.');
    } finally {
      setUploadingPrivateAtt(false);
    }
  };

  const handleDownloadPrivateAttachment = async (requestId: string, messageId: string, filename: string) => {
    try {
      const blob = await api.fetchMentorshipAttachmentBlob(requestId, messageId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'mentorship-attachment';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setBanner(err.message || 'Unable to download private attachment.');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Sub-navigation bar inside Professional Portal */}
      <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubTab('browse')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              subTab === 'browse' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5]'
            }`}
          >
            Browse Verified Mentors ({mentors.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              subTab === 'requests' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5]'
            }`}
          >
            My Mentorship ({outgoingRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('apply')}
            className={`px-3.5 py-2 rounded-xl transition-all ${
              subTab === 'apply' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] text-[#243B5A] border border-[#E9E4E5]'
            }`}
          >
            {myMentorState.hasApplication ? 'Mentor Application Status' : 'Become a Mentor'}
          </button>
          {myMentorState.isVerified && (
            <button
              type="button"
              onClick={() => setSubTab('mentor-console')}
              className={`px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 ${
                subTab === 'mentor-console'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Mentor Workspace ({incomingRequests.length})</span>
            </button>
          )}
        </div>

        {myMentorState.isVerified && (
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" />
            Verified Mentor
          </span>
        )}
      </div>

      {banner && (
        <div className="p-3.5 rounded-2xl bg-[#F8E8ED] border border-[#D58AA0]/50 text-[#243B5A] text-xs font-semibold flex justify-between items-center">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-[#A84F70] font-bold">Dismiss</button>
        </div>
      )}

      {/* 1. BROWSE VERIFIED MENTORS */}
      {subTab === 'browse' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search mentors by name, role, bio..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
              />
            </div>
            <input
              type="text"
              placeholder="Skills (e.g. Java, Product)"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
            />
            <input
              type="text"
              placeholder="Industry (e.g. FinTech)"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
            />
            <div className="flex gap-2">
              <select
                value={minExpFilter}
                onChange={(e) => setMinExpFilter(Number(e.target.value))}
                className="flex-1 px-2.5 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
              >
                <option value={0}>Any Experience</option>
                <option value={3}>3+ Years</option>
                <option value={5}>5+ Years</option>
                <option value={8}>8+ Years</option>
              </select>
              <button
                type="button"
                onClick={loadAllMentorshipData}
                className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
              >
                Filter
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-[#525666]">Loading verified mentors...</div>
          ) : mentors.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
              No verified mentors match the current filters yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mentors.map((mentor) => (
                <div key={mentor.id} className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif text-base font-bold text-[#243B5A]">{mentor.fullName}</h4>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            Verified Mentor
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#A84F70] mt-0.5">
                          {mentor.currentJobRole}{mentor.companyName ? ` @ ${mentor.companyName}` : ''} • {mentor.industry} • {mentor.yearsExperience}+ yrs
                        </p>
                        {(mentor.placementEmployer || mentor.languages) && (
                          <p className="text-[11px] text-[#525666]">
                            {mentor.placementEmployer ? `Placed at ${mentor.placementEmployer}` : ''}
                            {mentor.placementEmployer && mentor.languages ? ' • ' : ''}
                            {mentor.languages ? `Languages: ${mentor.languages}` : ''}
                          </p>
                        )}
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        mentor.availabilityStatus === 'AVAILABLE' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                      }`}>
                        {mentor.availabilityStatus}
                      </span>
                    </div>

                    <p className="text-xs text-[#525666] leading-relaxed">{mentor.bio}</p>

                    <div className="text-[11px] text-[#243B5A]">
                      <strong>Areas:</strong> {mentor.mentorshipAreas}
                    </div>
                    <div className="text-[11px] text-[#525666]">
                      <strong>Skills:</strong> {mentor.skills}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between gap-2">
                    {mentor.linkedinUrl ? (
                      <a
                        href={mentor.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#243B5A] hover:underline inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Profile Link</span>
                      </a>
                    ) : <span />}

                    {mentor.userId !== user?.id && (
                      <button
                        type="button"
                        onClick={() => setRequestTargetMentor(mentor)}
                        className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5 text-[#D58AA0]" />
                        <span>Request Mentorship</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. OUTGOING MENTORSHIP REQUESTS, SESSIONS & PRIVATE CHAT */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          {outgoingRequests.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
              You have not requested mentorship yet. Browse Verified Mentors to send a request!
            </div>
          ) : (
            outgoingRequests.map((req) => (
              <div key={req.id} className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-[#243B5A]">{req.mentorName}</h4>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        req.status === 'ACCEPTED' ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'DECLINED' ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#525666]">{req.mentorJobRole} • {req.mentorIndustry}</p>
                    <p className="text-xs text-[#243B5A] mt-1.5"><strong>Reason:</strong> {req.reason}</p>
                    {req.responseNote && (
                      <p className="text-xs text-emerald-800 mt-1"><strong>Mentor note:</strong> {req.responseNote}</p>
                    )}
                  </div>

                  {req.status !== 'DECLINED' && (
                    <button
                      type="button"
                      onClick={() => openPrivateConversation(req)}
                      className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Private 1:1 Chat</span>
                    </button>
                  )}
                </div>

                {req.sessions?.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#243B5A]">Scheduled Mentoring Sessions</div>
                    {req.sessions.map((s: any) => (
                      <div key={s.id} className="text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          📅 <strong>{s.title}</strong> • {new Date(s.scheduledAt).toLocaleString()} ({s.durationMinutes} mins) — {s.status}
                        </span>
                        {s.meetingLink && (
                          <a href={s.meetingLink} target="_blank" rel="noopener noreferrer" className="text-[#A84F70] font-bold underline">
                            Join Meeting
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. APPLY TO BECOME A MENTOR / STATUS */}
      {subTab === 'apply' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-5">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">Mentor Verification Application</h3>
            <p className="text-xs text-[#525666] mt-0.5">
              Share your professional experience and mentorship focus. Once verified by CareerBridge administration, mentor tools activate inside this same portal.
            </p>
          </div>

          {myMentorState.hasApplication && (
            <div className={`p-4 rounded-2xl border text-xs space-y-1 ${
              myMentorState.isVerified
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : myMentorState.mentorProfile?.verificationStatus === 'PENDING'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              <div className="font-bold">
                Current Status: {myMentorState.mentorProfile?.verificationStatus}
              </div>
              {myMentorState.mentorProfile?.rejectionReason && (
                <div>Administrator Note: {myMentorState.mentorProfile.rejectionReason}</div>
              )}
            </div>
          )}

          {!myMentorState.isVerified && (
            <form onSubmit={handleSubmitMentorApplication} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Company / Organization</label>
                  <input value={appForm.companyName} onChange={(e) => setAppForm({ ...appForm, companyName: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="e.g. Microsoft India" />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Current Job Role *</label>
                  <input required value={appForm.currentJobRole} onChange={(e) => setAppForm({ ...appForm, currentJobRole: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="e.g. Senior Engineering Manager" />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Industry *</label>
                  <input required value={appForm.industry} onChange={(e) => setAppForm({ ...appForm, industry: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="e.g. Cloud Technology" />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Years of Experience *</label>
                  <input required type="number" min={0} value={appForm.yearsExperience} onChange={(e) => setAppForm({ ...appForm, yearsExperience: Number(e.target.value) })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">Languages Spoken</label>
                  <input value={appForm.languages} onChange={(e) => setAppForm({ ...appForm, languages: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="e.g. English, Hindi, Telugu" />
                </div>
                <div>
                  <label className="block font-bold text-[#243B5A] mb-1">LinkedIn / Professional Profile</label>
                  <input value={appForm.linkedinUrl} onChange={(e) => setAppForm({ ...appForm, linkedinUrl: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="https://linkedin.com/in/..." />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Upload Resume / Supporting Document (Optional)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-[#FFFCFA] font-bold text-[#243B5A] cursor-pointer hover:bg-[#F8E8ED]/40">
                    <Upload className="w-3.5 h-3.5 text-[#A84F70]" />
                    <span>{uploadingResume ? 'Uploading...' : 'Choose Resume (PDF/DOC)'}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingResume(true);
                        try {
                          const res = await api.uploadMentorResume(f);
                          setAppForm((prev) => ({
                            ...prev,
                            resumeDocumentKey: res.resumeDocumentKey,
                            resumeFilename: res.resumeFilename,
                          }));
                        } catch (err: any) {
                          setBanner(err.message || 'Resume upload failed.');
                        } finally {
                          setUploadingResume(false);
                        }
                      }}
                    />
                  </label>
                  {appForm.resumeFilename && (
                    <span className="text-[11px] font-semibold text-emerald-700">Attached: {appForm.resumeFilename}</span>
                  )}
                </div>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Skills &amp; Expertise *</label>
                <input required value={appForm.skills} onChange={(e) => setAppForm({ ...appForm, skills: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="Java, System Design, Engineering Leadership" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Mentorship Areas *</label>
                <input required value={appForm.mentorshipAreas} onChange={(e) => setAppForm({ ...appForm, mentorshipAreas: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Professional Introduction *</label>
                <textarea required rows={3} value={appForm.bio} onChange={(e) => setAppForm({ ...appForm, bio: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="Describe your background and how you support women returning to work..." />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Supporting Information for Admin</label>
                <textarea rows={2} value={appForm.supportingInfo} onChange={(e) => setAppForm({ ...appForm, supportingInfo: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" placeholder="Certifications, coaching hours, or returnship experience..." />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white font-bold hover:bg-[#1B2E46]">
                {myMentorState.hasApplication ? 'Re-submit Application' : 'Submit Mentor Application'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* 4. VERIFIED MENTOR CONSOLE (STRICTLY VERIFIED MENTORS ONLY) */}
      {subTab === 'mentor-console' && myMentorState.isVerified && (
        <div className="space-y-5">
          {/* Availability Management */}
          <form onSubmit={handleSaveAvailability} className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
            <h4 className="font-serif text-base font-bold text-[#243B5A]">Mentorship Availability</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <select
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value as any)}
                className="p-2.5 rounded-xl border border-[#DDD5D7] bg-white font-bold text-[#243B5A]"
              >
                <option value="AVAILABLE">Available for Mentees</option>
                <option value="BUSY">Busy (Limited Capacity)</option>
                <option value="UNAVAILABLE">Temporarily Unavailable</option>
              </select>
              <input
                type="text"
                value={availabilityNotes}
                onChange={(e) => setAvailabilityNotes(e.target.value)}
                placeholder="Preferred weekly slots (e.g. Wed/Fri 6-8 PM IST)"
                className="md:col-span-2 p-2.5 rounded-xl border border-[#DDD5D7]"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">
              Update Availability
            </button>
          </form>

          {/* Incoming Mentorship Requests & Active Mentees */}
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-4">
            <h4 className="font-serif text-base font-bold text-[#243B5A]">Incoming Requests &amp; Active Mentees ({incomingRequests.length})</h4>
            {incomingRequests.length === 0 ? (
              <div className="text-xs text-[#525666] py-6 text-center">No incoming mentorship requests yet.</div>
            ) : (
              incomingRequests.map((req) => (
                <div key={req.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#243B5A]">{req.menteeName}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#525666] mt-1">{req.reason}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {req.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.respondToMentorshipRequest(req.id, 'ACCEPTED');
                              loadAllMentorshipData();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.respondToMentorshipRequest(req.id, 'DECLINED');
                              loadAllMentorshipData();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {req.status === 'ACCEPTED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setSessionTargetReq(req)}
                            className="px-3 py-1.5 rounded-xl bg-[#A84F70] text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Schedule Session</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openPrivateConversation(req)}
                            className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Message Mentee</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Request Mentorship Modal */}
      {requestTargetMentor && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSendMentorshipRequest} className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">Request Mentorship from {requestTargetMentor.fullName}</h4>
              <button type="button" onClick={() => setRequestTargetMentor(null)}><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              placeholder="Preferred Topics (e.g. Resume review, React interview prep)"
              value={requestTopics}
              onChange={(e) => setRequestTopics(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <textarea
              required
              rows={4}
              placeholder="Explain why you are requesting mentorship and what goals you want to achieve..."
              value={requestReason}
              onChange={(e) => setRequestReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRequestTargetMentor(null)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Send Request</button>
            </div>
          </form>
        </div>
      )}

      {/* Schedule Session Modal */}
      {sessionTargetReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleScheduleSession} className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <h4 className="font-serif font-bold text-base text-[#243B5A]">Schedule Session with {sessionTargetReq.menteeName}</h4>
            <input required placeholder="Session Title" value={sessionForm.title} onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input required type="datetime-local" value={sessionForm.scheduledAt} onChange={(e) => setSessionForm({ ...sessionForm, scheduledAt: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input placeholder="Meeting Link" value={sessionForm.meetingLink} onChange={(e) => setSessionForm({ ...sessionForm, meetingLink: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <textarea rows={2} placeholder="Session notes / agenda" value={sessionForm.notes} onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSessionTargetReq(null)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Schedule Session</button>
            </div>
          </form>
        </div>
      )}

      {/* Private 1:1 Conversation Modal */}
      {activeConversationReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#E9E4E5]">
            <div className="px-5 py-3.5 border-b border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm text-[#243B5A]">
                  Private Mentorship Conversation
                </h4>
                <p className="text-[11px] text-[#525666]">
                  {activeConversationReq.mentorName} &harr; {activeConversationReq.menteeName} (Isolated from community chats)
                </p>
              </div>
              <button type="button" onClick={() => setActiveConversationReq(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto space-y-2.5 bg-[#FFFCFA]/60">
              {privateMessages.length === 0 ? (
                <div className="text-center text-xs text-[#525666] py-8">
                  {privateMsgCanSend
                    ? 'Send a message or attach resources to start your private 1:1 mentorship conversation.'
                    : 'No private messages from your mentor yet. Mentor guidance and attachments will appear here.'}
                </div>
              ) : (
                privateMessages.map((pm) => (
                  <div key={pm.id} className={`flex flex-col ${pm.isOwn ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs border space-y-1.5 ${
                      pm.isOwn ? 'bg-[#E8F0F8] border-[#7696B8]/40 text-[#243B5A]' : 'bg-white border-[#E9E4E5] text-[#243B5A]'
                    }`}>
                      <div className="font-bold text-[10px]">{pm.senderName}</div>
                      {pm.content && <div>{pm.content}</div>}
                      {pm.hasAttachment && (
                        <button
                          type="button"
                          onClick={() => handleDownloadPrivateAttachment(activeConversationReq.id, pm.id, pm.attachmentFilename)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFCFA] border border-[#DDD5D7] text-[11px] font-bold text-[#243B5A] hover:bg-[#F8E8ED]/50"
                        >
                          <Download className="w-3 h-3 text-[#A84F70]" />
                          <span>{pm.attachmentFilename || 'Attachment'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            {privateMsgCanSend ? (
              <form onSubmit={handleSendPrivateMessage} className="p-3.5 border-t border-[#E9E4E5] space-y-2">
                {pendingPrivateAttachment && (
                  <div className="flex items-center justify-between px-3 py-1 rounded-lg bg-[#F8E8ED]/60 text-[11px] text-[#243B5A]">
                    <span>Attached: <strong>{pendingPrivateAttachment.attachmentFilename}</strong></span>
                    <button type="button" onClick={() => setPendingPrivateAttachment(null)} className="text-[#A84F70] font-bold">
                      Remove
                    </button>
                  </div>
                )}
                <div className="flex gap-2 items-center">
                  <label
                    title="Attach image or resource"
                    className="p-2 rounded-xl border border-[#DDD5D7] bg-[#FFFCFA] hover:bg-[#F8E8ED] cursor-pointer text-[#243B5A]"
                  >
                    <Paperclip className="w-4 h-4 text-[#A84F70]" />
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadPrivateAttachment(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={privateMsgInput}
                    onChange={(e) => setPrivateMsgInput(e.target.value)}
                    placeholder={uploadingPrivateAtt ? 'Uploading attachment...' : 'Write a private mentor message...'}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#DDD5D7] text-xs"
                  />
                  <button type="submit" disabled={uploadingPrivateAtt} className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold disabled:opacity-50">
                    Send
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-3.5 border-t border-[#E9E4E5] bg-[#FFFCFA] flex items-center gap-2 text-xs text-[#243B5A]">
                <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0" />
                <span>Only verified mentors can send messages or attachments in private mentorship conversations.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
