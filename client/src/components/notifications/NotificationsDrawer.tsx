import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import {
  Bell,
  BellRing,
  CheckCircle2,
  AlertCircle,
  Pill,
  Droplets,
  Calendar,
  Clock,
  X,
  Check,
  RefreshCw,
  Heart,
  ChevronRight,
  ShieldCheck,
  Building2,
  Briefcase,
  Trash2,
  CheckSquare,
  Square,
  MoreVertical,
  CheckCheck,
  Loader2,
  Inbox,
  Filter,
} from 'lucide-react';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToResources: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateToResources,
}) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [readFilter, setReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Status feedback
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'SINGLE' | 'SELECTED' | 'CLEAR_ALL';
    targetId?: string;
    targetTitle?: string;
    count?: number;
  }>({ isOpen: false, type: 'SINGLE' });

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(null), 4000);
  };

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await api.getNotifications();
      const list = Array.isArray(res.notifications) ? res.notifications : [];
      setNotifications(list);
      // Clean up selection if items no longer exist
      setSelectedIds((prev) => {
        const next = new Set<string>();
        const validIds = new Set(list.map((n: any) => n.id));
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err: any) {
      console.warn('Failed to fetch unified notifications:', err);
      // Fallback for maternal patients if endpoint differs
      try {
        const fallback = await api.getHealthNotifications();
        setNotifications(fallback.notifications || []);
      } catch (e: any) {
        setErrorMessage(err?.message || 'Failed to load notifications.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
      setSelectedIds(new Set());
      setActiveMenuId(null);
    }
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  // Filtered list
  const filteredNotifications = notifications.filter((n) => {
    // Read / Unread filter
    if (readFilter === 'READ' && !n.isRead) return false;
    if (readFilter === 'UNREAD' && n.isRead) return false;

    // Category filter
    if (categoryFilter !== 'ALL') {
      const type = (n.type || '').toUpperCase();
      if (categoryFilter === 'MEDICATION' && type !== 'MEDICATION') return false;
      if (categoryFilter === 'APPOINTMENT' && type !== 'APPOINTMENT') return false;
      if (categoryFilter === 'DIET' && type !== 'DIET') return false;
      if (categoryFilter === 'SYSTEM' && (type === 'MEDICATION' || type === 'APPOINTMENT' || type === 'DIET')) return false;
    }

    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Checkbox multi-select helpers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredNotifications.length && filteredNotifications.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredNotifications.map((n) => n.id)));
    }
  };

  // Actions: Read
  const handleMarkOneRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      showSuccess('Notification marked as read.');
      setActiveMenuId(null);
    } catch (err: any) {
      showError(err?.message || 'Failed to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setActionLoading(true);
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showSuccess('All notifications marked as read.');
    } catch (err: any) {
      showError(err?.message || 'Failed to mark all as read.');
    } finally {
      setActionLoading(false);
    }
  };

  // Actions: Delete
  const executeDeleteOne = async (id: string) => {
    try {
      setActionLoading(true);
      await api.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showSuccess('Notification deleted.');
    } catch (err: any) {
      showError(err?.message || 'Failed to delete notification.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'SINGLE' });
      setActiveMenuId(null);
    }
  };

  const executeDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setActionLoading(true);
      const res = await api.deleteSelectedNotifications(ids);
      setNotifications((prev) => prev.filter((n) => !selectedIds.has(n.id)));
      setSelectedIds(new Set());
      showSuccess(res.message || `${ids.length} notification(s) deleted.`);
    } catch (err: any) {
      showError(err?.message || 'Failed to delete selected notifications.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'SELECTED' });
    }
  };

  const executeClearAll = async () => {
    try {
      setActionLoading(true);
      await api.clearAllNotifications();
      setNotifications([]);
      setSelectedIds(new Set());
      showSuccess('All notifications cleared.');
    } catch (err: any) {
      showError(err?.message || 'Failed to clear notifications.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'CLEAR_ALL' });
    }
  };

  const getIcon = (type: string) => {
    const t = (type || '').toUpperCase();
    switch (t) {
      case 'MEDICATION':
        return <Pill className="w-4 h-4 text-[#0F766E]" />;
      case 'APPOINTMENT':
        return <Calendar className="w-4 h-4 text-[#0284C7]" />;
      case 'VITALS':
        return <Droplets className="w-4 h-4 text-[#0284C7]" />;
      case 'DIET':
        return <Heart className="w-4 h-4 text-[#A84F70]" />;
      case 'JOB':
      case 'RECRUITER':
        return <Briefcase className="w-4 h-4 text-[#0F766E]" />;
      case 'SECURITY':
      case 'ADMIN':
        return <ShieldCheck className="w-4 h-4 text-[#0F766E]" />;
      case 'FACILITY':
        return <Building2 className="w-4 h-4 text-[#243B5A]" />;
      default:
        return <Bell className="w-4 h-4 text-[#243B5A]" />;
    }
  };

  const formatTimestamp = (ts?: string) => {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return ts;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in font-sans">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#243B5A]/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-8 sm:pl-10">
        <div className="w-screen max-w-lg bg-white shadow-2xl flex flex-col border-l border-[#E7E5E4]">

          {/* Header */}
          <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                <BellRing className="w-5 h-5 text-[#E0F2FE]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-base font-bold text-white tracking-tight">Notifications & Alerts</h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#E0F2FE] text-[#0F766E] shadow-xs">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#E0F2FE]/80 font-medium">
                  Manage, review, and clear your alerts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={fetchNotifications}
                disabled={loading || actionLoading}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Refresh notifications"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Toast / Notice Banners */}
          {successMessage && (
            <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between animate-fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
              <button type="button" onClick={() => setSuccessMessage(null)}>
                <X className="w-3.5 h-3.5 text-emerald-700" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 text-xs font-semibold text-rose-800 flex items-center justify-between animate-fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button type="button" onClick={() => setErrorMessage(null)}>
                <X className="w-3.5 h-3.5 text-rose-700" />
              </button>
            </div>
          )}

          {/* Top Filter & View Controls */}
          <div className="px-4 py-2 bg-[#F8FAFC] border-b border-[#E7E5E4] space-y-2">
            {/* Read Status Tabs */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center bg-[#E7E5E4]/60 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setReadFilter('ALL')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    readFilter === 'ALL'
                      ? 'bg-white text-[#243B5A] shadow-xs'
                      : 'text-[#555A64] hover:text-[#243B5A]'
                  }`}
                >
                  All ({notifications.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReadFilter('UNREAD')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    readFilter === 'UNREAD'
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-[#555A64] hover:text-[#0F766E]'
                  }`}
                >
                  Unread ({unreadCount})
                </button>
                <button
                  type="button"
                  onClick={() => setReadFilter('READ')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    readFilter === 'READ'
                      ? 'bg-white text-[#243B5A] shadow-xs'
                      : 'text-[#555A64] hover:text-[#243B5A]'
                  }`}
                >
                  Read ({notifications.length - unreadCount})
                </button>
              </div>

              {/* Mark All Read Action */}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] hover:text-[#0D655E] hover:underline"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            {/* Category Filter Pills (if mixed notification types) */}
            <div className="flex items-center gap-1 text-[11px] overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-all shrink-0 ${
                  categoryFilter === 'ALL'
                    ? 'bg-[#243B5A] text-white'
                    : 'bg-white border border-[#E7E5E4] text-[#555A64] hover:bg-slate-50'
                }`}
              >
                All Categories
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('MEDICATION')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-all shrink-0 flex items-center gap-1 ${
                  categoryFilter === 'MEDICATION'
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-white border border-[#E7E5E4] text-[#555A64] hover:bg-slate-50'
                }`}
              >
                <Pill className="w-3 h-3 text-[#0F766E]" />
                <span>Medications</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('APPOINTMENT')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-all shrink-0 flex items-center gap-1 ${
                  categoryFilter === 'APPOINTMENT'
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-white border border-[#E7E5E4] text-[#555A64] hover:bg-slate-50'
                }`}
              >
                <Calendar className="w-3 h-3 text-[#0284C7]" />
                <span>Appointments</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('DIET')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-all shrink-0 flex items-center gap-1 ${
                  categoryFilter === 'DIET'
                    ? 'bg-[#A84F70] text-white'
                    : 'bg-white border border-[#E7E5E4] text-[#555A64] hover:bg-slate-50'
                }`}
              >
                <Heart className="w-3 h-3 text-[#A84F70]" />
                <span>Diet</span>
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('SYSTEM')}
                className={`px-2.5 py-0.5 rounded-full font-semibold transition-all shrink-0 flex items-center gap-1 ${
                  categoryFilter === 'SYSTEM'
                    ? 'bg-[#243B5A] text-white'
                    : 'bg-white border border-[#E7E5E4] text-[#555A64] hover:bg-slate-50'
                }`}
              >
                <Bell className="w-3 h-3 text-[#243B5A]" />
                <span>System / Career</span>
              </button>
            </div>
          </div>

          {/* Bulk Action Bar (Selection & Clear All) */}
          <div className="px-4 py-2 bg-[#E0F2FE]/40 border-b border-[#E7E5E4] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="flex items-center gap-1.5 font-bold text-[#243B5A] hover:text-[#0F766E] transition-colors"
                title={selectedIds.size === filteredNotifications.length ? 'Deselect all' : 'Select all'}
              >
                {filteredNotifications.length > 0 && selectedIds.size === filteredNotifications.length ? (
                  <CheckSquare className="w-4 h-4 text-[#0F766E]" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>Select All</span>
              </button>

              {selectedIds.size > 0 && (
                <span className="px-2 py-0.5 rounded-md font-bold bg-[#0F766E] text-white text-[11px]">
                  {selectedIds.size} selected
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Delete Selected Button */}
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmModal({
                      isOpen: true,
                      type: 'SELECTED',
                      count: selectedIds.size,
                    })
                  }
                  disabled={actionLoading}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedIds.size})</span>
                </button>
              )}

              {/* Clear All Button */}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmModal({
                      isOpen: true,
                      type: 'CLEAR_ALL',
                      count: notifications.length,
                    })
                  }
                  disabled={actionLoading}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#E7E5E4] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-[#555A64] font-semibold text-xs flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>

          {/* Notifications List Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAF9F9]">
            {loading ? (
              <div className="py-20 text-center space-y-2">
                <Loader2 className="w-7 h-7 animate-spin text-[#0F766E] mx-auto" />
                <p className="text-xs text-[#555A64]">Loading your alerts...</p>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="text-center py-20 px-4 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mx-auto shadow-xs">
                  <Inbox className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-[#243B5A]">No notifications found</h4>
                <p className="text-xs text-[#777985] max-w-xs mx-auto">
                  {readFilter === 'UNREAD'
                    ? 'You have caught up with all your unread alerts!'
                    : 'There are no notifications matching your current filter.'}
                </p>
                {readFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => {
                      setReadFilter('ALL');
                      setCategoryFilter('ALL');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
                  >
                    View All Notifications
                  </button>
                )}
              </div>
            ) : (
              filteredNotifications.map((n) => {
                const isSelected = selectedIds.has(n.id);
                const isUnread = !n.isRead;

                return (
                  <div
                    key={n.id}
                    className={`rounded-2xl border transition-all p-3.5 relative flex items-start gap-3 shadow-2xs ${
                      isSelected
                        ? 'bg-[#E0F2FE]/40 border-[#0F766E] ring-1 ring-[#0F766E]/30'
                        : isUnread
                        ? 'bg-white border-[#E0F2FE] border-l-4 border-l-[#0F766E]'
                        : 'bg-white border-[#E7E5E4] opacity-85'
                    }`}
                  >
                    {/* Checkbox for Multi-Select */}
                    <button
                      type="button"
                      onClick={() => handleToggleSelect(n.id)}
                      className="mt-0.5 text-slate-400 hover:text-[#0F766E] shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-[#0F766E]" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </button>

                    {/* Notification Type Icon */}
                    <div className="w-8 h-8 rounded-xl bg-[#F8FAFC] border border-[#E7E5E4] flex items-center justify-center shrink-0 mt-0.5">
                      {getIcon(n.type)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pr-6">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className={`text-xs leading-snug ${isUnread ? 'font-bold text-[#243B5A]' : 'font-semibold text-slate-700'}`}>
                          {n.title}
                        </h4>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0" title="Unread" />
                        )}
                      </div>

                      <p className="text-[11px] text-[#555A64] mt-1 leading-relaxed whitespace-pre-wrap select-text">
                        {n.message}
                      </p>

                      <div className="flex items-center gap-3 mt-2 text-[10px] text-[#777985]">
                        {n.scheduledTime && (
                          <span className="flex items-center gap-1 font-semibold text-[#0F766E]">
                            <Clock className="w-3 h-3" />
                            <span>{n.scheduledTime}</span>
                          </span>
                        )}
                        <span>{formatTimestamp(n.createdAt)}</span>
                      </div>
                    </div>

                    {/* Item Controls Menu */}
                    <div className="absolute top-3 right-3 flex items-center gap-1">
                      {/* Mark as Read Icon Button */}
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkOneRead(n.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#0F766E] hover:bg-[#E0F2FE]/50 transition-colors"
                          title="Mark as read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Delete Icon Button */}
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            isOpen: true,
                            type: 'SINGLE',
                            targetId: n.id,
                            targetTitle: n.title,
                          })
                        }
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete notification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Three-Dot Menu for additional options */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(activeMenuId === n.id ? null : n.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#243B5A] hover:bg-slate-100 transition-colors"
                          title="Options"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>

                        {activeMenuId === n.id && (
                          <div className="absolute right-0 top-7 w-44 bg-white rounded-xl shadow-lg border border-[#E7E5E4] py-1 z-20 animate-fade-in text-xs">
                            {isUnread && (
                              <button
                                type="button"
                                onClick={() => handleMarkOneRead(n.id)}
                                className="w-full px-3 py-1.5 text-left text-[#243B5A] hover:bg-[#E0F2FE]/40 flex items-center gap-2 font-medium"
                              >
                                <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                                <span>Mark as read</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmModal({
                                  isOpen: true,
                                  type: 'SINGLE',
                                  targetId: n.id,
                                  targetTitle: n.title,
                                });
                              }}
                              className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete notification</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Navigation CTA */}
          <div className="p-4 bg-white border-t border-[#E7E5E4]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateToResources();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2"
            >
              <span>
                {user?.role === 'ADMIN'
                  ? 'Open Administrator Command Center'
                  : user?.role === 'EMPLOYER'
                  ? 'Open Recruiter Dashboard'
                  : 'Open Healthcare & Care Journey Portal'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#243B5A]/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-[#E7E5E4] space-y-4 animate-scale-up">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base text-[#243B5A]">
                {confirmModal.type === 'SINGLE'
                  ? 'Delete Notification?'
                  : confirmModal.type === 'SELECTED'
                  ? `Delete ${confirmModal.count} Notifications?`
                  : 'Clear All Notifications?'}
              </h3>
              <p className="text-xs text-[#777985] leading-relaxed">
                {confirmModal.type === 'SINGLE'
                  ? `Are you sure you want to delete "${confirmModal.targetTitle || 'this notification'}"? This action cannot be undone.`
                  : confirmModal.type === 'SELECTED'
                  ? `Are you sure you want to permanently delete the ${confirmModal.count} selected notifications from your inbox?`
                  : 'Are you sure you want to clear all notifications? Original appointments and care records remain safe.'}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, type: 'SINGLE' })}
                disabled={actionLoading}
                className="flex-1 py-2 px-3 rounded-xl border border-[#E7E5E4] text-[#243B5A] hover:bg-slate-50 font-bold text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmModal.type === 'SINGLE' && confirmModal.targetId) {
                    executeDeleteOne(confirmModal.targetId);
                  } else if (confirmModal.type === 'SELECTED') {
                    executeDeleteSelected();
                  } else if (confirmModal.type === 'CLEAR_ALL') {
                    executeClearAll();
                  }
                }}
                disabled={actionLoading}
                className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5"
              >
                {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
