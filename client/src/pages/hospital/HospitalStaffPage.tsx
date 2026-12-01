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
  Calendar,
  CheckCircle,
  Plus,
  Trash2,
  Sliders,
  X,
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

  // Doctor Availability & Auto-Approval Schedule State
  const [scheduleDoctor, setScheduleDoctor] = useState<any | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [scheduleSuccess, setScheduleSuccess] = useState<string | null>(null);
  const [scheduleForm, setScheduleForm] = useState<any>({
    isActive: true,
    workingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    dailyStartTime: '09:00 AM',
    dailyEndTime: '05:00 PM',
    workingSessions: [
      { name: 'Morning Session', startTime: '09:00 AM', endTime: '01:00 PM' },
      { name: 'Afternoon Session', startTime: '02:00 PM', endTime: '05:00 PM' },
    ],
    breakTimings: [{ label: 'Lunch Break', startTime: '01:00 PM', endTime: '02:00 PM' }],
    weeklyOffDays: ['SUNDAY'],
    plannedLeaveDates: [],
    emergencyLeaveDates: [],
    temporaryUnavailablePeriods: [],
    consultationDuration: 30,
    bufferTime: 5,
    maxDailyAppointments: 20,
    maxAppointmentsPerPeriod: 3,
    supportedConsultationTypes: [
      'ANTENATAL_CHECKUP',
      'ROUTINE_CONSULTATION',
      'HIGH_RISK_OBSTETRICS',
      'FETAL_SCAN',
      'POSTNATAL_CARE',
      'EMERGENCY',
    ],
  });

  // Leave & Block Slot inputs
  const [newLeaveDate, setNewLeaveDate] = useState('');
  const [newLeaveIsEmergency, setNewLeaveIsEmergency] = useState(false);
  const [newLeaveReason, setNewLeaveReason] = useState('');
  const [newBlockDate, setNewBlockDate] = useState('');
  const [newBlockStartTime, setNewBlockStartTime] = useState('02:00 PM');
  const [newBlockEndTime, setNewBlockEndTime] = useState('03:00 PM');
  const [newBlockReason, setNewBlockReason] = useState('');

  const openScheduleModal = async (doc: any) => {
    setScheduleDoctor(doc);
    setLoadingSchedule(true);
    setScheduleSuccess(null);
    setError(null);
    try {
      const res = await api.getDoctorSchedule(doc.id);
      setScheduleForm({
        isActive: res.isActive !== undefined ? res.isActive : true,
        workingDays: res.workingDays || ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
        dailyStartTime: res.dailyStartTime || '09:00 AM',
        dailyEndTime: res.dailyEndTime || '05:00 PM',
        workingSessions: res.workingSessions || [
          { name: 'Morning Session', startTime: '09:00 AM', endTime: '01:00 PM' },
          { name: 'Afternoon Session', startTime: '02:00 PM', endTime: '05:00 PM' },
        ],
        breakTimings: res.breakTimings || [{ label: 'Lunch Break', startTime: '01:00 PM', endTime: '02:00 PM' }],
        weeklyOffDays: res.weeklyOffDays || ['SUNDAY'],
        plannedLeaveDates: res.plannedLeaveDates || [],
        emergencyLeaveDates: res.emergencyLeaveDates || [],
        temporaryUnavailablePeriods: res.temporaryUnavailablePeriods || [],
        consultationDuration: res.consultationDuration || 30,
        bufferTime: res.bufferTime || 5,
        maxDailyAppointments: res.maxDailyAppointments || 20,
        maxAppointmentsPerPeriod: res.maxAppointmentsPerPeriod || 3,
        supportedConsultationTypes: res.supportedConsultationTypes || [
          'ANTENATAL_CHECKUP',
          'ROUTINE_CONSULTATION',
          'HIGH_RISK_OBSTETRICS',
          'FETAL_SCAN',
          'POSTNATAL_CARE',
          'EMERGENCY',
        ],
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to load doctor schedule.');
    } finally {
      setLoadingSchedule(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDoctor) return;
    setSaving(true);
    setError(null);
    setScheduleSuccess(null);
    try {
      await api.updateDoctorSchedule(scheduleDoctor.id, scheduleForm);
      setScheduleSuccess(`Availability & Auto-Approval rules updated for Dr. ${scheduleDoctor.fullName}.`);
      await loadStaff();
    } catch (err: any) {
      setError(err?.message || 'Failed to save doctor schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddLeave = async () => {
    if (!scheduleDoctor || !newLeaveDate) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.addDoctorLeave(scheduleDoctor.id, {
        date: newLeaveDate,
        isEmergency: newLeaveIsEmergency,
        reason: newLeaveReason || (newLeaveIsEmergency ? 'Emergency leave' : 'Planned leave'),
      });
      setScheduleForm((prev: any) => ({
        ...prev,
        plannedLeaveDates: res.schedule?.plannedLeaveDates || prev.plannedLeaveDates,
        emergencyLeaveDates: res.schedule?.emergencyLeaveDates || prev.emergencyLeaveDates,
      }));
      setNewLeaveDate('');
      setNewLeaveReason('');
      setNewLeaveIsEmergency(false);
      setScheduleSuccess('Leave registered successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to add doctor leave.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBlockSlot = async () => {
    if (!scheduleDoctor || !newBlockDate || !newBlockStartTime || !newBlockEndTime) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api.blockDoctorSlot(scheduleDoctor.id, {
        date: newBlockDate,
        startTime: newBlockStartTime,
        endTime: newBlockEndTime,
        reason: newBlockReason || 'Doctor unavailable',
      });
      setScheduleForm((prev: any) => ({
        ...prev,
        temporaryUnavailablePeriods: res.schedule?.temporaryUnavailablePeriods || prev.temporaryUnavailablePeriods,
      }));
      setNewBlockDate('');
      setNewBlockReason('');
      setScheduleSuccess('Unavailable slot period blocked.');
    } catch (err: any) {
      setError(err?.message || 'Failed to block doctor slot.');
    } finally {
      setSaving(false);
    }
  };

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
            <p className="text-sm text-[#525666] mt-1">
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
                  : 'bg-[#FFFCFA] text-[#525666] border-[#E9E4E5] hover:text-[#243B5A]'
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
          <p className="text-sm text-[#525666]">Loading clinical team...</p>
        </div>
      ) : staff.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E9E4E5] p-10 text-center">
          <Stethoscope className="w-10 h-10 text-teal-600 mx-auto mb-3" />
          <h3 className="font-playfair text-xl font-bold text-[#243B5A]">No Staff Found</h3>
          <p className="text-sm text-[#525666] mt-1">Add doctors, nurses, and care coordinators to your roster.</p>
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
                  <p className="text-xs font-medium text-[#525666] mt-0.5">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#525666] pt-1 border-t border-[#E9E4E5]/70">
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

              {member.staffRole === 'DOCTOR' && (
                <div className="pt-2.5 flex items-center justify-between gap-2 border-t border-[#E9E4E5]/70">
                  <span className="text-[11px] font-medium text-teal-800 bg-teal-50/90 px-2.5 py-1 rounded-lg border border-teal-200/70">
                    ⚡ Auto-Approval Configured
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openScheduleModal(member)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors shadow-2xs"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Configure Schedule</span>
                    </button>
                  )}
                </div>
              )}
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
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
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
                  className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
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

      {/* Doctor Schedule & Availability Management Modal */}
      {scheduleDoctor && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] max-w-3xl w-full p-6 sm:p-7 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#E9E4E5] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-playfair text-xl sm:text-2xl font-bold text-[#243B5A]">
                    Doctor Availability & Auto-Approval Schedule
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                    Engine v2.0
                  </span>
                </div>
                <p className="text-xs text-[#525666] mt-1">
                  Configure working sessions, breaks, leaves, and capacities for <strong className="text-[#243B5A]">{scheduleDoctor.fullName}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleDoctor(null)}
                className="p-1.5 rounded-xl border border-[#E9E4E5] text-[#525666] hover:text-[#243B5A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {scheduleSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{scheduleSuccess}</span>
              </div>
            )}

            {loadingSchedule ? (
              <div className="py-12 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-teal-700 mx-auto mb-2" />
                <p className="text-xs text-[#525666]">Loading doctor availability profile...</p>
              </div>
            ) : (
              <form onSubmit={handleSaveSchedule} className="space-y-5 text-xs">
                {/* 1. Status & Basic Settings */}
                <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-[#243B5A]">Doctor Status & Daily Hours</h4>
                      <p className="text-[#525666] text-[11px]">Controls whether doctor is active and daily working boundary.</p>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <span className="font-bold text-[11px] text-[#243B5A]">Active for Bookings:</span>
                      <input
                        type="checkbox"
                        checked={scheduleForm.isActive}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, isActive: e.target.checked })}
                        className="w-4 h-4 text-teal-600 rounded"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Daily Start</label>
                      <input
                        type="text"
                        value={scheduleForm.dailyStartTime}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, dailyStartTime: e.target.value })}
                        placeholder="09:00 AM"
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Daily End</label>
                      <input
                        type="text"
                        value={scheduleForm.dailyEndTime}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, dailyEndTime: e.target.value })}
                        placeholder="05:00 PM"
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Slot Duration (min)</label>
                      <input
                        type="number"
                        value={scheduleForm.consultationDuration}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, consultationDuration: parseInt(e.target.value) || 30 })}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Buffer Time (min)</label>
                      <input
                        type="number"
                        value={scheduleForm.bufferTime}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, bufferTime: parseInt(e.target.value) || 5 })}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Max Daily Appointments</label>
                      <input
                        type="number"
                        value={scheduleForm.maxDailyAppointments}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, maxDailyAppointments: parseInt(e.target.value) || 20 })}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#243B5A] mb-1">Max Appointments Per Period</label>
                      <input
                        type="number"
                        value={scheduleForm.maxAppointmentsPerPeriod}
                        onChange={(e) => setScheduleForm({ ...scheduleForm, maxAppointmentsPerPeriod: parseInt(e.target.value) || 3 })}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Working Days */}
                <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-2">
                  <h4 className="font-bold text-sm text-[#243B5A]">Working Days</h4>
                  <p className="text-[#525666] text-[11px]">Select active consultation days for this doctor.</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map((day) => {
                      const isWorking = scheduleForm.workingDays?.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const cur = scheduleForm.workingDays || [];
                            const next = isWorking ? cur.filter((d: string) => d !== day) : [...cur, day];
                            setScheduleForm({ ...scheduleForm, workingDays: next });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            isWorking
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-[#525666] border-[#E9E4E5] hover:border-teal-700'
                          }`}
                        >
                          {day.substring(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Working Sessions & Breaks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Sessions */}
                  <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-[#243B5A]">Working Sessions</h4>
                      <button
                        type="button"
                        onClick={() => {
                          const cur = scheduleForm.workingSessions || [];
                          setScheduleForm({
                            ...scheduleForm,
                            workingSessions: [...cur, { name: `Session ${cur.length + 1}`, startTime: '09:00 AM', endTime: '01:00 PM' }],
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-800"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                    {scheduleForm.workingSessions?.map((sess: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[#E9E4E5]">
                        <input
                          type="text"
                          value={sess.name}
                          onChange={(e) => {
                            const cur = [...scheduleForm.workingSessions];
                            cur[idx].name = e.target.value;
                            setScheduleForm({ ...scheduleForm, workingSessions: cur });
                          }}
                          placeholder="Session Name"
                          className="w-1/3 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <input
                          type="text"
                          value={sess.startTime}
                          onChange={(e) => {
                            const cur = [...scheduleForm.workingSessions];
                            cur[idx].startTime = e.target.value;
                            setScheduleForm({ ...scheduleForm, workingSessions: cur });
                          }}
                          placeholder="09:00 AM"
                          className="w-1/4 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <span className="text-[#525666]">-</span>
                        <input
                          type="text"
                          value={sess.endTime}
                          onChange={(e) => {
                            const cur = [...scheduleForm.workingSessions];
                            cur[idx].endTime = e.target.value;
                            setScheduleForm({ ...scheduleForm, workingSessions: cur });
                          }}
                          placeholder="01:00 PM"
                          className="w-1/4 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const cur = scheduleForm.workingSessions.filter((_: any, i: number) => i !== idx);
                            setScheduleForm({ ...scheduleForm, workingSessions: cur });
                          }}
                          className="p-1 text-rose-800 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Breaks */}
                  <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-[#243B5A]">Break Timings</h4>
                      <button
                        type="button"
                        onClick={() => {
                          const cur = scheduleForm.breakTimings || [];
                          setScheduleForm({
                            ...scheduleForm,
                            breakTimings: [...cur, { label: 'Tea Break', startTime: '04:00 PM', endTime: '04:30 PM' }],
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-800"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                    {scheduleForm.breakTimings?.map((brk: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[#E9E4E5]">
                        <input
                          type="text"
                          value={brk.label}
                          onChange={(e) => {
                            const cur = [...scheduleForm.breakTimings];
                            cur[idx].label = e.target.value;
                            setScheduleForm({ ...scheduleForm, breakTimings: cur });
                          }}
                          placeholder="Break Label"
                          className="w-1/3 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <input
                          type="text"
                          value={brk.startTime}
                          onChange={(e) => {
                            const cur = [...scheduleForm.breakTimings];
                            cur[idx].startTime = e.target.value;
                            setScheduleForm({ ...scheduleForm, breakTimings: cur });
                          }}
                          placeholder="01:00 PM"
                          className="w-1/4 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <span className="text-[#525666]">-</span>
                        <input
                          type="text"
                          value={brk.endTime}
                          onChange={(e) => {
                            const cur = [...scheduleForm.breakTimings];
                            cur[idx].endTime = e.target.value;
                            setScheduleForm({ ...scheduleForm, breakTimings: cur });
                          }}
                          placeholder="02:00 PM"
                          className="w-1/4 px-2 py-1 rounded-lg border border-[#E9E4E5] text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const cur = scheduleForm.breakTimings.filter((_: any, i: number) => i !== idx);
                            setScheduleForm({ ...scheduleForm, breakTimings: cur });
                          }}
                          className="p-1 text-rose-800 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Planned & Emergency Leaves */}
                <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-3">
                  <h4 className="font-bold text-sm text-[#243B5A]">Leaves Management (Planned & Emergency)</h4>
                  <div className="flex flex-wrap gap-2">
                    {scheduleForm.plannedLeaveDates?.map((d: string) => (
                      <span key={d} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                        Planned: {d}
                        <button
                          type="button"
                          onClick={() => setScheduleForm({ ...scheduleForm, plannedLeaveDates: scheduleForm.plannedLeaveDates.filter((x: string) => x !== d) })}
                          className="hover:text-amber-950"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {scheduleForm.emergencyLeaveDates?.map((d: string) => (
                      <span key={d} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-semibold">
                        🚨 Emergency: {d}
                        <button
                          type="button"
                          onClick={() => setScheduleForm({ ...scheduleForm, emergencyLeaveDates: scheduleForm.emergencyLeaveDates.filter((x: string) => x !== d) })}
                          className="hover:text-rose-950"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {(!scheduleForm.plannedLeaveDates?.length && !scheduleForm.emergencyLeaveDates?.length) && (
                      <span className="text-xs text-[#525666]">No active leaves recorded.</span>
                    )}
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#E9E4E5]/70">
                    <input
                      type="date"
                      value={newLeaveDate}
                      onChange={(e) => setNewLeaveDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Reason for leave"
                      value={newLeaveReason}
                      onChange={(e) => setNewLeaveReason(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs flex-1 min-w-[140px]"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#243B5A]">
                      <input
                        type="checkbox"
                        checked={newLeaveIsEmergency}
                        onChange={(e) => setNewLeaveIsEmergency(e.target.checked)}
                        className="rounded text-rose-600"
                      />
                      <span>Emergency</span>
                    </label>
                    <button
                      type="button"
                      disabled={saving || !newLeaveDate}
                      onClick={handleAddLeave}
                      className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-bold hover:bg-amber-800 disabled:opacity-50 text-xs"
                    >
                      + Add Leave
                    </button>
                  </div>
                </div>

                {/* 5. Temporary Unavailable Blocked Periods */}
                <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-3">
                  <h4 className="font-bold text-sm text-[#243B5A]">Temporary Blocked Slots</h4>
                  <div className="space-y-1.5">
                    {scheduleForm.temporaryUnavailablePeriods?.map((blk: any, i: number) => (
                      <div key={i} className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-[#E9E4E5] text-[11px]">
                        <span><strong>{blk.date}</strong> ({blk.startTime} - {blk.endTime}): {blk.reason || 'Blocked'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = scheduleForm.temporaryUnavailablePeriods.filter((_: any, idx: number) => idx !== i);
                            setScheduleForm({ ...scheduleForm, temporaryUnavailablePeriods: cur });
                          }}
                          className="text-rose-600 font-bold hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    {!scheduleForm.temporaryUnavailablePeriods?.length && (
                      <span className="text-xs text-[#525666]">No temporary slot blocks.</span>
                    )}
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#E9E4E5]/70">
                    <input
                      type="date"
                      value={newBlockDate}
                      onChange={(e) => setNewBlockDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={newBlockStartTime}
                      onChange={(e) => setNewBlockStartTime(e.target.value)}
                      placeholder="02:00 PM"
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs"
                    />
                    <span className="text-[#525666]">-</span>
                    <input
                      type="text"
                      value={newBlockEndTime}
                      onChange={(e) => setNewBlockEndTime(e.target.value)}
                      placeholder="03:00 PM"
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Reason (e.g. In Surgery)"
                      value={newBlockReason}
                      onChange={(e) => setNewBlockReason(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E9E4E5] bg-white text-xs flex-1 min-w-[120px]"
                    />
                    <button
                      type="button"
                      disabled={saving || !newBlockDate}
                      onClick={handleAddBlockSlot}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold hover:bg-slate-900 disabled:opacity-50 text-xs"
                    >
                      + Block Slot
                    </button>
                  </div>
                </div>

                {/* 6. Supported Consultation Types */}
                <div className="bg-[#FFFCFA] p-4 rounded-2xl border border-[#E9E4E5] space-y-2">
                  <h4 className="font-bold text-sm text-[#243B5A]">Supported Consultation Types</h4>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[
                      'ANTENATAL_CHECKUP',
                      'ROUTINE_CONSULTATION',
                      'HIGH_RISK_OBSTETRICS',
                      'FETAL_SCAN',
                      'POSTNATAL_CARE',
                      'EMERGENCY',
                    ].map((type) => {
                      const isSupported = scheduleForm.supportedConsultationTypes?.includes(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            const cur = scheduleForm.supportedConsultationTypes || [];
                            const next = isSupported ? cur.filter((t: string) => t !== type) : [...cur, type];
                            setScheduleForm({ ...scheduleForm, supportedConsultationTypes: next });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                            isSupported
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-[#525666] border-[#E9E4E5] hover:border-teal-700'
                          }`}
                        >
                          {type.replace(/_/g, ' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submit button */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E9E4E5]">
                  <button
                    type="button"
                    onClick={() => setScheduleDoctor(null)}
                    className="px-4 py-2 rounded-xl border border-[#E9E4E5] text-xs font-bold text-[#525666]"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 disabled:opacity-50 shadow-sm"
                  >
                    {saving ? 'Saving Schedule...' : 'Save Availability Schedule'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

