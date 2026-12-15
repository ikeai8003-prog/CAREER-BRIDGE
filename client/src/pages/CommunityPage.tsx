import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { CommunityPost } from '../types';
import {
  Users,
  Heart,
  MessageSquare,
  Flag,
  Plus,
  X,
  Search,
  Sparkles,
  Compass,
  Award,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { CommunityWorkspaceView } from '../components/community/CommunityWorkspaceView';
import { MentorshipHubSection } from '../components/mentorship/MentorshipHubSection';
import { normalizeNeedCode } from '../config/supportMapping';

type CommunityHubTab = 'directory' | 'workspace' | 'mentorship' | 'highlights';

export const CommunityPage: React.FC = () => {
  const { user, dashboardConfig, refreshDashboard, refreshUser } = useAuth();
  const [hubTab, setHubTab] = useState<CommunityHubTab>('directory');

  // Community directory state
  const [communities, setCommunities] = useState<any[]>([]);
  const [dirSearch, setDirSearch] = useState('');
  const [dirCategory, setDirCategory] = useState('ALL');
  const [dirLoading, setDirLoading] = useState(true);
  const [activeCommunity, setActiveCommunity] = useState<any | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [enablingModule, setEnablingModule] = useState(false);

  // Global highlights / legacy feed state
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState('COMEBACK_STORY');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [isVerifiedMentor, setIsVerifiedMentor] = useState<boolean>(
    Boolean((user?.profile as any)?.isVerifiedMentor)
  );

  const selectedNeeds: string[] = dashboardConfig?.selectedNeeds || [];
  const hasModuleAccess =
    user?.role === 'ADMIN' ||
    !dashboardConfig ||
    selectedNeeds.some((n) => normalizeNeedCode(n) === 'MENTORSHIP_COMMUNITY');

  const fetchCommunities = async () => {
    if (!hasModuleAccess) {
      setDirLoading(false);
      return;
    }
    try {
      setDirLoading(true);
      const res = await api.getCommunities({
        search: dirSearch || undefined,
        category: dirCategory !== 'ALL' ? dirCategory : undefined,
      });
      const list = res.communities || [];
      setCommunities(list);
      if (activeCommunity) {
        const refreshed = list.find((c: any) => c.id === activeCommunity.id);
        if (refreshed) setActiveCommunity(refreshed);
      }
    } catch (err) {
      console.error('Failed to load communities:', err);
    } finally {
      setDirLoading(false);
    }
  };

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const res = await api.getCommunityPosts(selectedCategory);
      setPosts(res.posts || []);
    } catch (err) {
      console.error('Failed to load community posts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommunities();
  }, [dirCategory, hasModuleAccess]);

  useEffect(() => {
    if (!hasModuleAccess) {
      setIsVerifiedMentor(false);
      return;
    }
    if (user?.role === 'ADMIN') {
      setIsVerifiedMentor(true);
      return;
    }
    api.getMyMentorStatus?.()
      .then((res) => {
        const assignedCount = Array.isArray(res?.assignedCommunityIds) ? res.assignedCommunityIds.length : 0;
        if (typeof res?.isVerified === 'boolean') {
          setIsVerifiedMentor(Boolean(res.isVerified && (assignedCount > 0 || communities.some((c) => c.isCurrentUserAssignedMentor))));
        }
      })
      .catch(() => {
        setIsVerifiedMentor(Boolean((user?.profile as any)?.isVerifiedMentor && communities.some((c) => c.isCurrentUserAssignedMentor)));
      });
  }, [hasModuleAccess, user?.id, user?.role, (user?.profile as any)?.isVerifiedMentor, communities]);

  useEffect(() => {
    if (hubTab === 'highlights') {
      fetchPosts();
    }
  }, [selectedCategory, hubTab]);

  const handleEnableModule = async () => {
    setEnablingModule(true);
    try {
      const nextNeeds = Array.from(new Set([...selectedNeeds, 'MENTORSHIP_COMMUNITY']));
      await api.updateDashboardPreferences({ selectedNeeds: nextNeeds });
      await refreshUser();
      await refreshDashboard();
    } catch (err: any) {
      alert(err.message || 'Unable to enable Mentorship & Community Support.');
    } finally {
      setEnablingModule(false);
    }
  };

  const handleJoinOrLeaveFromCard = async (c: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setJoiningId(c.id);
    try {
      if (c.isMember) {
        await api.leaveCommunity(c.id);
      } else {
        await api.joinCommunity(c.id);
      }
      await fetchCommunities();
    } catch (err: any) {
      alert(err.message || 'Unable to update community membership.');
    } finally {
      setJoiningId(null);
    }
  };

  const openCommunityWorkspace = (c: any) => {
    setActiveCommunity(c);
    setHubTab('workspace');
  };

  const handleLike = async (postId: string) => {
    try {
      const res = await api.likePost(postId);
      setPosts(posts.map((p) => (p.id === postId ? { ...p, likesCount: res.likesCount } : p)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createPost(postTitle, postContent, postCategory);
      setIsPostModalOpen(false);
      setPostTitle('');
      setPostContent('');
      fetchPosts();
    } catch (err: any) {
      alert(err.message || 'Failed to publish post');
    }
  };

  const handleAddComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const content = commentInputs[postId];
    if (!content || !content.trim()) return;
    try {
      const res = await api.addComment(postId, content.trim());
      setPosts(
        posts.map((p) => (p.id === postId ? { ...p, comments: [...(p.comments || []), res.comment] } : p))
      );
      setCommentInputs({ ...commentInputs, [postId]: '' });
    } catch (err: any) {
      alert(err.message || 'Failed to add comment');
    }
  };

  const handleReportPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPostId) return;
    try {
      await api.reportPost(reportingPostId, reportReason);
      alert('Report submitted for admin review.');
      setReportingPostId(null);
      setReportReason('');
      fetchPosts();
    } catch (err: any) {
      alert(err.message || 'Report failed');
    }
  };

  if (!hasModuleAccess) {
    return (
      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#E9E4E5] shadow-card text-center max-w-2xl mx-auto my-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#243B5A]">
          Mentorship &amp; Community Support is Disabled
        </h2>
        <p className="text-xs text-[#525666] leading-relaxed">
          You opted out of Mentorship &amp; Community Support in your dashboard preferences. Enable it anytime to browse communities, join peer group chats, share pictures, or connect with verified mentors.
        </p>
        <button
          type="button"
          disabled={enablingModule}
          onClick={handleEnableModule}
          className="px-5 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white text-xs font-bold shadow-xs"
        >
          {enablingModule ? 'Enabling...' : 'Enable Mentorship & Community Support'}
        </button>
      </div>
    );
  }

  const directoryCategories = Array.from(
    new Set(communities.map((c) => c.category).filter(Boolean))
  );

  const legacyCategories = [
    { id: 'ALL', label: 'All Discussions' },
    { id: 'COMEBACK_STORY', label: 'Comeback Stories' },
    { id: 'INTERVIEW_TIPS', label: 'Interview Tips' },
    { id: 'PEER_SUPPORT', label: 'Peer Support & Family' },
    { id: 'ADVICE_SEEKING', label: 'Ask a Mentor' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header & Top Navigation Switcher */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-xs font-bold mb-2">
              <Users className="w-3.5 h-3.5 text-[#A84F70]" />
              <span>Mentorship &amp; Community Hub</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
              Communities, Group Chats &amp; Verified Mentors
            </h2>
            <p className="mt-1 text-xs text-[#525666] max-w-2xl">
              Discover peer circles you want to join, share discussions and pictures in community group chats, and connect with verified mentors inside one unified portal.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#F8E8ED]/35 border border-[#E9E4E5] p-1.5 rounded-2xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setHubTab('directory')}
            className={`px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 ${
              hubTab === 'directory' ? 'bg-[#243B5A] text-white shadow-xs' : 'text-[#243B5A] hover:bg-white/70'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Community Directory ({communities.length})</span>
          </button>

          {activeCommunity && (
            <button
              type="button"
              onClick={() => setHubTab('workspace')}
              className={`px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 ${
                hubTab === 'workspace' ? 'bg-[#243B5A] text-white shadow-xs' : 'text-[#243B5A] hover:bg-white/70'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{activeCommunity.name}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setHubTab('mentorship')}
            className={`px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 ${
              hubTab === 'mentorship' ? 'bg-[#243B5A] text-white shadow-xs' : 'text-[#243B5A] hover:bg-white/70'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Mentorship</span>
          </button>

          <button
            type="button"
            onClick={() => setHubTab('highlights')}
            className={`px-3.5 py-2 rounded-xl transition-all inline-flex items-center gap-1.5 ${
              hubTab === 'highlights' ? 'bg-[#243B5A] text-white shadow-xs' : 'text-[#243B5A] hover:bg-white/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Comeback Stories Feed</span>
          </button>
        </div>
      </div>

      {/* 1. COMMUNITY DIRECTORY */}
      {hubTab === 'directory' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#525666] absolute left-3.5 top-2.5" />
              <input
                type="text"
                aria-label="Search communities"
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchCommunities()}
                placeholder="Search communities by topic, industry, or keyword..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA] text-[#243B5A]"
              />
            </div>
            <select
              aria-label="Filter communities by category"
              value={dirCategory}
              onChange={(e) => setDirCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] bg-[#FFFCFA]"
            >
              <option value="ALL">All Categories</option>
              {directoryCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={fetchCommunities}
              className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
            >
              Search
            </button>
          </div>

          {dirLoading ? (
            <div className="p-12 text-center text-xs text-[#525666]">Loading CareerBridge communities...</div>
          ) : communities.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
              No active communities match your search right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {communities.map((c) => (
                <div
                  key={c.id}
                  onClick={() => openCommunityWorkspace(c)}
                  className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs hover:shadow-card hover:border-[#D58AA0]/60 transition-all cursor-pointer flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold mb-1.5">
                          {c.category}
                        </span>
                        <h3 className="font-serif text-lg font-bold text-[#243B5A]">{c.name}</h3>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="px-2.5 py-1 rounded-xl bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold">
                          {c.memberCount ?? 0} Members
                        </span>
                        {c.isCurrentUserAssignedMentor && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                            Assigned Mentor
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#525666] leading-relaxed">{c.description}</p>
                    {c.guidelines && (
                      <p className="text-[11px] text-[#525666] bg-[#FFFCFA] p-2.5 rounded-xl border border-[#E9E4E5]">
                        <strong>Guidelines:</strong> {c.guidelines}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between gap-2 text-xs">
                    <div className="text-[11px] text-[#525666]">
                      {c.postCount ?? 0} Discussions • {c.messageCount ?? 0} Chat Msgs
                      {c.unreadCount > 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded-full bg-[#A84F70] text-white text-[10px] font-bold">
                          {c.unreadCount} unread
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCommunityWorkspace(c);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] font-bold hover:bg-[#FFFCFA]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        disabled={joiningId === c.id}
                        onClick={(e) => handleJoinOrLeaveFromCard(c, e)}
                        className={`px-3.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 transition-all ${
                          c.isMember
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-rose-50 hover:text-rose-800 hover:border-rose-200'
                            : 'bg-[#243B5A] text-white hover:bg-[#1B2E46]'
                        }`}
                      >
                        {c.isMember && <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{joiningId === c.id ? '...' : c.isMember ? 'Joined' : 'Join'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. INDEPENDENT COMMUNITY WORKSPACE */}
      {hubTab === 'workspace' && activeCommunity && (
        <CommunityWorkspaceView
          community={activeCommunity}
          onBack={() => setHubTab('directory')}
          onMembershipChanged={fetchCommunities}
        />
      )}

      {/* 3. MENTORSHIP SECTION (SAME PROFESSIONAL PORTAL) */}
      {hubTab === 'mentorship' && <MentorshipHubSection />}

      {/* 4. LEGACY COMEBACK STORIES / GLOBAL HIGHLIGHTS */}
      {hubTab === 'highlights' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold">
              {legacyCategories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3.5 py-2 rounded-xl whitespace-nowrap transition-all ${
                    selectedCategory === c.id
                      ? 'bg-[#243B5A] text-white shadow-sm'
                      : 'bg-white text-[#243B5A] hover:bg-[#F8E8ED]/50 border border-[#E9E4E5]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {isVerifiedMentor && (
              <button
                onClick={() => setIsPostModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Share Story or Question</span>
              </button>
            )}
          </div>

          {!isVerifiedMentor && (
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center gap-2.5 text-xs text-[#243B5A]">
              <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0" />
              <span>
                Only verified mentors can create posts or publish replies in community highlights. You can browse all mentor stories and advice below.
              </span>
            </div>
          )}

          <div className="space-y-4">
            {loading ? (
              <div className="p-8 text-center text-xs text-[#525666]">Loading comeback stories...</div>
            ) : posts.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] shadow-xs">
                No community conversations yet in this channel. Share your return journey experience or ask a question!
              </div>
            ) : (
              posts.map((post) => (
                <div
                  key={post.id}
                  className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#243B5A] to-[#A84F70] text-white flex items-center justify-center font-bold text-sm">
                        {post.user.profile?.fullName ? post.user.profile.fullName.charAt(0) : 'U'}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-[#243B5A]">
                          {post.user.profile?.fullName || 'Community Member'}
                        </h4>
                        <p className="text-[11px] text-[#525666]">
                          {post.user.profile?.headline || 'Career Returner'} • {new Date(post.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
                        {post.category.replace('_', ' ')}
                      </span>
                      <button
                        onClick={() => setReportingPostId(post.id)}
                        className="p-1.5 text-[#525666] hover:text-rose-600 rounded-lg"
                        title="Report inappropriate content"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#243B5A]">{post.title}</h3>
                    <p className="text-xs text-[#525666] leading-relaxed mt-2 whitespace-pre-line">{post.content}</p>
                  </div>

                  <div className="pt-3 border-t border-[#E9E4E5] flex items-center justify-between text-xs">
                    {isVerifiedMentor ? (
                      <button
                        onClick={() => handleLike(post.id)}
                        className="flex items-center gap-1.5 font-bold text-rose-800 hover:text-rose-700 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-100"
                      >
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                        <span>{post.likesCount} Helpful</span>
                      </button>
                    ) : (
                      <span className="flex items-center gap-1.5 font-bold text-rose-800 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-100">
                        <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                        <span>{post.likesCount} Helpful</span>
                      </span>
                    )}
                    <span className="text-[#525666] font-medium">{post.comments?.length || 0} Comments</span>
                  </div>

                  {post.comments && post.comments.length > 0 && (
                    <div className="pt-3 border-t border-[#E9E4E5] space-y-2 bg-[#FFFCFA] p-4 rounded-2xl">
                      {post.comments.map((comment) => (
                        <div key={comment.id} className="text-xs">
                          <span className="font-bold text-[#243B5A]">{comment.user?.profile?.fullName || 'Member'}: </span>
                          <span className="text-[#525666]">{comment.content}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {isVerifiedMentor && (
                    <form onSubmit={(e) => handleAddComment(post.id, e)} className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) => setCommentInputs({ ...commentInputs, [post.id]: e.target.value })}
                        placeholder="Write mentor guidance or reply..."
                        className="flex-1 px-3.5 py-2 rounded-xl border border-[#DDD5D7] text-xs"
                      />
                      <button type="submit" className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">
                        Reply
                      </button>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Create Post Modal (Highlights - Strictly Active Verified Mentors Only) */}
      {isPostModalOpen && isVerifiedMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-[#243B5A]">Share with the Returner Circle</h3>
              <button onClick={() => setIsPostModalOpen(false)} className="p-1 rounded-full text-[#525666] hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePost} className="space-y-4">
              <select value={postCategory} onChange={(e) => setPostCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#DDD5D7] text-xs bg-white">
                <option value="COMEBACK_STORY">Comeback Story (Inspiration &amp; Milestones)</option>
                <option value="INTERVIEW_TIPS">Interview Tips (Gap Framing)</option>
                <option value="PEER_SUPPORT">Peer Support (Routine &amp; Family Balance)</option>
                <option value="ADVICE_SEEKING">Ask a Mentor (Industry Questions)</option>
              </select>
              <input type="text" required value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="Title" className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
              <textarea required rows={5} value={postContent} onChange={(e) => setPostContent(e.target.value)} placeholder="Share details, context, and advice..." className="w-full p-3 rounded-xl border border-[#DDD5D7] text-xs" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsPostModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Publish Story</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportingPostId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-[#243B5A] mb-2">Report Content to Admin</h3>
            <form onSubmit={handleReportPost} className="space-y-4">
              <textarea required rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Describe why this post violates community standards..." className="w-full p-3 rounded-xl border border-[#DDD5D7] text-xs" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReportingPostId(null)} className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-xs font-bold text-[#525666]">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">Submit Report</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
