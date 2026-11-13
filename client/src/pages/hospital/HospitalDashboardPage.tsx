import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import {
  Activity,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  Users,
  Utensils,
} from 'lucide-react';

interface HospitalDashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const HospitalDashboardPage: React.FC<HospitalDashboardPageProps> = ({
  onNavigate,
}) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.getHospitalDashboard();
        setData(res);
      } catch (err: any) {
        setError(err?.message || 'Unable to load hospital dashboard.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#777985]">
        Loading hospital operations dashboard...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 rounded-3xl bg-white border border-rose-200 text-center space-y-2">
        <p className="text-sm font-bold text-rose-700">{error || 'Hospital dashboard unavailable.'}</p>
      </div>
    );
  }

  const { hospital, staff, stats } = data;
  const isVerified = Boolean(hospital?.isVerified) || hospital?.verificationStatus === 'VERIFIED';

  const statCards = [
    { label: 'Authorized Patients', value: stats.authorizedPatients, icon: Users, tab: 'hospital-patients' },
    { label: "Today's Appointments", value: stats.todaysAppointments, icon: Calendar, tab: 'hospital-appointments' },
    { label: 'Pending Requests', value: stats.pendingAppointments, icon: Clock, tab: 'hospital-appointments' },
    { label: 'Confirmed Bookings', value: stats.confirmedAppointments, icon: CheckCircle2, tab: 'hospital-appointments' },
    { label: 'Active Medication Plans', value: stats.activeMedicationPlans, icon: Activity, tab: 'hospital-medications' },
    { label: 'Active Diet Plans', value: stats.activeDietPlans, icon: Utensils, tab: 'hospital-diet-plans' },
    { label: 'Unread Patient Messages', value: stats.unreadMessages, icon: Send, tab: 'hospital-communication' },
    { label: 'Active Doctors & Staff', value: stats.staffCount, icon: ShieldCheck, tab: 'hospital-staff' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md mb-3">
              <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
              <span>Hospital Portal • {staff?.staffRole || 'HOSPITAL_ADMIN'}</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
              {hospital?.name}
            </h1>
            <p className="mt-1.5 text-sm text-[#E8F0F8]">
              {hospital?.location}, {hospital?.city} • Registration:{' '}
              <strong>{hospital?.registrationNumber || 'Pending Update'}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                isVerified
                  ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                  : 'bg-amber-500/20 border-amber-300/40 text-amber-100'
              }`}
            >
              {isVerified ? 'Verified Facility' : 'Pending Platform Verification'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('hospital-profile')}
              className="px-4 py-2 rounded-xl bg-white text-[#243B5A] font-bold text-xs hover:bg-[#F8E8ED] transition-all"
            >
              Manage Hospital Profile
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="p-5 rounded-2xl bg-white border border-[#E9E4E5] hover:border-[#D58AA0] shadow-xs text-left transition-all"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-[#777985] uppercase">{card.label}</span>
                <div className="w-8 h-8 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-[#243B5A]">{card.value}</div>
            </button>
          );
        })}
      </div>

      <div className="p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8F0F8] text-[#243B5A] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#243B5A]">Hospital–Patient Coordination</h2>
            <p className="text-xs text-[#777985] mt-0.5">
              All clinical statistics are queried live from your isolated hospital workspace. Only patients who authorize access or book appointments with {hospital?.name} appear here.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('hospital-services')}
          className="px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] shrink-0"
        >
          Configure Maternity Services
        </button>
      </div>
    </div>
  );
};

