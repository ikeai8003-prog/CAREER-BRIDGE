import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCheck,
  Download,
  Edit2,
  ExternalLink,
  FileText,
  Flag,
  Heart,
  Image as ImageIcon,
  Info,
  Loader2,
  MessageCircle,
  MessageSquare,
  Plus,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { connectStompTopic } from '../../utils/stompClient';
import { PrivateImagePreview } from './PrivateImagePreview';

export type WorkspaceSection = 'overview' | 'discussions' | 'chat' | 'members' | 'events' | 'resources';

interface CommunityWorkspaceViewProps {
  community: any;
  onBack: () => void;
  onMembershipChanged: () => void;
}

interface PendingImageItem {
  localId: string;
  file: File;
  previewUrl: string;
  status: 'uploading' | 'uploaded' | 'error';
  attachment?: { id: string; originalFilename: string; mimeType: string; fileSize: number };
  errorMessage?: string;
}

export const CommunityWorkspaceView: React.FC<CommunityWorkspaceViewProps> = ({
  community,
  onBack,
  onMembershipChanged,
}) => {
  const { user } = useAuth();
  const [section, setSection] = useState<WorkspaceSection>(community.isMember ? 'chat' : 'overview');
  const [details, setDetails] = useState<any>(community);
  const [busyMembership, setBusyMembership] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Discussions state
  const [posts, setPosts] = useState<any[]>([]);
  const [postSearch, setPostSearch] = useState('');
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostCategory, setNewPostCategory] = useState('DISCUSSION');
  const [newPostImages, setNewPostImages] = useState<PendingImageItem[]>([]);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [replyTargets, setReplyTargets] = useState<Record<string, { commentId: string; authorName: string } | null>>({});

  // Group Chat state
  const [messages, setMessages] = useState<any[]>([]);
  const [chatSearch, setChatSearch] = useState('');
  const [chatPage, setChatPage] = useState(1);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatReplyTo, setChatReplyTo] = useState<any | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState('');
  const [pendingChatImages, setPendingChatImages] = useState<PendingImageItem[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [readReceiptsCount, setReadReceiptsCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Members state
  const [members, setMembers] = useState<any[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [mentorOnlyFilter, setMentorOnlyFilter] = useState(false);

  // Events state
  const [events, setEvents] = useState<any[]>([]);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [eventForm, setEventForm] = useState({ title: '', description: '', eventDate: '', locationOrLink: '' });

  // Resources state
  const [resources, setResources] = useState<any[]>([]);
  const [newResourceOpen, setNewResourceOpen] = useState(false);
  const [resourceForm, setResourceForm] = useState({ title: '', description: '', resourceType: 'LINK', url: '' });
  const [resourceFile, setResourceFile] = useState<File | null>(null);

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{ targetType: 'POST' | 'COMMENT' | 'MESSAGE' | 'ATTACHMENT'; targetId: string } | null>(null);
  const [reportReason, setReportReason] = useState('');

  const isMember = Boolean(details?.isMember);
  const isAdminOrCreator = user?.role === 'ADMIN' || details?.membershipRole === 'ADMIN' || details?.membershipRole === 'MODERATOR';
  const [isVerifiedMentor, setIsVerifiedMentor] = useState<boolean>(
    Boolean((user?.profile as any)?.isVerifiedMentor || community?.isCurrentUserVerifiedMentor)
  );

  useEffect(() => {
    if ((user?.profile as any)?.isVerifiedMentor) {
      setIsVerifiedMentor(true);
    }
    api.getMyMentorStatus?.()
      .then((res) => {
        if (typeof res?.isVerified === 'boolean') {
          setIsVerifiedMentor(res.isVerified);
        }
      })
      .catch(() => {
        // Keep profile fallback in unit test mocks or non-opted users
      });
  }, [user?.id, (user?.profile as any)?.isVerifiedMentor]);

  const refreshCommunityMeta = async () => {
    try {
      const res = await api.getCommunity(community.id);
      if (res?.community) setDetails(res.community);
    } catch {
      // ignore
    }
  };

  const loadPosts = async () => {
    if (!isMember && user?.role !== 'ADMIN') return;
    try {
      const res = await api.getCommunityPostsByCommunity(community.id, { search: postSearch || undefined });
      setPosts(res.posts || []);
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to load discussions.');
    }
  };

  const loadMessages = async (pageToLoad = 1, appendOlder = false) => {
    if (!isMember && user?.role !== 'ADMIN') return;
    try {
      const res = await api.getCommunityMessages(community.id, {
        search: chatSearch || undefined,
        page: pageToLoad,
        limit: 40,
      });
      const fetched = res.messages || [];
      setMessages((prev) => (appendOlder ? [...fetched, ...prev] : fetched));
      setChatPage(pageToLoad);
      setHasMoreHistory(Boolean(res.pagination?.hasMore));
      setReadReceiptsCount(res.readReceiptUsersCount || 0);
      if (!appendOlder && fetched.length > 0 && isMember) {
        api.markCommunityMessagesRead(community.id, fetched[fetched.length - 1].id).catch(() => {});
      }
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to load group chat messages.');
    }
  };

  const loadMembers = async () => {
    if (!isMember && user?.role !== 'ADMIN') return;
    try {
      const res = await api.getCommunityMembers(community.id, {
        search: memberSearch || undefined,
        mentorOnly: mentorOnlyFilter,
      });
      setMembers(res.members || []);
    } catch {
      // ignore
    }
  };

  const loadEvents = async () => {
    if (!isMember && user?.role !== 'ADMIN') return;
    try {
      const res = await api.getCommunityEvents(community.id);
      setEvents(res.events || []);
    } catch {
      // ignore
    }
  };

  const loadResources = async () => {
    if (!isMember && user?.role !== 'ADMIN') return;
    try {
      const res = await api.getCommunityResources(community.id);
      setResources(res.resources || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setDetails(community);
  }, [community]);

  useEffect(() => {
    if (!isMember && user?.role !== 'ADMIN') return;
    if (section === 'discussions') loadPosts();
    if (section === 'chat') loadMessages(1, false);
    if (section === 'members') loadMembers();
    if (section === 'events') loadEvents();
    if (section === 'resources') loadResources();
  }, [section, community.id, isMember]);

  // Live WebSocket/STOMP subscription for community group chat
  useEffect(() => {
    if (!isMember && user?.role !== 'ADMIN') return;
    const token = localStorage.getItem('careerbridge_token') || '';
    if (!token) return;

    const disconnect = connectStompTopic(
      `/topic/communities.${community.id}`,
      token,
      (evt) => {
        if (evt.type === 'MESSAGE_CREATED' && evt.payload) {
          setMessages((prev) => (prev.some((m) => m.id === evt.payload.id) ? prev : [...prev, evt.payload]));
          if (section === 'chat' && isMember) {
            api.markCommunityMessagesRead(community.id, evt.payload.id).catch(() => {});
          }
        } else if ((evt.type === 'MESSAGE_UPDATED' || evt.type === 'MESSAGE_DELETED' || evt.type === 'REACTION_UPDATED') && evt.payload) {
          setMessages((prev) => prev.map((m) => (m.id === evt.payload.id ? evt.payload : m)));
        } else if (evt.type === 'READ_RECEIPT') {
          setReadReceiptsCount((c) => Math.max(c, 1));
        }
      },
      (connected) => setWsConnected(connected)
    );
    return disconnect;
  }, [community.id, isMember, section]);

  const handleJoinOrLeave = async () => {
    setBusyMembership(true);
    setErrorBanner(null);
    try {
      if (isMember) {
        const res = await api.leaveCommunity(community.id);
        setDetails(res.community);
        setSection('overview');
        setMessages([]);
        setPosts([]);
      } else {
        const res = await api.joinCommunity(community.id);
        setDetails(res.community);
      }
      onMembershipChanged();
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to update community membership.');
    } finally {
      setBusyMembership(false);
    }
  };

  const uploadImagesIntoList = async (
    files: File[],
    setter: React.Dispatch<React.SetStateAction<PendingImageItem[]>>,
    trackGlobalProgress = false,
    target: 'CHAT' | 'POST' = 'CHAT'
  ) => {
    const newEntries: PendingImageItem[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'uploading',
    }));
    setter((prev) => [...prev, ...newEntries]);

    try {
      const res = await api.uploadCommunityImages(
        community.id,
        files,
        trackGlobalProgress ? (pct) => setUploadProgress(pct) : undefined,
        target
      );
      const uploaded = res.attachments || [];
      setter((prev) =>
        prev.map((item) => {
          const idx = newEntries.findIndex((e) => e.localId === item.localId);
          if (idx >= 0 && uploaded[idx]) {
            return { ...item, status: 'uploaded', attachment: uploaded[idx] };
          }
          return item;
        })
      );
    } catch (err: any) {
      setter((prev) =>
        prev.map((item) =>
          newEntries.some((e) => e.localId === item.localId)
            ? { ...item, status: 'error', errorMessage: err.message || 'Upload failed' }
            : item
        )
      );
    } finally {
      if (trackGlobalProgress) setTimeout(() => setUploadProgress(null), 500);
    }
  };

  const removePendingImage = (
    localId: string,
    setter: React.Dispatch<React.SetStateAction<PendingImageItem[]>>
  ) => {
    setter((prev) => {
      const found = prev.find((p) => p.localId === localId);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((p) => p.localId !== localId);
    });
  };

  const retryPendingImage = async (
    item: PendingImageItem,
    setter: React.Dispatch<React.SetStateAction<PendingImageItem[]>>
  ) => {
    removePendingImage(item.localId, setter);
    await uploadImagesIntoList([item.file], setter, true);
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const attachmentIds = pendingChatImages.filter((i) => i.status === 'uploaded' && i.attachment).map((i) => i.attachment!.id);
    if (!chatInput.trim() && attachmentIds.length === 0) return;
    if (pendingChatImages.some((i) => i.status === 'uploading')) {
      setErrorBanner('Please wait until image upload finishes before sending.');
      return;
    }

    setSendingChat(true);
    setErrorBanner(null);
    try {
      const res = await api.sendCommunityMessage(community.id, {
        content: chatInput.trim(),
        replyToMessageId: chatReplyTo?.id,
        attachmentIds,
      });
      if (res?.message) {
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      }
      pendingChatImages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setPendingChatImages([]);
      setChatInput('');
      setChatReplyTo(null);
    } catch (err: any) {
      setErrorBanner(err.message || 'Message failed to send.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleSaveEditedMessage = async (messageId: string) => {
    if (!editingMsgText.trim()) return;
    try {
      const res = await api.editCommunityMessage(community.id, messageId, editingMsgText.trim());
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
      setEditingMsgId(null);
      setEditingMsgText('');
    } catch (err: any) {
      setErrorBanner(err.message || 'Failed to update message.');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      const res = await api.deleteCommunityMessage(community.id, messageId);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.deletedMessage : m)));
    } catch (err: any) {
      setErrorBanner(err.message || 'Failed to delete message.');
    }
  };

  const handleCreateDiscussionPost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const attachmentIds = newPostImages.filter((i) => i.attachment).map((i) => i.attachment!.id);
      await api.createCommunityPost(community.id, {
        title: newPostTitle,
        content: newPostContent,
        category: newPostCategory,
        attachmentIds,
      });
      setNewPostOpen(false);
      setNewPostTitle('');
      setNewPostContent('');
      setNewPostImages([]);
      await loadPosts();
      await refreshCommunityMeta();
    } catch (err: any) {
      setErrorBanner(err.message || 'Failed to publish discussion post.');
    }
  };

  const handleSubmitComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const content = commentInputs[postId]?.trim();
    if (!content) return;
    try {
      const replyTarget = replyTargets[postId];
      await api.addCommunityComment(community.id, postId, content, replyTarget?.commentId);
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      setReplyTargets((prev) => ({ ...prev, [postId]: null }));
      await loadPosts();
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to post comment.');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCommunityEvent(community.id, eventForm);
      setNewEventOpen(false);
      setEventForm({ title: '', description: '', eventDate: '', locationOrLink: '' });
      await loadEvents();
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to create event.');
    }
  };

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (resourceFile) {
        await api.uploadCommunityResourceFile(community.id, resourceFile, resourceForm.title, resourceForm.description);
      } else {
        await api.createCommunityLinkResource(community.id, resourceForm);
      }
      setNewResourceOpen(false);
      setResourceForm({ title: '', description: '', resourceType: 'LINK', url: '' });
      setResourceFile(null);
      await loadResources();
    } catch (err: any) {
      setErrorBanner(err.message || 'Unable to share resource.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    try {
      await api.reportCommunityContent(community.id, {
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        reason: reportReason.trim(),
      });
      setReportTarget(null);
      setReportReason('');
      setErrorBanner('Report submitted for administrator moderation review.');
    } catch (err: any) {
      setErrorBanner(err.message || 'Report submission failed.');
    }
  };

  const navItems: Array<{ id: WorkspaceSection; label: string; icon: React.ElementType }> = [
    { id: 'overview', label: 'Overview', icon: Info },
    { id: 'discussions', label: 'Discussions', icon: MessageSquare },
    { id: 'chat', label: 'Group Chat', icon: MessageCircle },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'resources', label: 'Resources', icon: BookOpen },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Community Header */}
      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A84F70] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Community Directory</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl font-bold text-[#243B5A]">{details.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold">
                {details.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">
                {details.memberCount ?? 0} Members
              </span>
            </div>
            <p className="text-xs text-[#525666] max-w-2xl">{details.description}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyMembership}
              onClick={handleJoinOrLeave}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                isMember
                  ? 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                  : 'bg-[#243B5A] text-white hover:bg-[#1B2E46] shadow-xs'
              }`}
            >
              {busyMembership ? 'Updating...' : isMember ? 'Leave Community' : 'Join Community Immediately'}
            </button>
          </div>
        </div>

        {/* 6 Internal Workspace Section Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E9E4E5]">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const locked = !isMember && user?.role !== 'ADMIN' && tab.id !== 'overview';
            return (
              <button
                key={tab.id}
                type="button"
                disabled={locked}
                onClick={() => setSection(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                  section === tab.id
                    ? 'bg-[#243B5A] text-white shadow-xs'
                    : locked
                    ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                    : 'bg-[#FFFCFA] text-[#243B5A] hover:bg-[#F8E8ED]/60 border border-[#E9E4E5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner(null)} className="text-amber-700 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {!isMember && user?.role !== 'ADMIN' && section !== 'overview' && (
        <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center space-y-3">
          <Users className="w-8 h-8 text-[#A84F70] mx-auto" />
          <h4 className="font-bold text-sm text-[#243B5A]">Members-Only Community Space</h4>
          <p className="text-xs text-[#525666] max-w-md mx-auto">
            Join <strong>{details.name}</strong> to unlock Discussions, Real-time Group Chat, Image Sharing, Member Directory, Events, and Private Resources. Joining is instant and requires no approval.
          </p>
          <button
            type="button"
            onClick={handleJoinOrLeave}
            className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
          >
            Join Now
          </button>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {section === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E4E5] space-y-3">
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Community Guidelines</h3>
            <p className="text-xs text-[#525666] leading-relaxed whitespace-pre-line">
              {details.guidelines || 'Maintain respectful, inclusive, and supportive conversations for every CareerBridge member.'}
            </p>
            {!isMember && user?.role !== 'ADMIN' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleJoinOrLeave}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                >
                  Join {details.name}
                </button>
              </div>
            )}
          </div>
          <div className="p-6 rounded-3xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5 text-xs">
            <h4 className="font-bold text-[#243B5A] uppercase tracking-wider text-[11px]">Activity Snapshot</h4>
            <div className="flex justify-between">
              <span className="text-[#525666]">Active Members</span>
              <span className="font-bold text-[#243B5A]">{details.memberCount ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525666]">Discussions</span>
              <span className="font-bold text-[#243B5A]">{details.postCount ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525666]">Chat Messages</span>
              <span className="font-bold text-[#243B5A]">{details.messageCount ?? 0}</span>
            </div>
          </div>
        </div>
      )}

      {/* 2. DISCUSSIONS */}
      {section === 'discussions' && (isMember || user?.role === 'ADMIN') && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#E9E4E5] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
              <input
                type="text"
                value={postSearch}
                onChange={(e) => setPostSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadPosts()}
                placeholder="Search discussions in this community..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadPosts}
                className="px-3.5 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA]"
              >
                Search
              </button>
              {isVerifiedMentor && (
                <button
                  type="button"
                  onClick={() => setNewPostOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Post</span>
                </button>
              )}
            </div>
          </div>

          {!isVerifiedMentor && (
            <div className="p-3.5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center gap-2.5 text-xs text-[#243B5A]">
              <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0" />
              <span>
                Only verified mentors can create posts, comment, reply, or upload attachments. You have read-only access to all mentor discussions and shared guidance.
              </span>
            </div>
          )}

          {posts.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666]">
              {isVerifiedMentor
                ? `No discussions yet in ${details.name}. Publish the first mentor post or announcement!`
                : `No mentor discussions yet in ${details.name}. Posts and guidance published by verified mentors will appear here.`}
            </div>
          ) : (
            posts.map((post) => {
              const topComments = (post.comments || []).filter((c: any) => !c.parentCommentId);
              const repliesByParent: Record<string, any[]> = {};
              for (const c of post.comments || []) {
                if (c.parentCommentId) {
                  repliesByParent[c.parentCommentId] = [...(repliesByParent[c.parentCommentId] || []), c];
                }
              }

              return (
                <div key={post.id} className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#243B5A]">{post.user?.profile?.fullName || 'Member'}</span>
                        {post.user?.profile?.isVerifiedMentor && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                            <Award className="w-3 h-3" />
                            Verified Mentor
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] text-[10px] font-bold">
                          {post.category}
                        </span>
                      </div>
                      <h4 className="font-serif text-base font-bold text-[#243B5A] mt-1">{post.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReportTarget({ targetType: 'POST', targetId: post.id })}
                      className="text-xs text-[#525666] hover:text-rose-700 inline-flex items-center gap-1"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#243B5A] whitespace-pre-line leading-relaxed">{post.content}</p>

                  {post.attachments?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {post.attachments.map((att: any) => (
                        <PrivateImagePreview
                          key={att.id}
                          communityId={community.id}
                          attachmentId={att.id}
                          filename={att.originalFilename}
                          compact
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-2 border-t border-[#E9E4E5]">
                    {isVerifiedMentor
                      ? ['HEART', 'CELEBRATE', 'SUPPORT'].map((emoji) => {
                          const info = (post.reactions || []).find((r: any) => r.emoji === emoji);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={async () => {
                                await api.toggleCommunityPostReaction(community.id, post.id, emoji);
                                loadPosts();
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                                info?.reactedByMe
                                  ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                                  : 'bg-[#FFFCFA] border-[#E9E4E5] text-[#525666] hover:bg-slate-50'
                              }`}
                            >
                              {emoji === 'HEART' ? '♥' : emoji === 'CELEBRATE' ? '🎉' : '🤝'} {info?.count || 0}
                            </button>
                          );
                        })
                      : ['HEART', 'CELEBRATE', 'SUPPORT'].map((emoji) => {
                          const info = (post.reactions || []).find((r: any) => r.emoji === emoji);
                          if (!info || !info.count) return null;
                          return (
                            <span
                              key={emoji}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-[#FFFCFA] border-[#E9E4E5] text-[#525666]"
                            >
                              {emoji === 'HEART' ? '♥' : emoji === 'CELEBRATE' ? '🎉' : '🤝'} {info.count}
                            </span>
                          );
                        })}
                  </div>

                  {/* Comments & Replies */}
                  <div className="space-y-2.5 pt-2">
                    {topComments.map((c: any) => (
                      <div key={c.id} className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#243B5A]">{c.user?.profile?.fullName || 'Member'}</span>
                            {c.user?.profile?.isVerifiedMentor && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold">
                                Verified Mentor
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {isVerifiedMentor && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReplyTargets((prev) => ({
                                    ...prev,
                                    [post.id]: { commentId: c.id, authorName: c.user?.profile?.fullName || 'Member' },
                                  }))
                                }
                                className="text-[#A84F70] font-bold hover:underline"
                              >
                                Reply
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setReportTarget({ targetType: 'COMMENT', targetId: c.id })}
                              className="text-[#525666] hover:text-rose-700"
                            >
                              Report
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-[#243B5A]">{c.content}</p>
                        {(repliesByParent[c.id] || []).map((rep: any) => (
                          <div key={rep.id} className="ml-4 pl-3 border-l-2 border-[#D58AA0]/50 text-xs space-y-0.5">
                            <span className="font-bold text-[#243B5A]">{rep.user?.profile?.fullName || 'Member'}: </span>
                            <span className="text-[#525666]">{rep.content}</span>
                          </div>
                        ))}
                      </div>
                    ))}

                    {isVerifiedMentor && (
                      <form onSubmit={(e) => handleSubmitComment(post.id, e)} className="space-y-1.5">
                        {replyTargets[post.id] && (
                          <div className="flex items-center justify-between text-[11px] bg-[#F8E8ED] px-2.5 py-1 rounded-lg text-[#243B5A]">
                            <span>Replying to {replyTargets[post.id]!.authorName}</span>
                            <button
                              type="button"
                              onClick={() => setReplyTargets((prev) => ({ ...prev, [post.id]: null }))}
                              className="font-bold text-[#A84F70]"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={commentInputs[post.id] || ''}
                            onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                            placeholder="Write mentor guidance or reply..."
                            className="flex-1 px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                          >
                            Send
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3. GROUP CHAT (REAL-TIME + MULTI-IMAGE SHARING) */}
      {section === 'chat' && (isMember || user?.role === 'ADMIN') && (
        <div className="rounded-3xl bg-white border border-[#E9E4E5] shadow-card overflow-hidden flex flex-col">
          {/* Chat Toolbar */}
          <div className="p-4 border-b border-[#E9E4E5] bg-[#FFFCFA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold ${
                  wsConnected ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                <span>{wsConnected ? 'Live Connected' : 'Synced Mode'}</span>
              </span>
              {readReceiptsCount > 0 && (
                <span className="text-[11px] text-[#525666] inline-flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{readReceiptsCount} active readers</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#525666] absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadMessages(1, false)}
                  placeholder="Search chat history..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => loadMessages(1, false)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED]/40"
              >
                Find
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="p-4 sm:p-5 space-y-3 max-h-[460px] overflow-y-auto bg-[#FFFCFA]/60">
            {hasMoreHistory && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => loadMessages(chatPage + 1, true)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8E8ED]/50"
                >
                  Load Older Messages
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#525666]">
                {isVerifiedMentor
                  ? `Welcome to the ${details.name} live group chat. Share updates or guidance with community members!`
                  : `No mentor updates yet in ${details.name}. Mentor messages and shared guidance will appear here.`}
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.isOwn ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-3.5 space-y-2 border ${
                      m.isOwn
                        ? 'bg-[#E8F0F8]/80 border-[#7696B8]/40 text-[#243B5A]'
                        : 'bg-white border-[#E9E4E5] text-[#243B5A]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#243B5A]">{m.senderName}</span>
                        {m.isVerifiedMentor && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold">
                            Mentor
                          </span>
                        )}
                        <span className="text-[10px] text-[#525666]">
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {m.status === 'EDITED' && <span className="text-[10px] italic text-[#525666]">(edited)</span>}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isVerifiedMentor && (
                          <button
                            type="button"
                            onClick={() => setChatReplyTo(m)}
                            title="Reply"
                            className="text-[#525666] hover:text-[#243B5A]"
                          >
                            <Reply className="w-3 h-3" />
                          </button>
                        )}
                        {isVerifiedMentor && m.isOwn && m.status !== 'DELETED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(m.id);
                                setEditingMsgText(m.content);
                              }}
                              title="Edit"
                              className="text-[#525666] hover:text-[#243B5A]"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(m.id)}
                              title="Delete"
                              className="text-[#525666] hover:text-rose-700"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        {!isVerifiedMentor && user?.role === 'ADMIN' && m.status !== 'DELETED' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(m.id)}
                            title="Moderate delete"
                            className="text-[#525666] hover:text-rose-700"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        {!m.isOwn && (
                          <button
                            type="button"
                            onClick={() => setReportTarget({ targetType: 'MESSAGE', targetId: m.id })}
                            title="Report message"
                            className="text-[#525666] hover:text-rose-700"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {m.replyTo && (
                      <div className="p-2 rounded-xl bg-white/80 border-l-2 border-[#A84F70] text-[11px] text-[#525666]">
                        <span className="font-bold text-[#243B5A]">{m.replyTo.senderName}: </span>
                        {m.replyTo.content}
                      </div>
                    )}

                    {editingMsgId === m.id ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editingMsgText}
                          onChange={(e) => setEditingMsgText(e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg border border-[#DDD5D7] text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditedMessage(m.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#243B5A] text-white text-[11px] font-bold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-2 py-1 rounded-lg border border-[#DDD5D7] text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      m.content && <p className={`text-xs whitespace-pre-wrap ${m.status === 'DELETED' ? 'italic text-[#525666]' : ''}`}>{m.content}</p>
                    )}

                    {m.attachments?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {m.attachments.map((att: any) => (
                          <PrivateImagePreview
                            key={att.id}
                            communityId={community.id}
                            attachmentId={att.id}
                            filename={att.originalFilename}
                          />
                        ))}
                      </div>
                    )}

                    {m.status !== 'DELETED' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {isVerifiedMentor
                          ? ['HEART', 'THUMBS_UP', 'CLAP'].map((emoji) => {
                              const reactInfo = (m.reactions || []).find((r: any) => r.emoji === emoji);
                              return (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={async () => {
                                    const res = await api.toggleCommunityMessageReaction(community.id, m.id, emoji);
                                    setMessages((prev) => prev.map((x) => (x.id === m.id ? res.message : x)));
                                  }}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    reactInfo?.reactedByMe
                                      ? 'bg-[#F8E8ED] border-[#D58AA0] text-[#A84F70]'
                                      : 'bg-[#FFFCFA] border-[#E9E4E5] text-[#525666]'
                                  }`}
                                >
                                  {emoji === 'HEART' ? '❤️' : emoji === 'THUMBS_UP' ? '👍' : '👏'} {reactInfo?.count || 0}
                                </button>
                              );
                            })
                          : ['HEART', 'THUMBS_UP', 'CLAP'].map((emoji) => {
                              const reactInfo = (m.reactions || []).find((r: any) => r.emoji === emoji);
                              if (!reactInfo || !reactInfo.count) return null;
                              return (
                                <span
                                  key={emoji}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#FFFCFA] border-[#E9E4E5] text-[#525666]"
                                >
                                  {emoji === 'HEART' ? '❤️' : emoji === 'THUMBS_UP' ? '👍' : '👏'} {reactInfo.count}
                                </span>
                              );
                            })}
                        {m.isOwn && (
                          <span className="ml-auto text-[10px] text-[#525666] inline-flex items-center gap-0.5">
                            <Check className="w-3 h-3 text-emerald-700" />
                            <span>Sent</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pending Previews & Composer (Strictly Active Verified Mentors Only) */}
          {isVerifiedMentor ? (
            <form onSubmit={handleSendChatMessage} className="p-4 border-t border-[#E9E4E5] bg-white space-y-2.5">
              {chatReplyTo && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#F8E8ED]/60 text-xs text-[#243B5A]">
                  <span>
                    Replying to <strong>{chatReplyTo.senderName}</strong>: {chatReplyTo.content?.slice(0, 60)}
                  </span>
                  <button type="button" onClick={() => setChatReplyTo(null)} className="text-[#A84F70] font-bold">
                    Cancel
                  </button>
                </div>
              )}

              {uploadProgress !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#243B5A]">
                    <span>Uploading images securely...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-[#A84F70] transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              {pendingChatImages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {pendingChatImages.map((item) => (
                    <div key={item.localId} className="relative p-1.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center gap-2">
                      <img src={item.previewUrl} alt={item.file.name} className="w-12 h-12 object-cover rounded-lg" />
                      <div className="text-[11px] max-w-[120px]">
                        <div className="truncate font-semibold text-[#243B5A]">{item.file.name}</div>
                        {item.status === 'uploading' && <span className="text-[#A84F70]">Uploading...</span>}
                        {item.status === 'uploaded' && <span className="text-emerald-700 font-bold">Ready</span>}
                        {item.status === 'error' && (
                          <button
                            type="button"
                            onClick={() => retryPendingImage(item, setPendingChatImages)}
                            className="text-rose-700 font-bold underline"
                          >
                            Retry ({item.errorMessage})
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removePendingImage(item.localId, setPendingChatImages)}
                        aria-label="Cancel attached image"
                        className="p-1 rounded-full hover:bg-slate-200 text-[#525666]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  aria-label="Attach community chat pictures"
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files || []);
                    if (list.length > 0) uploadImagesIntoList(list, setPendingChatImages, true, 'CHAT');
                    e.target.value = '';
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files || []);
                    if (list.length > 0) uploadImagesIntoList(list, setPendingChatImages, true, 'CHAT');
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Share pictures"
                  aria-label="Share pictures"
                  className="p-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] hover:bg-[#F8E8ED] text-[#243B5A]"
                >
                  <ImageIcon className="w-4 h-4 text-[#A84F70]" />
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  title="Capture camera photo"
                  className="p-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] hover:bg-[#F8E8ED] text-[#243B5A] sm:hidden"
                >
                  <Camera className="w-4 h-4 text-[#243B5A]" />
                </button>

                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Message ${details.name} as Verified Mentor...`}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] text-xs text-[#243B5A]"
                />
                <button
                  type="submit"
                  disabled={sendingChat}
                  className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingChat ? 'Sending...' : 'Send'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="p-4 border-t border-[#E9E4E5] bg-[#FFFCFA] flex items-center gap-2.5 text-xs text-[#243B5A]">
              <ShieldCheck className="w-4 h-4 text-[#A84F70] shrink-0" />
              <span className="font-medium">
                Only verified mentors can send messages in this community. You can read all updates and guidance shared by mentors.
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4. MEMBERS */}
      {section === 'members' && (isMember || user?.role === 'ADMIN') && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#525666] absolute left-3 top-2.5" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadMembers()}
                placeholder="Search members by name or headline..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs bg-[#FFFCFA]"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#243B5A]">
                <input
                  type="checkbox"
                  checked={mentorOnlyFilter}
                  onChange={(e) => setMentorOnlyFilter(e.target.checked)}
                />
                <span>Verified Mentors Only</span>
              </label>
              <button
                type="button"
                onClick={loadMembers}
                className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
              >
                Filter
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {members.map((m) => (
              <div key={m.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs text-[#243B5A]">{m.fullName}</span>
                    {m.isVerifiedMentor && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        Verified Mentor
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#525666] truncate mt-0.5">{m.headline || 'CareerBridge Community Member'}</p>
                  <p className="text-[10px] text-[#525666] mt-0.5">
                    Joined {new Date(m.joinedAt).toLocaleDateString()} • Status: {m.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. EVENTS */}
      {section === 'events' && (isMember || user?.role === 'ADMIN') && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#243B5A]">Community Events &amp; Sessions</h3>
            {isAdminOrCreator && (
              <button
                type="button"
                onClick={() => setNewEventOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Event</span>
              </button>
            )}
          </div>

          {events.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525666]">No upcoming community events scheduled yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {events.map((ev) => (
                <div key={ev.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-sm text-[#243B5A]">{ev.title}</h4>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${ev.status === 'CANCELLED' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}>
                      {ev.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#525666]">{ev.description}</p>
                  <div className="text-[11px] text-[#243B5A] font-medium">
                    📅 {new Date(ev.eventDate).toLocaleString()} {ev.locationOrLink ? `• ${ev.locationOrLink}` : ''}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E9E4E5]">
                    <span className="text-[11px] text-[#525666]">{ev.attendeeCount || 0} Registered</span>
                    <div className="flex items-center gap-2">
                      {ev.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (ev.isRegistered) {
                              await api.cancelCommunityEventRegistration(community.id, ev.id);
                            } else {
                              await api.registerForCommunityEvent(community.id, ev.id);
                            }
                            loadEvents();
                          }}
                          className={`px-3 py-1 rounded-xl text-xs font-bold ${
                            ev.isRegistered
                              ? 'border border-[#DDD5D7] text-[#525666] bg-white'
                              : 'bg-[#243B5A] text-white'
                          }`}
                        >
                          {ev.isRegistered ? 'Registered (Leave)' : 'RSVP / Participate'}
                        </button>
                      )}
                      {isAdminOrCreator && ev.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.cancelCommunityEvent(community.id, ev.id);
                            loadEvents();
                          }}
                          className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold"
                        >
                          Cancel Event
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. RESOURCES */}
      {section === 'resources' && (isMember || user?.role === 'ADMIN') && (
        <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base font-bold text-[#243B5A]">Private Community Resources</h3>
              <p className="text-[11px] text-[#525666]">Curated guides, documents, and articles restricted to active members.</p>
            </div>
            {isVerifiedMentor && (
              <button
                type="button"
                onClick={() => setNewResourceOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Share Resource</span>
              </button>
            )}
          </div>

          {resources.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525666]">No resources shared in this community yet.</div>
          ) : (
            <div className="space-y-2.5">
              {resources.map((r) => (
                <div key={r.id} className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FFFCFA] flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#A84F70]" />
                      <span className="font-bold text-xs text-[#243B5A]">{r.title}</span>
                      <span className="px-2 py-0.5 rounded bg-[#E8F0F8] text-[#243B5A] text-[10px] font-bold">{r.resourceType}</span>
                    </div>
                    {r.description && <p className="text-[11px] text-[#525666] mt-1">{r.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.url && (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs font-bold text-[#243B5A] inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Link</span>
                      </a>
                    )}
                    {r.hasFile && (
                      <button
                        type="button"
                        onClick={async () => {
                          const blob = await api.downloadCommunityResourceBlob(community.id, r.id);
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = r.originalFilename || 'resource.pdf';
                          document.body.appendChild(a);
                          a.click();
                          a.remove();
                          URL.revokeObjectURL(url);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Post Modal (Strictly Active Verified Mentors Only) */}
      {newPostOpen && isVerifiedMentor && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateDiscussionPost} className="w-full max-w-lg bg-white rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">New Discussion in {details.name}</h4>
              <button type="button" onClick={() => setNewPostOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input
              required
              type="text"
              placeholder="Discussion title"
              value={newPostTitle}
              onChange={(e) => setNewPostTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <select
              value={newPostCategory}
              onChange={(e) => setNewPostCategory(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs bg-white"
            >
              <option value="DISCUSSION">General Discussion</option>
              <option value="COMEBACK_STORY">Comeback Story</option>
              <option value="ADVICE_SEEKING">Ask for Advice</option>
              <option value="PEER_SUPPORT">Peer Support</option>
            </select>
            <textarea
              required
              rows={4}
              placeholder="Write your thoughts..."
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] cursor-pointer hover:bg-[#F8E8ED]/40">
                <ImageIcon className="w-3.5 h-3.5 text-[#A84F70]" />
                <span>Attach Images</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length > 0) uploadImagesIntoList(files, setNewPostImages, false, 'POST');
                  }}
                />
              </label>
              {newPostImages.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {newPostImages.map((img) => (
                    <span key={img.localId} className="text-[11px] px-2 py-1 rounded bg-[#FFFCFA] border border-[#E9E4E5]">
                      {img.file.name} ({img.status})
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewPostOpen(false)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Publish Post</button>
            </div>
          </form>
        </div>
      )}

      {/* New Event Modal */}
      {newEventOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateEvent} className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">Create Community Event</h4>
              <button type="button" onClick={() => setNewEventOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Event Title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input required type="datetime-local" value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input placeholder="Meeting Link or Location" value={eventForm.locationOrLink} onChange={(e) => setEventForm({ ...eventForm, locationOrLink: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <textarea rows={3} placeholder="Description" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewEventOpen(false)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Publish Event</button>
            </div>
          </form>
        </div>
      )}

      {/* New Resource Modal */}
      {newResourceOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddResource} className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">Share Community Resource</h4>
              <button type="button" onClick={() => setNewResourceOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Resource Title" value={resourceForm.title} onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <select value={resourceForm.resourceType} onChange={(e) => setResourceForm({ ...resourceForm, resourceType: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs bg-white">
              <option value="LINK">Helpful Link / Article</option>
              <option value="GUIDELINE">Community Guideline</option>
              <option value="DOCUMENT">Uploaded Document</option>
            </select>
            <input placeholder="External URL (if link)" value={resourceForm.url} onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <input type="file" onChange={(e) => setResourceFile(e.target.files?.[0] || null)} className="text-xs" />
            <textarea rows={2} placeholder="Description" value={resourceForm.description} onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })} className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewResourceOpen(false)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold">Share</button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReportSubmit} className="w-full max-w-md bg-white rounded-3xl p-6 space-y-3 shadow-2xl">
            <h4 className="font-bold text-sm text-rose-800">Report Inappropriate Content</h4>
            <textarea
              required
              rows={3}
              placeholder="Explain why this content violates community safety guidelines..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[#DDD5D7] text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} className="px-4 py-2 text-xs font-bold text-[#525666]">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">Submit Report</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
