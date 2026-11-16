import React, { useEffect, useState } from 'react';
import {
  Stethoscope,
  UserPlus,
  Mail,
  Phone,
  Clock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Edit3,
  Power,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const STAFF_ROLES = ['ALL', 'DOCTOR', 'NURSE', 'NUTRITIONIST', 'RECEPTIONIST', 'HOSPITAL_ADMIN'] as const;

const ROLE_BADGE: Record<string, string> = {
  HOSPITAL_ADMIN: 'bg-[#E8F0F8] text-[#243B5A] border-[#7696B8]/40',
  DOCTOR: 'bg-teal-50 text-teal-800 border-teal-200',
  NURSE: 'bg-[#F8E8ED] text-[#A84F70] border-[#D58AA0]/40',
  NUTRITIONIST: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RECEPTIONIST: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const HospitalStaffPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'HOSPITAL_ADMIN' || user?.role === 'ADMIN';

  const [staff, setStaff] = useState<any[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: 'Password123!',
    staffRole: 'DOCTOR',
    department: 'Obstetrics & Gynecology',
    specialization: '',
    qualifications: '',
    experienceYears: '' as any,
    licenseNumber: '',
    phone: '',
    availability: 'Mon-Sat, 09:00 AM - 05:00 PM',
    consultationDays: 'Monday - Saturday',
    consultationTimings: '09:00 AM - 05:00 PM',
    consultationFee: '₹800',
    languages: 'English, Hindi',
    photoUrl: '',
  });

  const loadStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHospitalStaff(roleFilter);
      setStaff(res.staff || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load hospital staff.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [roleFilter]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createHospitalStaff({
        ...form,
        experienceYears: form.experienceYears ? Number(form.experienceYears) : undefined,
      });
      setShowAddModal(false);
      setForm({
        fullName: '',
        email: '',
        password: 'Password123!',
        staffRole: 'DOCTOR',
        department: 'Obstetrics & Gynecology',
        specialization: '',
        qualifications: '',
        experienceYears: '' as any,
        licenseNumber: '',
        phone: '',
        availability: 'Mon-Sat, 09:00 AM - 05:00 PM',
        consultationDays: 'Monday - Saturday',
        consultationTimings: '09:00 AM - 05:00 PM',
        consultationFee: '₹800',
        languages: 'English, Hindi',
        photoUrl: '',
      });
      await loadStaff();
    } catch (err: any) {
      setError(err?.message || 'Failed to add staff member.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateHospitalStaff(editTarget.id, {
        fullName: editTarget.fullName,
        staffRole: editTarget.staffRole,
        department: editTarget.department,
        specialization: editTarget.specialization,
        qualifications: editTarget.qualifications,
        experienceYears: editTarget.experienceYears ? Number(editTarget.experienceYears) : undefined,
        licenseNumber: editTarget.licenseNumber,
        phone: editTarget.phone,
        availability: editTarget.availability,
        consultationDays: editTarget.consultationDays,
        consultationTimings: editTarget.consultationTimings,
        consultationFee: editTarget.consultationFee,
        languages: editTarget.languages,
        photoUrl: editTarget.photoUrl,
      });
      setEditTarget(null);
      await loadStaff();
    } catch (err: any) {
      setError(err?.message || 'Failed to update staff member.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member: any) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateHospitalStaff(member.id, { isActive: !member.isActive });
      await loadStaff();
    } catch (err: any) {
      setError(err?.message || 'Failed to update staff status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-playfair text-2xl sm:text-3xl font-bold text-[#243B5A]">
              Doctors & Staff
            </h1>
            <p className="text-sm text-[#777985] mt-1">
              Manage obstetricians, nurses, nutritionists, and receptionists with role-based access.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] transition-colors shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Doctor / Staff</span>
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {STAFF_ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                roleFilter === role
                  ? 'bg-[#243B5A] text-white border-[#243B5A]'
                  : 'bg-[#FFFCFA] text-[#777985] border-[#E9E4E5] hover:text-[#243B5A]'
              }`}
            >
              {role.replace('_', ' ')}
            </button>
          ))}
        </div>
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
          <p className="text-sm text-[#777985]">Loading clinical team...</p>
        </div>
      ) : staff.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Stethoscope className="w-10 h-10 text-teal-600 mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Staff Found</h3>
          <p className="text-sm text-[#777985] mt-1">Add doctors, nurses, and care coordinators to your roster.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {staff.map((member) => (
            <div
              key={member.id}
              className={`bg-white rounded-2xl border p-5 shadow-2xs space-y-3 ${
                member.isActive ? 'border-[#E9E4E5]' : 'border-rose-200 bg-rose-50/20 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-base text-[#243B5A]">{member.fullName}</h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                        ROLE_BADGE[member.staffRole] || 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {member.staffRole.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#777985] mt-0.5">
                    {member.department || 'Maternal Care'}
                    {member.specialization ? ` • ${member.specialization}` : ''}
                  </p>
                  {member.qualifications && (
                    <p className="text-[11px] text-[#A84F70] font-semibold mt-0.5">
                      {member.qualifications} {member.experienceYears ? `• ${member.experienceYears} Years Exp` : ''}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditTarget({ ...member })}
                      className="p-1.5 rounded-lg border border-[#E9E4E5] text-[#243B5A] hover:bg-[#FFFCFA]"
                      title="Edit staff member"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => toggleActive(member)}
                      className={`p-1.5 rounded-lg border ${
                        member.isActive
                          ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                      }`}
                      title={member.isActive ? 'Deactivate' : 'Activate'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#777985] pt-1 border-t border-[#E9E4E5]/70">
                {member.email && (
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" /> {member.email}
                  </span>
                )}
                {member.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 shrink-0" /> {member.phone}
                  </span>
                )}
                {member.licenseNumber && (
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" /> Reg: {member.licenseNumber}
                  </span>
                )}
                {member.availability && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" /> {member.availability}
                  </span>
                )}
                {member.consultationFee && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#243B5A]">
                    Fee: {member.consultationFee}
                  </span>
                )}
                {member.languages && (
                  <span className="inline-flex items-center gap-1.5 truncate">
                    Lang: {member.languages}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Onboard Doctor / Staff</h2>
            <form onSubmit={handleAddSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Dr. Meera Iyer"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Role</label>
                  <select
                    value={form.staffRole}
                    onChange={(e) => setForm({ ...form, staffRole: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="DOCTOR">Doctor</option>
                    <option value="NURSE">Nurse</option>
                    <option value="NUTRITIONIST">Nutritionist</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="HOSPITAL_ADMIN">Hospital Admin</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Work Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="meera.iyer@hospital.org"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Initial Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Department</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Specialization</label>
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    placeholder="High-Risk Obstetrics"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">License / Reg #</label>
                  <input
                    type="text"
                    value={form.licenseNumber}
                    onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                    placeholder="KMC-84920"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98450 12345"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Qualifications</label>
                  <input
                    type="text"
                    value={form.qualifications}
                    onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                    placeholder="MBBS, MD (OB/GYN)"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    placeholder="12"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Days</label>
                  <input
                    type="text"
                    value={form.consultationDays}
                    onChange={(e) => setForm({ ...form, consultationDays: e.target.value })}
                    placeholder="Monday - Friday"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Timings</label>
                  <input
                    type="text"
                    value={form.consultationTimings}
                    onChange={(e) => setForm({ ...form, consultationTimings: e.target.value })}
                    placeholder="09:00 AM - 04:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Fee</label>
                  <input
                    type="text"
                    value={form.consultationFee}
                    onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                    placeholder="₹850"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Languages Spoken</label>
                  <input
                    type="text"
                    value={form.languages}
                    onChange={(e) => setForm({ ...form, languages: e.target.value })}
                    placeholder="English, Hindi, Kannada"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Overall Availability Note</label>
                <input
                  type="text"
                  value={form.availability}
                  onChange={(e) => setForm({ ...form, availability: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Onboarding...' : 'Create Staff Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-playfair text-xl font-bold text-[#243B5A]">Edit Staff Member</h2>
            <form onSubmit={handleEditSubmit} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editTarget.fullName}
                  onChange={(e) => setEditTarget({ ...editTarget, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Role</label>
                  <select
                    value={editTarget.staffRole}
                    onChange={(e) => setEditTarget({ ...editTarget, staffRole: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  >
                    <option value="DOCTOR">Doctor</option>
                    <option value="NURSE">Nurse</option>
                    <option value="NUTRITIONIST">Nutritionist</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="HOSPITAL_ADMIN">Hospital Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Department</label>
                  <input
                    type="text"
                    value={editTarget.department || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Specialization</label>
                  <input
                    type="text"
                    value={editTarget.specialization || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, specialization: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">License / Reg #</label>
                  <input
                    type="text"
                    value={editTarget.licenseNumber || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, licenseNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Qualifications</label>
                  <input
                    type="text"
                    value={editTarget.qualifications || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, qualifications: e.target.value })}
                    placeholder="MBBS, MD (OB/GYN)"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={editTarget.experienceYears ?? ''}
                    onChange={(e) => setEditTarget({ ...editTarget, experienceYears: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Days</label>
                  <input
                    type="text"
                    value={editTarget.consultationDays || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, consultationDays: e.target.value })}
                    placeholder="Monday - Friday"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Timings</label>
                  <input
                    type="text"
                    value={editTarget.consultationTimings || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, consultationTimings: e.target.value })}
                    placeholder="09:00 AM - 04:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Consultation Fee</label>
                  <input
                    type="text"
                    value={editTarget.consultationFee || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, consultationFee: e.target.value })}
                    placeholder="₹850"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#243B5A] mb-1">Languages Spoken</label>
                  <input
                    type="text"
                    value={editTarget.languages || ''}
                    onChange={(e) => setEditTarget({ ...editTarget, languages: e.target.value })}
                    placeholder="English, Hindi"
                    className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#243B5A] mb-1">Availability Note</label>
                <input
                  type="text"
                  value={editTarget.availability || ''}
                  onChange={(e) => setEditTarget({ ...editTarget, availability: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#777985]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

