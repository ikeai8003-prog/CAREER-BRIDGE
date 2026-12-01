import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { CommunityPost } from '../types';
import {
  Users,
  Heart,
  MessageSquare,
  Flag,
  Sparkles,
  Plus,
  Send,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export const CommunityPage: React.FC = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // New post modal
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState('COMEBACK_STORY');

  // Comment input state keyed by postId
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  // Report modal state
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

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
    fetchPosts();
  }, [selectedCategory]);

  const handleLike = async (postId: string) => {
    try {
      const res = await api.likePost(postId);
      setPosts(posts.map(p => p.id === postId ? { ...p, likesCount: res.likesCount } : p));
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
      setPosts(posts.map(p => {
        if (p.id === postId) {
          return {
            ...p,
            comments: [...(p.comments || []), res.comment],
          };
        }
        return p;
      }));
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

  const categories = [
    { id: 'ALL', label: 'All Discussions' },
    { id: 'COMEBACK_STORY', label: 'Comeback Stories' },
    { id: 'INTERVIEW_TIPS', label: 'Interview Tips' },
    { id: 'PEER_SUPPORT', label: 'Peer Support & Family' },
    { id: 'ADVICE_SEEKING', label: 'Ask a Mentor' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] border border-[#D58AA0]/40 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5 text-[#A84F70]" />
            <span>Peer Support & Mentorship Circle</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A] tracking-tight">
            Community & Comeback Stories
          </h2>
          <p className="mt-1 text-xs text-[#525666] max-w-2xl">
            Real stories, interview tactics, and transparent advice from women who successfully returned to their careers.
          </p>
        </div>

        <button
          onClick={() => setIsPostModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs shadow-md shadow-[#243B5A]/20 transition-all flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Share Story or Question</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold">
        {categories.map((c) => (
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

      {/* Posts Feed */}
      <div className="space-y-6">
        {posts.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white border border-[#E9E4E5] text-xs text-[#525666] shadow-xs">
            No community conversations yet in this channel. Share your return journey experience or ask a question to start the dialogue!
          </div>
        ) : (
          posts.map((post) => (
          <div
            key={post.id}
            className="p-6 sm:p-8 rounded-3xl bg-white/95 border border-slate-200/80 shadow-soft hover:shadow-card transition-all space-y-4"
          >
            {/* Author info & metadata */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-brand-500 to-rosebud-400 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                  {post.user.profile?.fullName ? post.user.profile.fullName.charAt(0) : 'U'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {post.user.profile?.fullName || 'Community Member'}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {post.user.profile?.headline || 'Career Returner'} • {new Date(post.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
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

            {/* Post Content */}
            <div>
              <h3 className="text-base font-bold text-slate-900 leading-snug">{post.title}</h3>
              <p className="text-xs text-slate-700 leading-relaxed mt-2 whitespace-pre-line">
                {post.content}
              </p>
            </div>

            {/* Actions: Likes & Comments */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <button
                onClick={() => handleLike(post.id)}
                className="flex items-center gap-1.5 font-bold text-rose-800 hover:text-rose-700 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-100 transition-colors"
              >
                <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
                <span>{post.likesCount} Helpful</span>
              </button>

              <span className="text-[#525666] font-medium">
                {post.comments?.length || 0} Comments
              </span>
            </div>

            {/* Comments thread */}
            {post.comments && post.comments.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100/80 space-y-3 bg-slate-50/70 p-4 rounded-2xl">
                {post.comments.map((comment) => (
                  <div key={comment.id} className="text-xs space-y-1">
                    <span className="font-bold text-slate-800">
                      {comment.user?.profile?.fullName || 'Member'}:
                    </span>{' '}
                    <span className="text-slate-600">{comment.content}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Add Comment Input */}
            <form
              onSubmit={(e) => handleAddComment(post.id, e)}
              className="flex items-center gap-2 pt-2"
            >
              <input
                type="text"
                value={commentInputs[post.id] || ''}
                onChange={(e) =>
                  setCommentInputs({ ...commentInputs, [post.id]: e.target.value })
                }
                placeholder="Write an encouraging reply..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 transition-colors"
              >
                Reply
              </button>
            </form>
          </div>
        )))}
      </div>

      {/* Create Post Modal */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-base font-bold text-slate-900">Share with the Returner Circle</h3>
              <button
                onClick={() => setIsPostModalOpen(false)}
                className="p-1 rounded-full text-[#525666] hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={postCategory}
                  onChange={(e) => setPostCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  <option value="COMEBACK_STORY">Comeback Story (Inspiration & Milestones)</option>
                  <option value="INTERVIEW_TIPS">Interview Tips (Gap Framing)</option>
                  <option value="PEER_SUPPORT">Peer Support (Routine & Family Balance)</option>
                  <option value="ADVICE_SEEKING">Ask a Mentor (Industry Questions)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="e.g. How I passed my first technical screening after 3 years away!"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Content</label>
                <textarea
                  required
                  rows={5}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Share details, context, and advice..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPostModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-700 shadow-sm"
                >
                  Publish Story
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportingPostId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-2">Report Content to Admin</h3>
            <p className="text-xs text-slate-500 mb-4">
              Help maintain a welcoming, respectful, and supportive community space.
            </p>

            <form onSubmit={handleReportPost} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Report</label>
                <textarea
                  required
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe why this post violates community standards..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportingPostId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
