import React, { useEffect, useState, useCallback } from 'react';
import {
  Bell,
  Calendar,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Trash2,
  Pill,
  UtensilsCrossed,
  FileText,
  Clock,
  RefreshCw,
  Building2,
  Check,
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
  'Follow-ups',
];

export const HospitalNotificationsPage: React.FC<HospitalNotificationsPageProps> = ({ onNavigate }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [hospitalInfo, setHospitalInfo] = useState<{ name?: string; role?: string }>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (isBackground = false) => {
      if (!isBackground) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await api.getHospitalNotifications({
          category: activeCategory !== 'All' ? activeCategory : undefined,
        });
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
        if (res.hospitalName || res.staffRole) {
          setHospitalInfo({ name: res.hospitalName, role: res.staffRole });
        }
        setError(null);
      } catch (err: any) {
        if (!isBackground) {
          setError(err?.message || 'Unable to load hospital notifications.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeCategory]
  );

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

  // Polling for real-time updates every 12 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      loadNotifications(true);
    }, 12000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActionLoadingId(id);
    try {
      await api.markHospitalNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err: any) {
      console.warn('Failed to mark notification read:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setRefreshing(true);
      await api.markAllHospitalNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to mark all as read.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActionLoadingId(id);
    try {
      await api.deleteHospitalNotification(id);
      const target = notifications.find((n) => n.id === id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (target && !target.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err: any) {
      console.warn('Failed to delete notification:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all notifications from your hospital feed?')) return;
    try {
      setRefreshing(true);
      await api.clearHospitalNotifications();
      setNotifications([]);
      setUnreadCount(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to clear notifications.');
    } finally {
      setRefreshing(false);
    }
  };

  const iconForCategory = (category: string, type: string) => {
    const cat = (category || '').toLowerCase();
    const t = (type || '').toLowerCase();
    if (cat.includes('appointment') || t.includes('appointment')) {
      return <Calendar className="w-4 h-4 text-amber-600" />;
    }
    if (cat.includes('message') || t.includes('message')) {
      return <MessageSquare className="w-4 h-4 text-[#243B5A]" />;
    }
    if (cat.includes('prescription') || t.includes('prescription') || t.includes('medication')) {
      return <Pill className="w-4 h-4 text-purple-600" />;
    }
    if (cat.includes('diet') || t.includes('diet')) {
      return <UtensilsCrossed className="w-4 h-4 text-emerald-600" />;
    }
    if (cat.includes('report') || t.includes('report') || t.includes('record')) {
      return <FileText className="w-4 h-4 text-sky-600" />;
    }
    if (cat.includes('registration') || t.includes('registration') || t.includes('consent')) {
      return <ShieldCheck className="w-4 h-4 text-teal-600" />;
    }
    return <Bell className="w-4 h-4 text-[#A84F70]" />;
  };

  const formatTimestamp = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
                Hospital Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#A84F70] text-white">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="text-sm text-[#777985] mt-1">
              Live operational alerts for patient registrations, appointment requests, prescriptions, diet plans, and care messages.
            </p>
            {hospitalInfo.name && (
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                  <Building2 className="w-3 h-3" />
                  {hospitalInfo.name}
                </span>
                {hospitalInfo.role && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#243B5A] bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 uppercase">
                    {hospitalInfo.role.replace('_', ' ')}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadNotifications(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] transition-colors"
              title="Refresh notifications"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-[#0F766E] hover:bg-teal-100 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="p-2 rounded-xl border border-[#E9E4E5] text-[#777985] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Clear all notifications"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-5 mt-4 border-t border-[#E9E4E5] no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#243B5A] text-white shadow-xs'
                    : 'bg-[#FFFCFA] border border-[#E9E4E5] text-[#525666] hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadNotifications(false)}
            className="text-xs font-bold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#777985]">Loading hospital alerts...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <div className="w-14 h-14 rounded-3xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-center mx-auto mb-3 text-[#7696B8]">
            <CheckCircle2 className="w-7 h-7 text-teal-600" />
          </div>
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">All Caught Up</h3>
          <p className="text-sm text-[#777985] max-w-md mx-auto mt-1">
            {activeCategory !== 'All'
              ? `No alerts currently in "${activeCategory}".`
              : 'No pending bookings or unread patient alerts right now.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isUnread = !n.isRead;
            return (
              <div
                key={n.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-2xs transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isUnread
                    ? 'border-[#0F766E]/40 bg-teal-50/20'
                    : 'border-[#E9E4E5]'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 border ${
                      isUnread
                        ? 'bg-teal-50 border-teal-200'
                        : 'bg-[#FFFCFA] border-[#E9E4E5]'
                    }`}
                  >
                    {iconForCategory(n.category, n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`text-sm font-bold truncate ${
                          isUnread ? 'text-[#243B5A]' : 'text-[#525666]'
                        }`}
                      >
                        {n.title}
                      </h3>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-[#0F766E] ring-2 ring-white" />
                      )}
                      {n.category && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-[#525666] border border-slate-200">
                          {n.category}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#525666] mt-1 break-words">
                      {n.message}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-[#777985]">
                      {n.createdAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#777985]" />
                          {formatTimestamp(n.createdAt)}
                        </span>
                      )}
                      {n.senderName && (
                        <span>From: <strong className="text-[#243B5A]">{n.senderName}</strong></span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E9E4E5] w-full sm:w-auto justify-end">
                  {isUnread && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkAsRead(n.id, e)}
                      disabled={actionLoadingId === n.id}
                      className="px-2.5 py-1.5 rounded-xl border border-teal-200 text-[11px] font-bold text-[#0F766E] bg-teal-50 hover:bg-teal-100 transition-colors"
                      title="Mark as read"
                    >
                      Mark read
                    </button>
                  )}
                  {n.targetTab && (
                    <button
                      type="button"
                      onClick={() => onNavigate(n.targetTab)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleDelete(n.id, e)}
                    disabled={actionLoadingId === n.id}
                    className="p-1.5 rounded-xl text-[#777985] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete notification"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
