import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import api from '../../services/api';

interface HospitalNotificationsPageProps {
  onNavigate: (tab: string) => void;
}

export const HospitalNotificationsPage: React.FC<HospitalNotificationsPageProps> = ({ onNavigate }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getHospitalNotifications();
        setNotifications(res.notifications || []);
      } catch (err: any) {
        setError(err?.message || 'Unable to load hospital notifications.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const iconForType = (type: string) => {
    if (type === 'APPOINTMENT') return <Calendar className="w-4 h-4 text-amber-600" />;
    if (type === 'MESSAGE') return <MessageSquare className="w-4 h-4 text-[#243B5A]" />;
    return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
          Notifications
        </h1>
        <p className="text-sm text-[#777985] mt-1">
          Live operational alerts for pending appointment bookings, unread patient messages, and new patient authorizations.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
          <p className="text-sm text-[#777985]">Loading alerts...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Bell className="w-10 h-10 text-[#7696B8] mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">All Caught Up</h3>
          <p className="text-sm text-[#777985] mt-1">No pending bookings or unread patient alerts right now.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-center shrink-0 mt-0.5">
                  {iconForType(n.type)}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#243B5A]">{n.title}</h3>
                  <p className="text-xs text-[#777985] mt-0.5">{n.message}</p>
                </div>
              </div>
              {n.targetTab && (
                <button
                  type="button"
                  onClick={() => onNavigate(n.targetTab as string)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#243B5A] hover:bg-[#FFFCFA] shrink-0"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
