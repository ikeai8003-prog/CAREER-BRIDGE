import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { HealthNotification, isHospitalRole } from '../../types';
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
  Sparkles,
  Check,
  RefreshCw,
  Heart,
  ChevronRight,
  ShieldCheck,
  Building2,
  FileCheck,
  Briefcase,
  Trash2,
  UtensilsCrossed,
  MessageSquare,
  FileText,
  UserPlus,
  ArrowRight,
} from 'lucide-react';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToResources: (targetTab?: string) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateToResources,
}) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<HealthNotification[]>([]);
  const [pendingJobsCount, setPendingJobsCount] = useState<number>(0);
  const [employerJobs, setEmployerJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'medication' | 'appointment' | 'diet'>('all');

  // Hospital-specific state
  const [hospitalNotifications, setHospitalNotifications] = useState<any[]>([]);
  const [hospitalUnreadCount, setHospitalUnreadCount] = useState<number>(0);
  const [hospitalCategory, setHospitalCategory] = useState<string>('All');
  const [hospitalInfo, setHospitalInfo] = useState<{ name?: string; role?: string }>({});
  const [hospitalLoading, setHospitalLoading] = useState<boolean>(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchAdminAlerts = async () => {
    try {
      const res = await api.getAdminMetrics();
      if (res?.metrics?.pendingJobApprovals !== undefined) {
        setPendingJobsCount(res.metrics.pendingJobApprovals);
      }
    } catch {
      // non-blocking
    }
  };

  const fetchEmployerAlerts = async () => {
    try {
      const res = await api.getEmployerJobs();
      if (res?.jobs && Array.isArray(res.jobs)) {
        setEmployerJobs(res.jobs);
      }
    } catch {
      // non-blocking
    }
  };

  const fetchHospitalNotifications = useCallback(async () => {
    try {
      setHospitalLoading(true);
      const res = await api.getHospitalNotifications({
        category: hospitalCategory !== 'All' ? hospitalCategory : undefined,
      });
      setHospitalNotifications(res.notifications || []);
      setHospitalUnreadCount(res.unreadCount || 0);
      if (res.hospitalName || res.staffRole) {
        setHospitalInfo({ name: res.hospitalName, role: res.staffRole });
      }
    } catch (err) {
      console.warn('Failed to fetch hospital notifications:', err);
    } finally {
      setHospitalLoading(false);
    }
  }, [hospitalCategory]);

  const handleHospitalMarkRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActionLoadingId(id);
    try {
      await api.markHospitalNotificationRead(id);
      setHospitalNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setHospitalUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.warn('Failed to mark read:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleHospitalDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setActionLoadingId(id);
    try {
      await api.deleteHospitalNotification(id);
      setHospitalNotifications((prev) => prev.filter((n) => n.id !== id));
      setHospitalUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.warn('Failed to delete notification:', err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleHospitalMarkAllRead = async () => {
    try {
      await api.markAllHospitalNotificationsRead();
      setHospitalNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setHospitalUnreadCount(0);
    } catch (err) {
      console.warn('Failed to mark all read:', err);
    }
  };

  const handleHospitalClearAll = async () => {
    if (!window.confirm('Clear all hospital notifications?')) return;
    try {
      await api.clearHospitalNotifications();
      setHospitalNotifications([]);
      setHospitalUnreadCount(0);
    } catch (err) {
      console.warn('Failed to clear notifications:', err);
    }
  };

  const handleHospitalClick = (notif: any) => {
    if (!notif.isRead) {
      handleHospitalMarkRead(notif.id);
    }
    const cat = notif.category;
    let target = 'hospital-notifications';
    if (cat === 'Appointments') target = 'hospital-appointments';
    else if (cat === 'Patient Registrations') target = 'hospital-patients';
    else if (cat === 'Patient Messages') target = 'hospital-communication';
    else if (cat === 'Prescriptions') target = 'hospital-medications';
    else if (cat === 'Diet Plans') target = 'hospital-diet-plans';
    else if (cat === 'Medical Reports') target = 'hospital-records';
    onClose();
    onNavigateToResources(target);
  };

  const getHospitalCategoryIcon = (category?: string) => {
    switch (category) {
      case 'Patient Registrations':
        return <UserPlus className="w-4 h-4 text-emerald-600" />;
      case 'Appointments':
        return <Calendar className="w-4 h-4 text-sky-600" />;
      case 'Patient Messages':
        return <MessageSquare className="w-4 h-4 text-indigo-600" />;
      case 'Prescriptions':
        return <Pill className="w-4 h-4 text-[#D58AA0]" />;
      case 'Diet Plans':
        return <UtensilsCrossed className="w-4 h-4 text-amber-600" />;
      case 'Medical Reports':
        return <FileText className="w-4 h-4 text-purple-600" />;
      default:
        return <Bell className="w-4 h-4 text-[#243B5A]" />;
    }
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.getHealthNotifications();
      setNotifications(res.notifications || []);
    } catch (err) {
      console.warn('Failed to fetch health notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      if (isHospitalRole(user?.role)) {
        fetchHospitalNotifications();
      } else if (user?.role === 'RETURNER') {
        fetchNotifications();
      } else if (user?.role === 'ADMIN') {
        fetchAdminAlerts();
      } else if (user?.role === 'EMPLOYER') {
        fetchEmployerAlerts();
      }
    }
  }, [isOpen, user?.role, fetchHospitalNotifications]);

  // Poll periodically for new health notifications while drawer is open
  useEffect(() => {
    if (!user?.id || user.role !== 'RETURNER' || !isOpen) return;
    fetchNotifications();
  }, [user?.id, user?.role, isOpen]);

  // Poll periodically for new hospital notifications while drawer is open
  useEffect(() => {
    if (!user?.id || !isHospitalRole(user?.role) || !isOpen) return;
    const interval = setInterval(() => {
      fetchHospitalNotifications();
    }, 12000);
    return () => clearInterval(interval);
  }, [user?.id, user?.role, isOpen, fetchHospitalNotifications]);

  if (!isOpen) return null;

  const handleAction = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, isActioned: true, isRead: true, actionedAt: new Date().toISOString() } : n
        )
      );
    } catch {
      // Optimistic local update
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, isActioned: true, isRead: true, actionedAt: new Date().toISOString() } : n
        )
      );
    }
  };

  // ADMIN-SPECIFIC NOTIFICATIONS
  if (user?.role === 'ADMIN') {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
        <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
          <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                  <ShieldCheck className="w-5 h-5 text-[#F8E8ED]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-base font-bold text-white tracking-tight">Platform & Security Alerts</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#D58AA0] text-white shadow-xs">
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-[#E8F0F8] font-medium">
                    Real-time governance, audit & verification queues
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Close drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Admin Notifications List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {pendingJobsCount > 0 && (
                <div className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50 shadow-xs animate-fade-in">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                      <Briefcase className="w-4 h-4 text-amber-800" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-amber-950">Pending Job Approvals</h4>
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-200 text-amber-900">
                          {pendingJobsCount} New
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-900/90 mt-0.5">
                        {pendingJobsCount} returnship opportunity listing(s) submitted by recruiters are awaiting Administrator review and approval.
                      </p>
                      <button
                        onClick={() => {
                          onClose();
                          onNavigateToResources();
                        }}
                        className="mt-2 text-[10px] font-bold text-amber-900 underline flex items-center gap-1"
                      >
                        Review in Job Management →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/50">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-950">Security Session Active</h4>
                    <p className="text-[11px] text-emerald-900/80 mt-0.5">
                      Authenticated as Super-Administrator with TLS 1.3 & Bcrypt security.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#D58AA0]/40 bg-white shadow-xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] flex items-center justify-center shrink-0 mt-0.5">
                    <FileCheck className="w-4 h-4 text-[#A84F70]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A]">User Journey Review Queue</h4>
                    <p className="text-[11px] text-[#777985] mt-0.5">
                      1 Returning professional has requested a journey category change. Review in Journey Governance.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#7696B8]/40 bg-white shadow-xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#E8F0F8] flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-4 h-4 text-[#7696B8]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#243B5A]">Pending Recruiter Verification</h4>
                    <p className="text-[11px] text-[#777985] mt-0.5">
                      2 Employer accounts are awaiting compliance credential verification before posting jobs.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="p-4 bg-[#F8E8ED]/30 border-t border-[#E9E4E5]">
              <button
                onClick={() => {
                  onClose();
                  onNavigateToResources();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2"
              >
                <span>Open Administrator Console</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EMPLOYER-SPECIFIC NOTIFICATIONS
  if (user?.role === 'EMPLOYER') {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
        <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
          <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#7696B8] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                  <Building2 className="w-5 h-5 text-[#F8E8ED]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-base font-bold text-white tracking-tight">Recruiter Alerts</h3>
                  </div>
                  <p className="text-xs text-[#E8F0F8] font-medium">
                    Talent applications & returnship pipeline
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={onClose}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Close drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Employer Notifications List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* Job Approvals / Status Alerts */}
              {employerJobs.map((job) => {
                if (job.status === 'ACTIVE') {
                  return (
                    <div key={`notif-active-${job.id}`} className="p-3.5 rounded-2xl border border-emerald-300 bg-emerald-50 shadow-xs animate-fade-in">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-emerald-950">Job Approved & Live</h4>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-emerald-200 text-emerald-900">
                              Active
                            </span>
                          </div>
                          <p className="text-[11px] text-emerald-900/90 mt-0.5">
                            "{job.title}" has been approved by the Administrator and is now active for returning professionals to discover and apply.
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (job.status === 'REJECTED') {
                  return (
                    <div key={`notif-rej-${job.id}`} className="p-3.5 rounded-2xl border border-rose-300 bg-rose-50 shadow-xs animate-fade-in">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center shrink-0 mt-0.5">
                          <AlertCircle className="w-4 h-4 text-rose-700" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-rose-950">Job Listing Requires Changes</h4>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-rose-200 text-rose-900">
                              Rejected
                            </span>
                          </div>
                          <p className="text-[11px] text-rose-900/90 mt-0.5">
                            "{job.title}" was not approved by the Administrator.
                            {job.adminRemarks && (
                              <span className="block mt-1 font-semibold">
                                Admin Remarks: {job.adminRemarks}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                if (job.status === 'PENDING_APPROVAL') {
                  return (
                    <div key={`notif-pend-${job.id}`} className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50/70 shadow-xs">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                          <Clock className="w-4 h-4 text-amber-700" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-amber-950">Under Administrator Review</h4>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-200 text-amber-900">
                              Pending
                            </span>
                          </div>
                          <p className="text-[11px] text-amber-900/90 mt-0.5">
                            "{job.title}" has been submitted and is currently in the Administrator verification queue.
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })}

              <div className="p-3.5 rounded-2xl border border-sky-200 bg-sky-50/50">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-100 flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-4 h-4 text-sky-700" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-sky-950">Candidate Applications</h4>
                    <p className="text-[11px] text-sky-900/80 mt-0.5">
                      New returnee applications received for your posted returnship tracks.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="p-4 bg-[#E8F0F8]/50 border-t border-[#E9E4E5]">
              <button
                onClick={() => {
                  onClose();
                  onNavigateToResources();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2"
              >
                <span>Open Employer Dashboard</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // HOSPITAL STAFF / DOCTOR / ADMIN NOTIFICATIONS
  if (isHospitalRole(user?.role)) {
    const categories = [
      'All',
      'Patient Registrations',
      'Appointments',
      'Patient Messages',
      'Prescriptions',
      'Diet Plans',
      'Medical Reports',
    ];

    return (
      <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
        <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
          <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-[#E9E4E5]">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#0F766E] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                  <Building2 className="w-5 h-5 text-[#F8E8ED]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-base font-bold text-white tracking-tight">
                      Hospital Care Alerts
                    </h3>
                    {hospitalUnreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#A84F70] text-white shadow-xs">
                        {hospitalUnreadCount} New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#E8F0F8] font-medium truncate max-w-[200px]">
                    {hospitalInfo.name || 'Verified Hospital Workspace'} • {hospitalInfo.role || user?.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => fetchHospitalNotifications()}
                  disabled={hospitalLoading}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Refresh hospital alerts"
                >
                  <RefreshCw className={`w-4 h-4 ${hospitalLoading ? 'animate-spin' : ''}`} />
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

            {/* Category Quick Filter */}
            <div className="px-4 py-2.5 bg-[#FFFCFA] border-b border-[#E9E4E5] flex items-center gap-1 text-xs overflow-x-auto scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setHospitalCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                    hospitalCategory === cat
                      ? 'bg-[#243B5A] text-white shadow-xs'
                      : 'text-[#243B5A]/80 hover:bg-[#F8E8ED]/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Action Bar (Mark All / Clear) */}
            <div className="px-4 py-2 bg-[#F8E8ED]/30 border-b border-[#E9E4E5] flex items-center justify-between text-xs">
              <span className="text-[11px] font-bold text-[#777985]">
                {hospitalNotifications.length} {hospitalNotifications.length === 1 ? 'alert' : 'alerts'}
                {hospitalUnreadCount > 0 && ` (${hospitalUnreadCount} unread)`}
              </span>
              <div className="flex items-center gap-2">
                {hospitalUnreadCount > 0 && (
                  <button
                    onClick={handleHospitalMarkAllRead}
                    className="text-[11px] font-bold text-[#A84F70] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
                {hospitalNotifications.length > 0 && (
                  <button
                    onClick={handleHospitalClearAll}
                    className="text-[11px] font-bold text-[#777985] hover:text-rose-600 transition-colors"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Notifications List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {hospitalNotifications.length > 0 ? (
                hospitalNotifications.map((notif) => {
                  const isUnread = !notif.isRead;
                  const isActing = actionLoadingId === notif.id;

                  return (
                    <div
                      key={notif.id}
                      onClick={() => handleHospitalClick(notif)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer group ${
                        isUnread
                          ? 'bg-white border-[#D58AA0]/50 shadow-xs hover:border-[#D58AA0] hover:shadow-sm'
                          : 'bg-[#FFFCFA] border-[#E9E4E5] opacity-85 hover:opacity-100 hover:border-[#7696B8]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            isUnread ? 'bg-[#F8E8ED]' : 'bg-[#E8F0F8]'
                          }`}
                        >
                          {getHospitalCategoryIcon(notif.category)}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#A84F70]">
                              {notif.category || 'General'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isUnread && (
                                <span className="w-2 h-2 rounded-full bg-[#A84F70] shrink-0" />
                              )}
                              <span className="text-[10px] text-[#777985] shrink-0">
                                {notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            </div>
                          </div>

                          <h4 className="text-xs font-bold text-[#243B5A] mt-0.5 leading-snug group-hover:text-[#A84F70] transition-colors">
                            {notif.title}
                          </h4>

                          <p className="text-[11px] text-[#777985] mt-1 line-clamp-2 leading-relaxed">
                            {notif.message}
                          </p>

                          {/* Action footer */}
                          <div className="mt-2.5 pt-2 border-t border-[#E9E4E5]/60 flex items-center justify-between">
                            <span className="text-[10px] font-bold text-[#243B5A] group-hover:text-[#A84F70] flex items-center gap-1">
                              <span>Open workflow</span>
                              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                            </span>

                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {isUnread && (
                                <button
                                  type="button"
                                  onClick={(e) => handleHospitalMarkRead(notif.id, e)}
                                  disabled={isActing}
                                  className="p-1 rounded-md text-[#777985] hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                                  title="Mark as read"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => handleHospitalDelete(notif.id, e)}
                                disabled={isActing}
                                className="p-1 rounded-md text-[#777985] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete notification"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-16 px-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-[#243B5A]">No Alerts Found</h4>
                  <p className="text-xs text-[#777985] mt-1 max-w-xs mx-auto">
                    {hospitalCategory !== 'All'
                      ? `No ${hospitalCategory.toLowerCase()} alerts in your queue right now.`
                      : 'All hospital clinical activities, appointments and messages are up to date.'}
                  </p>
                </div>
              )}
            </div>

            {/* Footer CTA */}
            <div className="p-4 bg-[#FFFCFA] border-t border-[#E9E4E5] space-y-2">
              <button
                onClick={() => {
                  onClose();
                  onNavigateToResources('hospital-notifications');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2"
              >
                <span>View Full Notification Center</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredNotifs = notifications.filter((n) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'medication') return n.type === 'MEDICATION';
    if (activeFilter === 'appointment') return n.type === 'APPOINTMENT';
    if (activeFilter === 'diet') return n.type === 'DIET';
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead && !n.isActioned).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'MEDICATION':
        return <Pill className="w-4 h-4 text-brand-600" />;
      case 'APPOINTMENT':
        return <Calendar className="w-4 h-4 text-sky-600" />;
      case 'VITALS':
        return <Droplets className="w-4 h-4 text-blue-500" />;
      case 'DIET':
        return <Heart className="w-4 h-4 text-rose-500" />;
      default:
        return <Bell className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-200">

          {/* Header */}
          <div className="p-5 bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white shadow-xs">
                <BellRing className="w-5 h-5 text-[#F8E8ED]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-base font-bold text-white tracking-tight">Maternal Health Alerts</h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#D58AA0] text-white shadow-xs">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#E8F0F8] font-medium">
                  Real-time updates for care schedules & alerts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={fetchNotifications}
                disabled={loading}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Refresh alerts"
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

          {/* Quick Filter Bar */}
          <div className="px-4 py-2.5 bg-[#F8E8ED]/30 border-b border-[#E9E4E5] flex items-center gap-1 text-xs overflow-x-auto">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all whitespace-nowrap ${activeFilter === 'all'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#243B5A] hover:bg-[#F8E8ED]'
                }`}
            >
              All Alerts ({notifications.length})
            </button>
            <button
              onClick={() => setActiveFilter('medication')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap flex items-center gap-1 ${activeFilter === 'medication'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#243B5A] hover:bg-[#F8E8ED]'
                }`}
            >
              <Pill className="w-3 h-3 text-[#D58AA0]" />
              Medications
            </button>
            <button
              onClick={() => setActiveFilter('appointment')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap flex items-center gap-1 ${activeFilter === 'appointment'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#243B5A] hover:bg-[#F8E8ED]'
                }`}
            >
              <Calendar className="w-3 h-3 text-[#7696B8]" />
              Appointments
            </button>
            <button
              onClick={() => setActiveFilter('diet')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all whitespace-nowrap flex items-center gap-1 ${activeFilter === 'diet'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'text-[#243B5A] hover:bg-[#F8E8ED]'
                }`}
            >
              <Heart className="w-3 h-3 text-[#A84F70]" />
              Diet & Water
            </button>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {filteredNotifs.length > 0 ? (
              filteredNotifs.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition-all ${item.isActioned
                    ? 'bg-slate-50 border-slate-200/70 opacity-75'
                    : 'bg-white border-brand-200 shadow-sm hover:border-brand-300'
                    }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                        {getIcon(item.type)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-800 leading-snug">
                            {item.title}
                          </h4>
                          {item.scheduledTime && (
                            <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              {item.scheduledTime}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          {item.message}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-medium">
                      {item.isActioned ? 'Completed' : 'Pending action'}
                    </span>

                    {item.isActioned ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </span>
                    ) : (
                      <button
                        onClick={() => handleAction(item.id)}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-brand-50 hover:bg-brand-100 text-brand-700 transition-colors flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark as Taken / Done</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">All Caught Up!</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  No pending medication or clinic notifications right now. Keep up the wonderful care!
                </p>
              </div>
            )}
          </div>

          {/* Footer CTA */}
          <div className="p-4 bg-[#F8E8ED]/30 border-t border-[#E9E4E5]">
            <button
              onClick={() => {
                onClose();
                onNavigateToResources();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#243B5A] hover:bg-[#1B2E46] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2"
            >
              <span>Open Full Maternal Health & Scans Portal</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
