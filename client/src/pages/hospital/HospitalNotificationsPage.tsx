import React, { useEffect, useState, useCallback } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Clock,
  Trash2,
  RefreshCw,
  ExternalLink,
  MessageSquare,
  FileText,
  UserCheck,
  CheckCheck,
  ShieldAlert,
  Loader2,
  CheckSquare,
  Square,
  Pill,
  UtensilsCrossed,
  Filter,
} from 'lucide-react';
import api from '../../services/api';

interface HospitalNotificationsPageProps {
  onNavigate: (tab: string) => void;
}

const CATEGORIES = [
  'All',
  'Patient Registrations',
  'Appointments',
  'Patient Messages',
  'Prescriptions',
  'Diet Plans',
  'Medical Reports',
] as const;

export const HospitalNotificationsPage: React.FC<HospitalNotificationsPageProps> = ({ onNavigate }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'SINGLE' | 'SELECTED' | 'CLEAR_ALL';
    targetId?: string;
    targetTitle?: string;
  }>({ isOpen: false, type: 'SINGLE' });

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 3500);
  };

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 4000);
  };

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await api.getHospitalNotifications();
      const list = Array.isArray(res.notifications) ? res.notifications : ((res as any).alerts || []);
      const unreadTotal = typeof res.unreadCount === 'number'
        ? res.unreadCount
        : list.filter((n: any) => !n.isRead).length;
      setNotifications(list);
      setUnreadCount(unreadTotal);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: unreadTotal } }));

      // Clean up selection
      setSelectedIds((prev) => {
        const next = new Set<string>();
        const validIds = new Set(list.map((n: any) => n.id));
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err: any) {
      console.error('Failed to load notifications:', err);
      showError('Unable to refresh notifications. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(() => {
      loadNotifications(true);
    }, 15000);
    const handleLiveNotification = () => {
      loadNotifications(true);
    };
    window.addEventListener('careerbridge:notification', handleLiveNotification);
    return () => {
      clearInterval(interval);
      window.removeEventListener('careerbridge:notification', handleLiveNotification);
    };
  }, [loadNotifications]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res: any = await api.markHospitalNotificationRead(id);
      const nextUnread = typeof res?.unreadCount === 'number' ? res.unreadCount : Math.max(0, unreadCount - 1);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount(nextUnread);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: nextUnread } }));
      showSuccess('Notification marked as read.');
    } catch {
      showError('Failed to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllHospitalNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: 0 } }));
      showSuccess('All notifications marked as read.');
    } catch {
      showError('Failed to mark all as read.');
    }
  };

  // Checkbox multi-select helpers
  const handleToggleSelect = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredNotifs = notifications.filter((n) => {
    if (activeCategory === 'All') return true;
    const cat = (n.category || '').toLowerCase();
    const type = (n.type || '').toLowerCase();
    const target = activeCategory.toLowerCase();

    if (target.includes('registration')) {
      return cat.includes('registration') || type.includes('registration') || type === 'consent';
    }
    if (target.includes('appointment')) {
      return cat.includes('appointment') || type.includes('appointment');
    }
    if (target.includes('message')) {
      return cat.includes('message') || type.includes('message');
    }
    if (target.includes('prescription')) {
      return cat.includes('prescription') || type.includes('medication');
    }
    if (target.includes('diet')) {
      return cat.includes('diet') || type.includes('diet');
    }
    if (target.includes('report')) {
      return cat.includes('report') || type.includes('report');
    }
    return cat === target || type === target;
  });

  const handleSelectAll = () => {
    if (selectedIds.size === filteredNotifs.length && filteredNotifs.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredNotifs.map((n) => n.id)));
    }
  };

  // Execution of Deletions
  const executeDeleteOne = async (id: string) => {
    try {
      await api.deleteHospitalNotification(id);
      const remaining = notifications.filter((n) => n.id !== id);
      const nextUnread = remaining.filter((n) => !n.isRead).length;
      setNotifications(remaining);
      setUnreadCount(nextUnread);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: nextUnread } }));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showSuccess('Notification deleted.');
    } catch {
      showError('Failed to delete notification.');
    } finally {
      setConfirmModal({ isOpen: false, type: 'SINGLE' });
    }
  };

  const executeDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    try {
      const res = await api.deleteSelectedHospitalNotifications(ids);
      const remaining = notifications.filter((n) => !selectedIds.has(n.id));
      const nextUnread = remaining.filter((n) => !n.isRead).length;
      setNotifications(remaining);
      setUnreadCount(nextUnread);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: nextUnread } }));
      showSuccess(res.message || `Deleted ${ids.length} notifications.`);
      setSelectedIds(new Set());
    } catch {
      showError('Failed to delete selected notifications.');
    } finally {
      setConfirmModal({ isOpen: false, type: 'SELECTED' });
    }
  };

  const executeClearAll = async () => {
    try {
      await api.clearAllHospitalNotifications();
      setNotifications([]);
      setSelectedIds(new Set());
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('careerbridge:refresh_notifications', { detail: { unreadCount: 0 } }));
      showSuccess('All notifications cleared.');
    } catch {
      showError('Failed to clear notifications.');
    } finally {
      setConfirmModal({ isOpen: false, type: 'CLEAR_ALL' });
    }
  };

  const iconForCategory = (category?: string, type?: string) => {
    const c = (category || '').toLowerCase();
    const t = (type || '').toLowerCase();

    if (c.includes('registration') || t.includes('registration') || t === 'consent') {
      return <UserCheck className="w-4 h-4 text-emerald-600" />;
    }
    if (c.includes('appointment') || t.includes('appointment')) {
      return <Calendar className="w-4 h-4 text-sky-600" />;
    }
    if (c.includes('message') || t.includes('message')) {
      return <MessageSquare className="w-4 h-4 text-indigo-600" />;
    }
    if (c.includes('prescription') || t.includes('prescription') || t.includes('medication')) {
      return <Pill className="w-4 h-4 text-[#A84F70]" />;
    }
    if (c.includes('diet') || t.includes('diet')) {
      return <UtensilsCrossed className="w-4 h-4 text-amber-600" />;
    }
    if (c.includes('report') || t.includes('report')) {
      return <FileText className="w-4 h-4 text-purple-600" />;
    }
    return <AlertCircle className="w-4 h-4 text-[#243B5A]" />;
  };

  const formatTimestamp = (ts?: string) => {
    if (!ts) return 'Just now';
    try {
      const d = new Date(ts);
      return d.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return ts;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Hospital Notifications & Operational Alerts
            </h1>
            {unreadCount > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#A84F70] text-white animate-pulse">
                {unreadCount} unread
              </span>
            ) : notifications.length > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E0F2FE] text-[#0F766E] border border-[#0F766E]/20">
                {notifications.length} Active
              </span>
            ) : null}
          </div>
          <p className="text-xs sm:text-sm text-[#525666] mt-1">
            Real-time feed for patient appointments, messaging, registrations, prescriptions, and transfer requests.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl border border-[#E7E5E4] bg-white text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <CheckCheck className="w-4 h-4 text-[#0F766E]" />
              <span>Mark All Read</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => loadNotifications(true)}
            disabled={refreshing || loading}
            className="p-2 rounded-xl border border-[#E7E5E4] bg-white text-[#243B5A] hover:bg-[#FFFCFA] transition-colors shadow-xs"
            title="Refresh notifications"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#0F766E]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {success && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center justify-between">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess(null)} className="text-emerald-600 hover:text-emerald-900 ml-2">
            &times;
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-600 hover:text-rose-900 ml-2">
            &times;
          </button>
        </div>
      )}

      {/* Control Bar: Filters & Multi-Selection Actions */}
      <div className="p-4 rounded-3xl bg-white border border-[#E7E5E4] shadow-xs space-y-3">
        {/* Category Filter Pills */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${isActive
                      ? 'bg-[#243B5A] text-white shadow-xs'
                      : 'bg-[#FFFCFA] text-[#525666] border border-[#E7E5E4] hover:text-[#243B5A]'
                    }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selection Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E7E5E4]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSelectAll}
              className="inline-flex items-center gap-2 text-xs font-bold text-[#243B5A] hover:text-[#0F766E] transition-colors"
            >
              {filteredNotifs.length > 0 && selectedIds.size === filteredNotifs.length ? (
                <CheckSquare className="w-4 h-4 text-[#0F766E]" />
              ) : (
                <Square className="w-4 h-4 text-[#525666]" />
              )}
              <span>
                {selectedIds.size > 0 ? `Selected (${selectedIds.size})` : 'Select All'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() =>
                  setConfirmModal({
                    isOpen: true,
                    type: 'SELECTED',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedIds.size})</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setConfirmModal({
                    isOpen: true,
                    type: 'CLEAR_ALL',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7E5E4] bg-white text-xs font-bold text-[#525666] hover:text-rose-700 hover:border-rose-300 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All Alerts</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="p-12 rounded-3xl bg-white border border-[#E7E5E4] flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
          <p className="text-xs text-[#525666]">Loading real-time hospital notifications...</p>
        </div>
      ) : filteredNotifs.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white border border-[#E7E5E4] text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mx-auto">
            <Bell className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-lg font-bold text-[#243B5A]">No Notifications</h3>
          <p className="text-xs text-[#525666] max-w-sm mx-auto">
            No active operational alerts or pending requests in this category. New requests will appear here in real time.
          </p>
          {activeCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setActiveCategory('All')}
              className="text-xs font-bold text-[#0F766E] hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifs.map((n) => {
            const isSelected = selectedIds.has(n.id);
            const isRead = Boolean(n.isRead);

            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex items-start gap-3.5 ${isSelected
                    ? 'bg-[#E0F2FE]/40 border-[#0F766E]'
                    : isRead
                      ? 'bg-white border-[#E7E5E4]'
                      : 'bg-[#F8E8ED]/20 border-[#A84F70]/30 shadow-xs'
                  }`}
              >
                {/* Select Checkbox */}
                <button
                  type="button"
                  onClick={(e) => handleToggleSelect(n.id, e)}
                  className="mt-0.5 text-[#525666] hover:text-[#0F766E] transition-colors"
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-[#0F766E]" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>

                {/* Category Icon */}
                <div className="w-9 h-9 rounded-xl bg-white border border-[#E7E5E4] flex items-center justify-center shrink-0 shadow-xs">
                  {iconForCategory(n.category, n.type)}
                </div>

                {/* Main Content */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#243B5A]">
                      {n.title || 'Hospital Care Alert'}
                    </span>
                    {n.category && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFFCFA] text-[#525666] border border-[#E7E5E4]">
                        {n.category}
                      </span>
                    )}
                    {!isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#A84F70]" title="Unread" />
                    )}
                  </div>

                  <p className="text-xs text-[#525666] leading-relaxed">
                    {n.message}
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-[#525666] pt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatTimestamp(n.timestamp || n.createdAt)}
                    </span>
                    {n.patientName && (
                      <span>• Patient: <strong className="text-[#243B5A]">{n.patientName}</strong></span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 self-center sm:self-auto">
                  {!isRead && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkAsRead(n.id, e)}
                      className="p-1.5 rounded-xl border border-[#E7E5E4] bg-white text-xs font-bold text-[#525666] hover:text-[#0F766E] hover:bg-[#E0F2FE] transition-colors shadow-xs"
                      title="Mark as read"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {n.targetTab && (
                    <button
                      type="button"
                      onClick={() => onNavigate(n.targetTab as string)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors flex items-center gap-1 shadow-xs"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}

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
                    className="p-1.5 rounded-xl border border-transparent text-[#525666] hover:text-rose-800 hover:bg-rose-50 transition-colors"
                    title="Delete alert"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-[#E7E5E4] space-y-4">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                {confirmModal.type === 'SINGLE'
                  ? 'Delete Notification?'
                  : confirmModal.type === 'SELECTED'
                    ? `Delete ${selectedIds.size} Notifications?`
                    : 'Clear All Notifications?'}
              </h3>
              <p className="text-xs text-[#525666] leading-relaxed">
                {confirmModal.type === 'SINGLE'
                  ? `Are you sure you want to dismiss "${confirmModal.targetTitle || 'this notification'}"? This action cannot be undone.`
                  : confirmModal.type === 'SELECTED'
                    ? 'Are you sure you want to delete all selected notifications? This action cannot be undone.'
                    : 'Are you sure you want to clear all active hospital notifications? This action cannot be undone.'}
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, type: 'SINGLE' })}
                className="flex-1 py-2.5 rounded-xl border border-[#E7E5E4] text-xs font-bold text-[#525666] hover:bg-[#FFFCFA] transition-colors"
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
                className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors shadow-xs"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
