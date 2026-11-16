import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowRight,
  Trash2,
  CheckSquare,
  Square,
  CheckCircle2,
  X,
  RefreshCw,
  Clock,
  Inbox,
} from 'lucide-react';
import api from '../../services/api';

interface HospitalNotificationsPageProps {
  onNavigate: (tab: string) => void;
}

export const HospitalNotificationsPage: React.FC<HospitalNotificationsPageProps> = ({ onNavigate }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterType, setFilterType] = useState<string>('ALL');

  // Confirmation Modal
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'SINGLE' | 'SELECTED' | 'CLEAR_ALL';
    targetId?: string;
    targetTitle?: string;
    count?: number;
  }>({ isOpen: false, type: 'SINGLE' });

  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 3500);
  };

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 4000);
  };

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getHospitalNotifications();
      const list = res.notifications || [];
      setNotifications(list);
      setSelectedIds((prev) => {
        const next = new Set<string>();
        const validIds = new Set(list.map((n: any) => n.id));
        prev.forEach((id) => {
          if (validIds.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err: any) {
      showError(err?.message || 'Unable to load hospital notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredNotifs = notifications.filter((n) => {
    if (filterType === 'ALL') return true;
    return n.type === filterType;
  });

  const handleSelectAll = () => {
    if (selectedIds.size === filteredNotifs.length && filteredNotifs.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredNotifs.map((n) => n.id)));
    }
  };

  const executeDeleteOne = async (id: string) => {
    try {
      setActionLoading(true);
      await api.deleteHospitalNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showSuccess('Operational alert dismissed.');
    } catch (err: any) {
      showError(err?.message || 'Failed to dismiss notification.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'SINGLE' });
    }
  };

  const executeDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      setActionLoading(true);
      const res = await api.deleteSelectedHospitalNotifications(ids);
      setNotifications((prev) => prev.filter((n) => !selectedIds.has(n.id)));
      setSelectedIds(new Set());
      showSuccess(res.message || `${ids.length} alert(s) dismissed.`);
    } catch (err: any) {
      showError(err?.message || 'Failed to dismiss selected alerts.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'SELECTED' });
    }
  };

  const executeClearAll = async () => {
    try {
      setActionLoading(true);
      await api.clearAllHospitalNotifications();
      setNotifications([]);
      setSelectedIds(new Set());
      showSuccess('All operational alerts cleared.');
    } catch (err: any) {
      showError(err?.message || 'Failed to clear hospital alerts.');
    } finally {
      setActionLoading(false);
      setConfirmModal({ isOpen: false, type: 'CLEAR_ALL' });
    }
  };

  const iconForType = (type: string) => {
    if (type === 'APPOINTMENT') return <Calendar className="w-4 h-4 text-amber-600" />;
    if (type === 'MESSAGE') return <MessageSquare className="w-4 h-4 text-[#243B5A]" />;
    return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Hospital Notifications & Operational Alerts
            </h1>
            {notifications.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E0F2FE] text-[#0F766E] border border-[#0F766E]/20">
                {notifications.length} Active
              </span>
            )}
          </div>
          <p className="text-sm text-[#777985] mt-1">
            Live clinical alerts for pending appointment bookings, unread patient messages, and patient authorizations.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadNotifications}
            disabled={loading || actionLoading}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E9E4E5] text-[#243B5A] text-xs font-bold hover:bg-slate-50 transition-colors flex items-center gap-1.5"
            title="Refresh alerts"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Success / Error Banners */}
      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{success}</span>
          </div>
          <button type="button" onClick={() => setSuccess(null)}>
            <X className="w-4 h-4 text-emerald-700" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)}>
            <X className="w-4 h-4 text-rose-700" />
          </button>
        </div>
      )}

      {/* Control Bar: Filters & Multi-Selection */}
      <div className="bg-white rounded-2xl border border-[#E9E4E5] p-3 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
              filterType === 'ALL'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'bg-slate-50 text-[#555A64] hover:bg-slate-100'
            }`}
          >
            All Alerts ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('APPOINTMENT')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1 ${
              filterType === 'APPOINTMENT'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-50 text-[#555A64] hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Appointments</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterType('MESSAGE')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1 ${
              filterType === 'MESSAGE'
                ? 'bg-[#243B5A] text-white shadow-xs'
                : 'bg-slate-50 text-[#555A64] hover:bg-slate-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Patient Messages</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterType('CONSENT')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 flex items-center gap-1 ${
              filterType === 'CONSENT'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-50 text-[#555A64] hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Authorizations</span>
          </button>
        </div>

        {/* Multi-Select & Clear All Controls */}
        <div className="flex items-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={handleSelectAll}
            className="flex items-center gap-1.5 font-bold text-[#243B5A] hover:text-[#0F766E] transition-colors"
          >
            {filteredNotifs.length > 0 && selectedIds.size === filteredNotifs.length ? (
              <CheckSquare className="w-4 h-4 text-[#0F766E]" />
            ) : (
              <Square className="w-4 h-4 text-slate-300" />
            )}
            <span>Select All</span>
          </button>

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
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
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
                  count: notifications.length,
                })
              }
              disabled={actionLoading}
              className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-[#555A64] font-semibold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-16 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#777985]">Loading operational alerts...</p>
        </div>
      ) : filteredNotifs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-14 text-center space-y-3 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#E0F2FE] text-[#0F766E] flex items-center justify-center mx-auto shadow-xs">
            <Inbox className="w-7 h-7" />
          </div>
          <h3 className="font-serif text-xl font-bold text-[#243B5A]">All Caught Up</h3>
          <p className="text-sm text-[#777985] max-w-sm mx-auto">
            No active operational alerts or pending requests in this category. New requests will appear here in real time.
          </p>
          {filterType !== 'ALL' && (
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
            >
              Show All Alerts
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifs.map((n) => {
            const isSelected = selectedIds.has(n.id);

            return (
              <div
                key={n.id}
                className={`bg-white rounded-2xl border transition-all p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                  isSelected ? 'border-[#0F766E] ring-1 ring-[#0F766E]/40 bg-[#E0F2FE]/20' : 'border-[#E9E4E5]'
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  {/* Selection Checkbox */}
                  <button
                    type="button"
                    onClick={() => handleToggleSelect(n.id)}
                    className="mt-1 text-slate-400 hover:text-[#0F766E] shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#0F766E]" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-300" />
                    )}
                  </button>

                  <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E9E4E5] flex items-center justify-center shrink-0 mt-0.5">
                    {iconForType(n.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-sm text-[#243B5A]">{n.title}</h3>
                      <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        {n.type}
                      </span>
                    </div>
                    <p className="text-xs text-[#555A64] mt-1 leading-relaxed whitespace-pre-wrap">{n.message}</p>
                    {n.timestamp && (
                      <p className="text-[10px] text-[#777985] mt-1.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(n.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions: Open and Delete */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {n.targetTab && (
                    <button
                      type="button"
                      onClick={() => onNavigate(n.targetTab as string)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#F8FAFC] transition-colors shadow-2xs"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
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
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Dismiss alert"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#243B5A]/60 backdrop-blur-xs animate-fade-in font-sans">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-[#E9E4E5] space-y-4 animate-scale-up">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base text-[#243B5A]">
                {confirmModal.type === 'SINGLE'
                  ? 'Dismiss Alert?'
                  : confirmModal.type === 'SELECTED'
                  ? `Dismiss ${confirmModal.count} Alerts?`
                  : 'Clear All Operational Alerts?'}
              </h3>
              <p className="text-xs text-[#777985] leading-relaxed">
                {confirmModal.type === 'SINGLE'
                  ? `Are you sure you want to dismiss "${confirmModal.targetTitle || 'this alert'}"? The underlying appointment or patient communication will remain safe.`
                  : confirmModal.type === 'SELECTED'
                  ? `Are you sure you want to dismiss the ${confirmModal.count} selected alerts from this list?`
                  : 'Are you sure you want to clear all active operational alerts? All patient records, appointments, and messages remain completely untouched.'}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, type: 'SINGLE' })}
                disabled={actionLoading}
                className="flex-1 py-2 px-3 rounded-xl border border-[#E9E4E5] text-[#243B5A] hover:bg-slate-50 font-bold text-xs transition-colors"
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
                <span>Dismiss</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
