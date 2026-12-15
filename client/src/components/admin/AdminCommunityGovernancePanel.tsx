import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Edit2,
  History,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import api from '../../services/api';

interface AdminCommunityGovernancePanelProps {
  legacyReports: any[];
  onResolveLegacyReport: (reportId: string, action: string) => Promise<void>;
}

export const AdminCommunityGovernancePanel: React.FC<AdminCommunityGovernancePanelProps> = ({
  legacyReports,
  onResolveLegacyReport,
}) => {
  const [tab, setTab] = useState<'communities' | 'members' | 'moderation' | 'mentors'>('communities');
  const [communities, setCommunities] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  // Create / Edit community state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCommunityId, setEditingCommunityId] = useState<string | null>(null);
  const [commForm, setCommForm] = useState({
    name: '',
    description: '',
    category: 'Technology',
    coverImageUrl: '',
    guidelines: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });
  const [coverFile, setCoverFile] = useState<File | null>(null);

  // Members management
  const [selectedCommId, setSelectedCommId] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [communityMentors, setCommunityMentors] = useState<any[]>([]);
  const [assignMentorUserId, setAssignMentorUserId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  // Moderation & Reports
  const [reports, setReports] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  // Mentor applications & direct management
  const [mentorApps, setMentorApps] = useState<any[]>([]);
  const [mentorRejectTarget, setMentorRejectTarget] = useState<any | null>(null);
  const [mentorDecisionReason, setMentorDecisionReason] = useState('');
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [isMentorModalOpen, setIsMentorModalOpen] = useState(false);
  const [editingMentorId, setEditingMentorId] = useState<string | null>(null);
  const [mentorForm, setMentorForm] = useState({
    userId: '',
    companyName: '',
    currentJobRole: '',
    industry: 'Technology',
    yearsExperience: 5,
    skills: '',
    mentorshipAreas: 'Career Comeback, Technical Coaching',
    languages: 'English',
    bio: '',
    availabilityStatus: 'AVAILABLE' as 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE',
    linkedinUrl: '',
  });

  const loadCommunities = async () => {
    try {
      const res = await api.getAdminCommunities(searchTerm || undefined);
      const list = res.communities || [];
      setCommunities(list);
      if (!selectedCommId && list.length > 0) {
        setSelectedCommId(list[0].id);
      }
    } catch (err: any) {
      setNotice(err.message || 'Unable to load communities.');
    }
  };

  const loadMembers = async (commId = selectedCommId) => {
    if (!commId) return;
    try {
      const res = await api.getAdminCommunityMembers(commId, memberSearch || undefined);
      setMembers(res.members || []);
    } catch {
      setMembers([]);
    }
  };

  const loadCommunityMentors = async (commId = selectedCommId) => {
    if (!commId || typeof api.getAdminCommunityMentors !== 'function') return;
    try {
      const res = await api.getAdminCommunityMentors(commId);
      setCommunityMentors(res.assignedMentors || []);
    } catch {
      setCommunityMentors([]);
    }
  };

  const loadModeration = async () => {
    try {
      const [repRes, logRes] = await Promise.all([
        api.getAdminCommunityReports(),
        api.getAdminCommunityModerationLogs(),
      ]);
      setReports(repRes.reports || []);
      setLogs(logRes.logs || []);
    } catch {
      // ignore
    }
  };

  const loadMentors = async () => {
    try {
      const [mentorsRes, appsRes] = await Promise.all([
        api.getAdminMentors().catch(() => null),
        api.getAdminMentorApplications().catch(() => null),
      ]);
      setMentorApps(mentorsRes?.mentors || appsRes?.applications || []);
    } catch {
      // ignore
    }
  };

  const openAddMentorModal = async () => {
    setEditingMentorId(null);
    setMentorForm({
      userId: '',
      companyName: '',
      currentJobRole: '',
      industry: 'Technology',
      yearsExperience: 5,
      skills: '',
      mentorshipAreas: 'Career Comeback, Technical Coaching',
      languages: 'English',
      bio: '',
      availabilityStatus: 'AVAILABLE',
      linkedinUrl: '',
    });
    setIsMentorModalOpen(true);
    try {
      const res = await api.getAdminUsers();
      setAllUsers((res.users || []).filter((u: any) => u.status === 'ACTIVE'));
    } catch {
      setAllUsers([]);
    }
  };

  const openEditMentorModal = (m: any) => {
    setEditingMentorId(m.id);
    setMentorForm({
      userId: m.userId || '',
      companyName: m.companyName || '',
      currentJobRole: m.currentJobRole || '',
      industry: m.industry || 'Technology',
      yearsExperience: m.yearsExperience || 0,
      skills: m.skills || '',
      mentorshipAreas: m.mentorshipAreas || '',
      languages: m.languages || '',
      bio: m.bio || '',
      availabilityStatus: (m.availabilityStatus || 'AVAILABLE') as any,
      linkedinUrl: m.linkedinUrl || '',
    });
    setIsMentorModalOpen(true);
  };

  const handleSaveDirectMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMentorId) {
        await api.updateAdminMentor(editingMentorId, {
          ...mentorForm,
          yearsExperience: Number(mentorForm.yearsExperience) || 0,
        });
        setNotice('Mentor profile updated.');
      } else {
        await api.addAdminMentorDirectly({
          ...mentorForm,
          yearsExperience: Number(mentorForm.yearsExperience) || 0,
        });
        setNotice('Mentor added directly and activated immediately as Verified Mentor!');
      }
      setIsMentorModalOpen(false);
      await loadMentors();
    } catch (err: any) {
      setNotice(err.message || 'Unable to save mentor profile.');
    }
  };

  const handleToggleMentorActive = async (m: any) => {
    try {
      const targetStatus = m.isActive ? 'INACTIVE' : 'ACTIVE';
      await api.updateAdminMentorStatus(m.id, targetStatus);
      setNotice(`Mentor ${m.fullName} marked ${targetStatus}. Community memberships remain unaffected.`);
      await loadMentors();
    } catch (err: any) {
      setNotice(err.message || 'Unable to update mentor activation state.');
    }
  };

  useEffect(() => {
    loadCommunities();
    loadModeration();
    loadMentors();
  }, []);

  useEffect(() => {
    if (tab === 'members' && selectedCommId) {
      loadMembers(selectedCommId);
      loadCommunityMentors(selectedCommId);
    }
  }, [tab, selectedCommId]);

  const handleAssignMentorToCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCommId || !assignMentorUserId) return;
    try {
      await api.assignAdminCommunityMentor(selectedCommId, assignMentorUserId);
      setAssignMentorUserId('');
      setNotice('Mentor assigned to this community. Their privileges remain isolated to assigned communities only.');
      await Promise.all([loadCommunityMentors(selectedCommId), loadMembers(selectedCommId), loadMentors(), loadCommunities()]);
    } catch (err: any) {
      setNotice(err.message || 'Unable to assign mentor to community.');
    }
  };

  const handleRemoveMentorFromCommunity = async (userId: string, fullName: string) => {
    if (!selectedCommId) return;
    try {
      await api.removeAdminCommunityMentor(selectedCommId, userId);
      setNotice(`Removed mentor assignment for ${fullName} in this community (other community assignments remain unchanged).`);
      await Promise.all([loadCommunityMentors(selectedCommId), loadMembers(selectedCommId), loadMentors(), loadCommunities()]);
    } catch (err: any) {
      setNotice(err.message || 'Unable to remove mentor assignment.');
    }
  };

  const openCreateModal = () => {
    setEditingCommunityId(null);
    setCommForm({ name: '', description: '', category: 'Technology', coverImageUrl: '', guidelines: '', status: 'ACTIVE' });
    setCoverFile(null);
    setIsModalOpen(true);
  };

  const openEditModal = (c: any) => {
    setEditingCommunityId(c.id);
    setCommForm({
      name: c.name || '',
      description: c.description || '',
      category: c.category || 'Technology',
      coverImageUrl: c.coverImageUrl || '',
      guidelines: c.guidelines || '',
      status: c.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
    setCoverFile(null);
    setIsModalOpen(true);
  };

  const handleSaveCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let savedId = editingCommunityId;
      if (editingCommunityId) {
        await api.updateAdminCommunity(editingCommunityId, commForm);
        setNotice(`Community "${commForm.name}" updated.`);
      } else {
        const res = await api.createAdminCommunity(commForm);
        savedId = res.community?.id;
        setNotice(`Community "${commForm.name}" created dynamically and live in the directory!`);
      }
      if (coverFile && savedId) {
        await api.uploadAdminCommunityCover(savedId, coverFile);
      }
      setIsModalOpen(false);
      await loadCommunities();
    } catch (err: any) {
      setNotice(err.message || 'Failed to save community.');
    }
  };

  const handleImmediateRemoveMember = async (commId: string, userId: string, fullName: string) => {
    try {
      await api.removeAdminCommunityMember(commId, userId);
      setNotice(`${fullName} removed immediately from community. Account & other communities remain untouched.`);
      await loadMembers(commId);
      await loadCommunities();
      await loadModeration();
    } catch (err: any) {
      setNotice(err.message || 'Unable to remove member.');
    }
  };

  const handleMentorDecision = async (mentorProfileId: string, decision: 'VERIFY' | 'REJECT' | 'SUSPEND' | 'REVOKE' | 'RESTORE', reason?: string) => {
    try {
      await api.decideAdminMentorApplication(mentorProfileId, decision, reason);
      setMentorRejectTarget(null);
      setMentorDecisionReason('');
      setNotice(`Mentor status updated (${decision}). Community memberships remain unaffected.`);
      await loadMentors();
    } catch (err: any) {
      setNotice(err.message || 'Unable to update mentor verification.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Admin Sub-tabs */}
      <div className="p-5 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E9E4E5]">
          <div>
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">
              Communities, Members &amp; Mentor Governance
            </h3>
            <p className="text-xs text-[#525666]">
              Create dynamic communities, manage memberships immediately, moderate content, and verify mentors.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] inline-flex items-center gap-1.5 self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Create Community</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <button type="button" onClick={() => setTab('communities')} className={`px-3.5 py-2 rounded-xl ${tab === 'communities' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'}`}>
            Communities ({communities.length})
          </button>
          <button type="button" onClick={() => setTab('members')} className={`px-3.5 py-2 rounded-xl ${tab === 'members' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'}`}>
            Member Management
          </button>
          <button type="button" onClick={() => setTab('moderation')} className={`px-3.5 py-2 rounded-xl ${tab === 'moderation' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'}`}>
            Reports &amp; Audit Logs ({reports.length + legacyReports.length})
          </button>
          <button type="button" onClick={() => setTab('mentors')} className={`px-3.5 py-2 rounded-xl ${tab === 'mentors' ? 'bg-[#243B5A] text-white' : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#243B5A]'}`}>
            Mentor Verification ({mentorApps.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-[#F8E8ED] border border-[#D58AA0]/40 text-xs font-semibold text-[#243B5A] flex justify-between items-center">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-[#A84F70] font-bold">Dismiss</button>
        </div>
      )}

      {/* TAB 1: COMMUNITIES DIRECTORY MANAGEMENT */}
      {tab === 'communities' && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadCommunities()}
                placeholder="Search communities by name, category, description..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
              />
            </div>
            <button type="button" onClick={loadCommunities} className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Search</button>
          </div>

          <div className="space-y-3">
            {communities.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#243B5A]">{c.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold">{c.category}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#525666]">{c.description}</p>
                  <p className="text-[11px] text-[#243B5A] font-semibold">
                    {c.memberCount} Members • {c.assignedMentorCount ?? 0} Assigned Mentors • {c.postCount} Posts • {c.messageCount} Chat Messages
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCommId(c.id);
                      setTab('members');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E9E4E5] text-xs font-bold text-[#243B5A]"
                  >
                    Manage Members
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(c)}
                    className="px-3 py-1.5 rounded-xl bg-[#E8F0F8] text-[#243B5A] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateAdminCommunityStatus(c.id, c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
                      loadCommunities();
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      c.status === 'ACTIVE' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MEMBER MANAGEMENT */}
      {tab === 'members' && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={selectedCommId}
              onChange={(e) => setSelectedCommId(e.target.value)}
              className="p-2.5 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#243B5A] bg-white"
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.memberCount} members)</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Search member name or email..."
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              className="p-2.5 rounded-xl border border-[#DDD5D7] text-xs bg-[#FFFCFA]"
            />
            <button type="button" onClick={() => loadMembers(selectedCommId)} className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">
              Filter Members
            </button>
          </div>

          {/* Community-Specific Mentor Assignment Box */}
          <div className="p-4 rounded-2xl border border-[#D58AA0]/40 bg-[#F8E8ED]/25 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#243B5A]">
                  Assigned Mentors for Selected Community ({communityMentors.length})
                </h4>
                <p className="text-[11px] text-[#525666]">
                  Mentors can post &amp; message ONLY inside communities explicitly assigned to them here. Joining a community as a member never grants mentor access.
                </p>
              </div>
              <form onSubmit={handleAssignMentorToCommunity} className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Select verified mentor to assign"
                  value={assignMentorUserId}
                  onChange={(e) => setAssignMentorUserId(e.target.value)}
                  className="p-2 rounded-xl border border-[#DDD5D7] text-xs bg-white text-[#243B5A] min-w-[200px]"
                >
                  <option value="">Select verified mentor...</option>
                  {mentorApps
                    .filter(
                      (m) =>
                        m.verificationStatus === 'VERIFIED' &&
                        m.isActive !== false &&
                        !communityMentors.some((cm) => cm.userId === m.userId)
                    )
                    .map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName} ({m.currentJobRole})
                      </option>
                    ))}
                </select>
                <button
                  type="submit"
                  disabled={!assignMentorUserId}
                  className="px-3.5 py-2 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3F5C] disabled:opacity-50"
                >
                  Assign Mentor
                </button>
              </form>
            </div>

            {communityMentors.length === 0 ? (
              <div className="text-[11px] text-[#525666] bg-white/80 rounded-xl p-3 border border-[#E9E4E5]">
                No mentors assigned to this community yet. Members will have read-only access until a mentor is assigned.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {communityMentors.map((cm) => (
                  <div
                    key={cm.userId}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E9E4E5] text-xs"
                  >
                    <span className="font-bold text-[#243B5A]">{cm.fullName}</span>
                    {cm.currentJobRole && <span className="text-[11px] text-[#525666]">({cm.currentJobRole})</span>}
                    <button
                      type="button"
                      onClick={() => handleRemoveMentorFromCommunity(cm.userId, cm.fullName)}
                      className="text-rose-700 font-bold hover:underline ml-1"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {members.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#525666]">No members found in this community.</div>
            ) : (
              members.map((m) => (
                <div key={m.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs text-[#243B5A]">{m.fullName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        m.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800'
                          : m.status === 'SUSPENDED' ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}>
                        {m.status}
                      </span>
                      {m.isAssignedMentor ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                          Assigned Mentor
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          Member
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#525666] mt-0.5">
                      {m.email} • Community Role: {m.communityRole || (m.isAssignedMentor ? 'MENTOR' : 'MEMBER')} • Joined {new Date(m.joinedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {m.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateAdminCommunityMemberStatus(selectedCommId, m.userId, 'SUSPEND', 'Suspended by community admin');
                          loadMembers(selectedCommId);
                          loadModeration();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                      >
                        Suspend
                      </button>
                    )}
                    {m.status === 'SUSPENDED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateAdminCommunityMemberStatus(selectedCommId, m.userId, 'RESTORE');
                          loadMembers(selectedCommId);
                          loadModeration();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Restore
                      </button>
                    )}
                    {m.status !== 'REMOVED' && (
                      <button
                        type="button"
                        onClick={() => handleImmediateRemoveMember(selectedCommId, m.userId, m.fullName)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                      >
                        Remove Member
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: REPORTS & MODERATION HISTORY */}
      {tab === 'moderation' && (
        <div className="space-y-4">
          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
            <h4 className="font-serif text-base font-bold text-[#243B5A]">Reported Community Content</h4>
            {reports.length === 0 && legacyReports.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#525666]">All community reports are resolved.</div>
            ) : (
              <div className="space-y-2.5">
                {reports.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl border border-rose-200 bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-rose-900">
                        [{r.targetType}] in {r.communityName} • Status: {r.status}
                      </div>
                      <p className="text-xs text-[#243B5A] mt-0.5">{r.contentPreview}</p>
                      <p className="text-[11px] text-rose-700 mt-0.5">Reason: {r.reason} (Reporter: {r.reporterName})</p>
                    </div>
                    {r.status === 'PENDING' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.resolveAdminCommunityReport(r.id, 'REMOVE_CONTENT', 'Moderated by admin');
                            loadModeration();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                          Remove Content
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.resolveAdminCommunityReport(r.id, 'DISMISS');
                            loadModeration();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#DDD5D7] text-xs font-bold text-[#525666]"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {legacyReports.map((rep) => (
                  <div key={rep.id} className="p-4 rounded-2xl border border-rose-200 bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold text-rose-900">"{rep.post?.title || 'Reported Discussion'}"</h4>
                      <p className="text-xs text-[#243B5A] mt-0.5">{rep.post?.content}</p>
                      <p className="text-[11px] text-rose-700 mt-0.5">Reason: {rep.reason}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button type="button" onClick={() => onResolveLegacyReport(rep.id, 'DELETE_POST')} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold">
                        Delete Post
                      </button>
                      <button type="button" onClick={() => onResolveLegacyReport(rep.id, 'DISMISS')} className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold">
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
            <h4 className="font-serif text-base font-bold text-[#243B5A] flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#A84F70]" />
              <span>Moderation Audit History ({logs.length})</span>
            </h4>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs flex justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#243B5A]">{l.actionType}</span> • {l.details}
                  </div>
                  <span className="text-[10px] text-[#525666] shrink-0">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MENTOR APPLICATIONS, DIRECT ADDITION & VERIFICATION */}
      {tab === 'mentors' && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-serif text-base font-bold text-[#243B5A]">
                Mentors &amp; Verification Applications ({mentorApps.length})
              </h4>
              <p className="text-xs text-[#525666]">
                Review Placed Women mentor applications OR add an existing user directly as an active Verified Mentor.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddMentorModal}
              className="px-4 py-2 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3F5C] inline-flex items-center gap-1.5 self-start shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Mentor</span>
            </button>
          </div>
          {mentorApps.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525666]">No mentors or applications recorded yet.</div>
          ) : (
            <div className="space-y-3">
              {mentorApps.map((m) => (
                <div key={m.id} className="p-5 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#243B5A]">{m.fullName}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.verificationStatus === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800'
                            : m.verificationStatus === 'PENDING' ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {m.verificationStatus}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.isActive !== false ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {m.isActive !== false ? 'Active' : 'Inactive'}
                        </span>
                        {m.addedMethod === 'ADMIN_DIRECT' && (
                          <span className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                            Direct Admin Add
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A84F70] font-semibold">
                        {m.currentJobRole}{m.companyName ? ` @ ${m.companyName}` : ''} • {m.industry} • {m.yearsExperience}+ yrs ({m.email})
                      </p>
                      <p className="text-xs text-[#525666] mt-1">{m.bio}</p>
                      <p className="text-[11px] text-[#243B5A] mt-1">
                        <strong>Skills:</strong> {m.skills} • <strong>Areas:</strong> {m.mentorshipAreas}
                        {m.languages ? ` • Languages: ${m.languages}` : ''}
                        {m.resumeFilename ? ` • Resume: ${m.resumeFilename}` : ''}
                      </p>
                      {Array.isArray(m.assignedCommunities) && m.assignedCommunities.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="text-[10px] font-bold text-[#525666]">Assigned Communities:</span>
                          {m.assignedCommunities.map((ac: any) => (
                            <span key={ac.communityId} className="px-2 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                              {ac.communityName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditMentorModal(m)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#DDD5D7] text-xs font-bold text-[#243B5A]"
                      >
                        Edit
                      </button>
                      {m.verificationStatus === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => handleToggleMentorActive(m)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                            m.isActive !== false
                              ? 'bg-slate-50 text-slate-800 border-slate-300'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          }`}
                        >
                          {m.isActive !== false ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                      {(m.verificationStatus === 'PENDING' || m.verificationStatus === 'REJECTED' || m.verificationStatus === 'SUSPENDED' || m.verificationStatus === 'REVOKED') && (
                        <button
                          type="button"
                          onClick={() => handleMentorDecision(m.id, 'VERIFY')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                        >
                          Verify Mentor
                        </button>
                      )}
                      {m.verificationStatus === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMentorRejectTarget(m);
                            setMentorDecisionReason('');
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                          Reject
                        </button>
                      )}
                      {m.verificationStatus === 'VERIFIED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleMentorDecision(m.id, 'SUSPEND', 'Suspended by administration')}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                          >
                            Suspend Mentor
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMentorDecision(m.id, 'REVOKE', 'Verification revoked by administration')}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold"
                          >
                            Revoke Verification
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Community Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveCommunity} className="w-full max-w-lg bg-white rounded-3xl p-6 space-y-3 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">
                {editingCommunityId ? 'Edit Community' : 'Create New Community'}
              </h4>
              <button type="button" onClick={() => setIsModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            <input required placeholder="Community Name *" value={commForm.name} onChange={(e) => setCommForm({ ...commForm, name: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input required placeholder="Category * (e.g. Technology, Maternal Health, Career Relaunch)" value={commForm.category} onChange={(e) => setCommForm({ ...commForm, category: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <textarea required rows={3} placeholder="Community Description *" value={commForm.description} onChange={(e) => setCommForm({ ...commForm, description: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <textarea rows={2} placeholder="Community Guidelines" value={commForm.guidelines} onChange={(e) => setCommForm({ ...commForm, guidelines: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select value={commForm.status} onChange={(e) => setCommForm({ ...commForm, status: e.target.value as any })} className="p-2.5 rounded-xl border border-[#DDD5D7] text-xs bg-white font-bold">
                <option value="ACTIVE">ACTIVE (Visible)</option>
                <option value="INACTIVE">INACTIVE (Hidden)</option>
              </select>
              <input placeholder="Cover Image URL (Optional)" value={commForm.coverImageUrl} onChange={(e) => setCommForm({ ...commForm, coverImageUrl: e.target.value })} className="p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            </div>
            <div className="text-xs">
              <label className="font-bold text-[#243B5A] block mb-1">Or Upload Cover Image File:</label>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setCoverFile(e.target.files?.[0] || null)} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">
                {editingCommunityId ? 'Save Changes' : 'Create Community'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Direct Add / Edit Mentor Modal */}
      {isMentorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveDirectMentor} className="w-full max-w-lg bg-white rounded-3xl p-6 space-y-3 shadow-2xl max-h-[88vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">
                {editingMentorId ? 'Edit Verified Mentor Details' : 'Add Verified Mentor Directly'}
              </h4>
              <button type="button" onClick={() => setIsMentorModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>

            {!editingMentorId && (
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Select Existing CareerBridge User *</label>
                <select
                  required
                  value={mentorForm.userId}
                  onChange={(e) => {
                    const selected = allUsers.find((u) => u.id === e.target.value);
                    setMentorForm((prev) => ({
                      ...prev,
                      userId: e.target.value,
                      companyName: prev.companyName || selected?.profile?.placementEmployer || selected?.profile?.previousCompany || '',
                      currentJobRole: prev.currentJobRole || selected?.profile?.placementJobTitle || selected?.profile?.targetRole || '',
                      skills: prev.skills || selected?.profile?.skills || '',
                    }));
                  }}
                  className="w-full p-2.5 rounded-xl border border-[#DDD5D7] bg-white"
                >
                  <option value="">-- Choose an existing user --</option>
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.profile?.fullName || u.email} ({u.email}) — {u.role}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input placeholder="Company Name" value={mentorForm.companyName} onChange={(e) => setMentorForm({ ...mentorForm, companyName: e.target.value })} className="p-2.5 rounded-xl border border-[#DDD5D7]" />
              <input required placeholder="Current Role / Title *" value={mentorForm.currentJobRole} onChange={(e) => setMentorForm({ ...mentorForm, currentJobRole: e.target.value })} className="p-2.5 rounded-xl border border-[#DDD5D7]" />
              <input required placeholder="Industry *" value={mentorForm.industry} onChange={(e) => setMentorForm({ ...mentorForm, industry: e.target.value })} className="p-2.5 rounded-xl border border-[#DDD5D7]" />
              <input required type="number" min={0} placeholder="Years Experience *" value={mentorForm.yearsExperience} onChange={(e) => setMentorForm({ ...mentorForm, yearsExperience: Number(e.target.value) })} className="p-2.5 rounded-xl border border-[#DDD5D7]" />
            </div>
            <input required placeholder="Skills * (comma separated)" value={mentorForm.skills} onChange={(e) => setMentorForm({ ...mentorForm, skills: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />
            <input required placeholder="Mentorship Areas *" value={mentorForm.mentorshipAreas} onChange={(e) => setMentorForm({ ...mentorForm, mentorshipAreas: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input placeholder="Languages (e.g. English, Hindi)" value={mentorForm.languages} onChange={(e) => setMentorForm({ ...mentorForm, languages: e.target.value })} className="p-2.5 rounded-xl border border-[#DDD5D7]" />
              <select value={mentorForm.availabilityStatus} onChange={(e) => setMentorForm({ ...mentorForm, availabilityStatus: e.target.value as any })} className="p-2.5 rounded-xl border border-[#DDD5D7] bg-white font-bold">
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="BUSY">BUSY</option>
                <option value="UNAVAILABLE">UNAVAILABLE</option>
              </select>
            </div>
            <textarea required rows={3} placeholder="Mentor Bio & Guidance Focus *" value={mentorForm.bio} onChange={(e) => setMentorForm({ ...mentorForm, bio: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />
            <input placeholder="LinkedIn URL (Optional)" value={mentorForm.linkedinUrl} onChange={(e) => setMentorForm({ ...mentorForm, linkedinUrl: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7]" />

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsMentorModalOpen(false)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#A84F70] text-white text-xs font-bold">
                {editingMentorId ? 'Save Mentor Changes' : 'Add & Activate Verified Mentor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Mentor Application Modal */}
      {mentorRejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <h4 className="font-bold text-sm text-rose-900">Reject Mentor Application: {mentorRejectTarget.fullName}</h4>
            <textarea
              required
              rows={3}
              placeholder="Provide reason for rejection..."
              value={mentorDecisionReason}
              onChange={(e) => setMentorDecisionReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMentorRejectTarget(null)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button
                type="button"
                disabled={!mentorDecisionReason.trim()}
                onClick={() => handleMentorDecision(mentorRejectTarget.id, 'REJECT', mentorDecisionReason.trim())}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold disabled:opacity-50"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
