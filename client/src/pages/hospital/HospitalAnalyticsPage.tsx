import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Users,
  Calendar,
  Pill,
  Utensils,
  FileText,
  Stethoscope,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import api from '../../services/api';

export const HospitalAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.getHospitalAnalytics();
        setData(res);
      } catch (err: any) {
        setError(err?.message || 'Unable to load hospital analytics.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-12 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#243B5A] mx-auto mb-3" />
        <p className="text-sm text-[#777985]">Computing clinical KPIs...</p>
      </div>
    );
  }

  const appt = data?.appointmentBreakdown || {};
  const tri = data?.trimesterBreakdown || {};

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-teal-700 mb-1">
          <BarChart3 className="w-4 h-4" />
          <span>Live Maternal Care Telemetry</span>
        </div>
        <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
          Reports & Analytics
        </h1>
        <p className="text-sm text-[#777985] mt-1">
          Real-time metrics across authorized patients, antenatal appointments, active prescriptions, and nutrition plans.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Authorized Patients', value: data?.authorizedPatients ?? 0, icon: Users },
          { label: 'Active Staff', value: data?.activeStaff ?? 0, icon: Stethoscope },
          { label: 'Active Medications', value: data?.activeMedicationPlans ?? 0, icon: Pill },
          { label: 'Active Diet Plans', value: data?.activeDietPlans ?? 0, icon: Utensils },
          { label: 'Clinical Notes', value: data?.clinicalNotesCount ?? 0, icon: FileText },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-2xl border border-[#E9E4E5] p-5 shadow-2xs">
              <div className="flex items-center justify-between text-[#777985] text-xs font-semibold">
                <span>{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#A84F70]" />
              </div>
              <p className="text-2xl font-bold text-[#243B5A] mt-2">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-3">
          <h2 className="font-playfair text-lg font-bold text-[#243B5A] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#243B5A]" /> Appointment Pipeline Breakdown
          </h2>
          {[
            { label: 'Pending Confirmation', val: appt.pending ?? 0, color: 'bg-amber-500' },
            { label: 'Confirmed Visits', val: appt.confirmed ?? 0, color: 'bg-emerald-500' },
            { label: 'Rescheduled Visits', val: appt.rescheduled ?? 0, color: 'bg-sky-500' },
            { label: 'Completed Visits', val: appt.completed ?? 0, color: 'bg-teal-600' },
            { label: 'Cancelled', val: appt.cancelled ?? 0, color: 'bg-rose-500' },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between text-xs py-2 border-b border-[#E9E4E5]/60 last:border-none">
              <span className="flex items-center gap-2 font-medium text-[#243B5A]">
                <span className={`w-2.5 h-2.5 rounded-full ${row.color}`} />
                {row.label}
              </span>
              <span className="font-bold text-[#243B5A]">{row.val}</span>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-xs space-y-3">
          <h2 className="font-playfair text-lg font-bold text-[#243B5A] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#A84F70]" /> Patient Trimester Distribution
          </h2>
          {[
            { label: 'First Trimester (Weeks 1-12)', val: tri.firstTrimester ?? 0 },
            { label: 'Second Trimester (Weeks 13-27)', val: tri.secondTrimester ?? 0 },
            { label: 'Third Trimester (Weeks 28-40+)', val: tri.thirdTrimester ?? 0 },
            { label: 'Timeline Restricted / Unspecified', val: tri.unspecified ?? 0 },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between text-xs py-2 border-b border-[#E9E4E5]/60 last:border-none">
              <span className="font-medium text-[#243B5A]">{row.label}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70] font-bold">{row.val}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

