import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Building2, CheckCircle2, Save, ShieldCheck } from 'lucide-react';

export const HospitalProfilePage: React.FC = () => {
  const [hospital, setHospital] = useState<any | null>(null);
  const [staff, setStaff] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    facilityType: 'HOSPITAL',
    registrationNumber: '',
    email: '',
    phone: '',
    emergencyPhone: '',
    city: '',
    location: '',
    specialties: '',
    websiteUrl: '',
  });

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.getHospitalProfile();
        setHospital(res.hospital);
        setStaff(res.staff);
        if (res.hospital) {
          setForm({
            name: res.hospital.name || '',
            facilityType: res.hospital.facilityType || 'HOSPITAL',
            registrationNumber: res.hospital.registrationNumber || '',
            email: res.hospital.email || '',
            phone: res.hospital.phone || '',
            emergencyPhone: res.hospital.emergencyPhone || '',
            city: res.hospital.city || '',
            location: res.hospital.location || '',
            specialties: res.hospital.specialties || '',
            websiteUrl: res.hospital.websiteUrl || '',
          });
        }
      } catch (err: any) {
        setStatusMsg(err?.message || 'Failed to load hospital profile.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setStatusMsg(null);
      const res = await api.updateHospitalProfile(form);
      setHospital(res.hospital);
      setStatusMsg('Hospital profile updated successfully.');
    } catch (err: any) {
      setStatusMsg(err?.message || 'Unable to update hospital profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-3xl bg-white border border-[#E9E4E5] text-center text-xs text-[#777985]">
        Loading hospital profile...
      </div>
    );
  }

  const isVerified = Boolean(hospital?.isVerified) || hospital?.verificationStatus === 'VERIFIED';

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#243B5A] via-[#1B2E46] to-[#A84F70] text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
            <Building2 className="w-3.5 h-3.5 text-[#F8E8ED]" />
            <span>Hospital Profile & Verification</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">{hospital?.name || 'Hospital Profile'}</h1>
          <p className="text-xs text-[#E8F0F8] mt-1">
            Staff Role: <strong>{staff?.staffRole || 'HOSPITAL_ADMIN'}</strong>
          </p>
        </div>
        <div
          className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 border ${
            isVerified
              ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
              : 'bg-amber-500/20 border-amber-300/40 text-amber-100'
          }`}
        >
          {isVerified ? <CheckCircle2 className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
          <span>{isVerified ? 'Platform Verified' : 'Verification Pending'}</span>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-xs space-y-5"
      >
        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Hospital Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Registration / License Number</label>
            <input
              type="text"
              value={form.registrationNumber}
              onChange={(e) => setForm((p) => ({ ...p, registrationNumber: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Facility Type</label>
            <select
              value={form.facilityType}
              onChange={(e) => setForm((p) => ({ ...p, facilityType: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs bg-white focus:outline-none focus:border-[#A84F70]"
            >
              <option value="HOSPITAL">Maternity Hospital</option>
              <option value="CLINIC">Prenatal Clinic</option>
              <option value="BIRTHING_CENTER">Birthing Center</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Official Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Primary Phone *</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">24x7 Obstetric Emergency Phone</label>
            <input
              type="text"
              value={form.emergencyPhone}
              onChange={(e) => setForm((p) => ({ ...p, emergencyPhone: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">City *</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Address / Location *</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-[#243B5A] mb-1">Maternity Specialties</label>
            <input
              type="text"
              value={form.specialties}
              onChange={(e) => setForm((p) => ({ ...p, specialties: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E9E4E5] text-xs focus:outline-none focus:border-[#A84F70]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-60 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Hospital Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

