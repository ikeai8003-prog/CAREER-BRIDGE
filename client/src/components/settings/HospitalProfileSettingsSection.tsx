import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  FileCheck2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Stethoscope,
  Upload,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import {
  ApprovalStatusBadge,
  ApprovalStatusBanner,
  ProfileDiffPreviewTable,
  ProfileFieldDescriptor,
  ProfileRevisionHistoryList,
  ProfileRevisionItem,
} from './ProfileApprovalShared';

const HOSPITAL_FIELDS: ProfileFieldDescriptor[] = [
  { key: 'name', label: 'Hospital Name' },
  { key: 'registrationNumber', label: 'Registration Number' },
  { key: 'facilityType', label: 'Hospital Type' },
  { key: 'location', label: 'Street / Address' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'phone', label: 'Primary Phone' },
  { key: 'emergencyPhone', label: 'Emergency Phone' },
  { key: 'email', label: 'Official Email' },
  { key: 'websiteUrl', label: 'Website' },
  { key: 'contactPersonName', label: 'Authorized Contact Person' },
  { key: 'description', label: 'Hospital Description' },
  { key: 'specialties', label: 'Specialties', type: 'list' },
  { key: 'facilities', label: 'Facilities', type: 'list' },
  { key: 'maternityServices', label: 'Maternity & Medical Services', type: 'list' },
  { key: 'registrationCertificateUrl', label: 'Registration Certificate Document' },
  { key: 'verificationDocumentsUrl', label: 'Supporting Verification Documents' },
];

function parseListValue(raw: any): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((item) => String(item).trim()).filter(Boolean);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((i) => String(i).trim()).filter(Boolean);
      } catch {
        // Fallback to comma split
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function buildHospitalForm(source: any) {
  return {
    name: source?.name || '',
    registrationNumber: source?.registrationNumber || '',
    facilityType: source?.facilityType || 'HOSPITAL',
    location: source?.location || '',
    city: source?.city || '',
    state: source?.state || '',
    phone: source?.phone || '',
    emergencyPhone: source?.emergencyPhone || '',
    email: source?.email || '',
    websiteUrl: source?.websiteUrl || '',
    contactPersonName: source?.contactPersonName || '',
    description: source?.description || '',
    specialtiesText: parseListValue(source?.specialties).join(', '),
    facilitiesText: parseListValue(source?.facilities || source?.facilitiesJson).join(', '),
    maternityServicesText: parseListValue(source?.maternityServices || source?.maternityServicesJson).join(', '),
    registrationCertificateUrl: source?.registrationCertificateUrl || '',
    verificationDocumentsUrl: source?.verificationDocumentsUrl || '',
  };
}

export const HospitalProfileSettingsSection: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [approvedProfile, setApprovedProfile] = useState<any>(null);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [staffRole, setStaffRole] = useState<string>('HOSPITAL_ADMIN');
  const [approvalStatus, setApprovalStatus] = useState<string>('APPROVED');
  const [pendingRevision, setPendingRevision] = useState<ProfileRevisionItem | null>(null);
  const [latestRevision, setLatestRevision] = useState<ProfileRevisionItem | null>(null);
  const [history, setHistory] = useState<ProfileRevisionItem[]>([]);

  const [mode, setMode] = useState<'view' | 'edit' | 'preview'>('view');
  const [form, setForm] = useState<ReturnType<typeof buildHospitalForm>>(buildHospitalForm({}));

  const canEdit = staffRole === 'HOSPITAL_ADMIN' || staffRole === 'ADMIN';
  const isPending = approvalStatus.toUpperCase() === 'PENDING_APPROVAL';

  const loadProfile = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getHospitalProfile();
      const base = res.approvedProfile || res.hospital || {};
      setApprovedProfile(base);
      setDoctors(res.doctors || []);
      setStaffRole(res.staff?.staffRole || 'HOSPITAL_ADMIN');
      setApprovalStatus(res.profileStatus || res.profileApprovalStatus || base.profileApprovalStatus || 'APPROVED');
      setPendingRevision(res.pendingRevision || null);
      setLatestRevision(res.latestRevision || null);
      setHistory(res.history || []);
      setForm(buildHospitalForm(base));
    } catch (err: any) {
      setError(err.message || 'Failed to load hospital profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const toPayload = () => ({
    name: form.name.trim(),
    registrationNumber: form.registrationNumber.trim(),
    facilityType: form.facilityType.trim() || 'HOSPITAL',
    location: form.location.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    phone: form.phone.trim(),
    emergencyPhone: form.emergencyPhone.trim(),
    email: form.email.trim(),
    websiteUrl: form.websiteUrl.trim(),
    contactPersonName: form.contactPersonName.trim(),
    description: form.description.trim(),
    specialties: parseListValue(form.specialtiesText),
    facilities: parseListValue(form.facilitiesText),
    maternityServices: parseListValue(form.maternityServicesText),
    registrationCertificateUrl: form.registrationCertificateUrl.trim(),
    verificationDocumentsUrl: form.verificationDocumentsUrl.trim(),
  });

  const validateForm = () => {
    if (!form.name.trim()) return 'Hospital Name is required.';
    if (!form.facilityType.trim()) return 'Hospital Type is required.';
    if (!form.location.trim()) return 'Hospital Address / Location is required.';
    if (!form.city.trim()) return 'City is required.';
    if (!form.phone.trim()) return 'Primary Contact Phone is required.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return 'Valid Official Email address is required.';
    }
    if (form.websiteUrl.trim() && !/^https?:\/\//i.test(form.websiteUrl.trim())) {
      return 'Website URL must start with http:// or https://.';
    }
    if (!form.registrationCertificateUrl.trim() && !form.verificationDocumentsUrl.trim()) {
      return 'Please ensure a registration certificate or verification document is attached.';
    }
    return '';
  };

  const handleUpload = async (field: 'registrationCertificateUrl' | 'verificationDocumentsUrl', file?: File | null) => {
    if (!file) return;
    setUploadingField(field);
    setError('');
    try {
      const res = await api.uploadFile(file, 'documents');
      const url = res.publicUrl || res.url;
      setForm((prev) => ({ ...prev, [field]: url }));
      setSuccess(`Uploaded ${file.name} and attached to draft profile.`);
    } catch (err: any) {
      setError(err.message || 'Document upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleOpenEdit = (prefillRejected = false) => {
    setError('');
    setSuccess('');
    const source = prefillRejected && (latestRevision?.proposedData || latestRevision?.proposedSnapshot)
      ? (latestRevision.proposedData || latestRevision.proposedSnapshot)
      : approvedProfile;
    setForm(buildHospitalForm(source));
    setMode('edit');
  };

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validationErr = validateForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setMode('preview');
  };

  const handleSubmitRevision = async () => {
    const validationErr = validateForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.updateHospitalProfile(toPayload());
      setSuccess(res.message || 'Hospital profile update submitted for Administrator approval.');
      setMode('view');
      await loadProfile();
    } catch (err: any) {
      setError(err.message || 'Failed to submit hospital profile revision.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#A84F70]" />
      </div>
    );
  }

  const approvedSnapshot = {
    ...(approvedProfile || {}),
    specialties: parseListValue(approvedProfile?.specialties),
    facilities: parseListValue(approvedProfile?.facilities || approvedProfile?.facilitiesJson),
    maternityServices: parseListValue(approvedProfile?.maternityServices || approvedProfile?.maternityServicesJson),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-xl font-bold text-[#243B5A]">Hospital Profile</h2>
            <ApprovalStatusBadge status={approvalStatus} />
          </div>
          <p className="text-xs text-[#525666] mt-1">
            View your approved hospital profile and submit updates for platform administrator review.
          </p>
        </div>

        {mode === 'view' && canEdit && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleOpenEdit(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3E5C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title={isPending ? 'A revision is already pending admin review' : 'Edit hospital profile'}
          >
            <Edit3 className="w-4 h-4" />
            <span>{isPending ? 'Revision Pending Review' : 'Edit Profile'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {success}
        </div>
      )}

      <ApprovalStatusBanner
        status={approvalStatus}
        pendingRevision={pendingRevision}
        latestRevision={latestRevision}
        onResubmit={canEdit && !isPending ? () => handleOpenEdit(true) : undefined}
      />

      {mode === 'view' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#F1ECEE] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#243B5A]/10 flex items-center justify-center text-[#243B5A]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    {approvedSnapshot.name || 'Hospital Name Pending'}
                  </h3>
                  <p className="text-xs text-[#525666]">
                    Reg. No: <strong className="text-[#243B5A]">{approvedSnapshot.registrationNumber || 'Not provided'}</strong> •{' '}
                    Type: <strong className="text-[#243B5A]">{approvedSnapshot.facilityType || 'HOSPITAL'}</strong>
                  </p>
                </div>
              </div>
              {approvedSnapshot.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Facility
                </span>
              )}
            </div>

            {approvedSnapshot.description && (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Hospital Description
                </h4>
                <p className="text-sm text-[#243B5A] leading-relaxed">{approvedSnapshot.description}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <MapPin className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Address &amp; Location</span>
                </div>
                <p className="text-[#243B5A] font-medium">
                  {[approvedSnapshot.location, approvedSnapshot.city, approvedSnapshot.state].filter(Boolean).join(', ') || '—'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <Phone className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Contact Details</span>
                </div>
                <p className="text-[#243B5A] font-medium">Primary: {approvedSnapshot.phone || '—'}</p>
                <p className="text-[#525666] mt-0.5">Emergency: {approvedSnapshot.emergencyPhone || '—'}</p>
                <p className="text-[#525666] mt-0.5">Contact Person: {approvedSnapshot.contactPersonName || '—'}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <Mail className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Email &amp; Website</span>
                </div>
                <p className="text-[#243B5A] font-medium break-all">{approvedSnapshot.email || '—'}</p>
                {approvedSnapshot.websiteUrl ? (
                  <a
                    href={approvedSnapshot.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#A84F70] font-semibold mt-1 hover:underline break-all"
                  >
                    <Globe className="w-3 h-3 shrink-0" />
                    <span>{approvedSnapshot.websiteUrl}</span>
                  </a>
                ) : (
                  <p className="text-[#525666] mt-1">Website: —</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#243B5A] mb-2">
                  <Stethoscope className="w-4 h-4 text-[#A84F70]" />
                  <span>Specialties</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {approvedSnapshot.specialties.length > 0 ? (
                    approvedSnapshot.specialties.map((item: string) => (
                      <span key={item} className="px-2.5 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] font-semibold">
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#525666]">None listed</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#243B5A] mb-2">
                  <Building2 className="w-4 h-4 text-[#46617E]" />
                  <span>Facilities</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {approvedSnapshot.facilities.length > 0 ? (
                    approvedSnapshot.facilities.map((item: string) => (
                      <span key={item} className="px-2.5 py-1 rounded-full bg-slate-100 text-[#243B5A] font-semibold">
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#525666]">None listed</span>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#243B5A] mb-2">
                  <Users className="w-4 h-4 text-[#0F766E]" />
                  <span>Doctors &amp; Medical Services</span>
                </div>
                {approvedSnapshot.maternityServices.length > 0 && (
                  <p className="text-[#243B5A] font-medium mb-1.5">
                    Services: {approvedSnapshot.maternityServices.join(', ')}
                  </p>
                )}
                {doctors.length > 0 ? (
                  <ul className="space-y-1 text-[#525666]">
                    {doctors.slice(0, 5).map((doc: any) => (
                      <li key={doc.id || doc.userId}>
                        <strong className="text-[#243B5A]">{doc.name || doc.fullName || 'Doctor'}</strong>
                        {doc.specialization ? ` (${doc.specialization})` : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[#525666]">Managed in Staff Management ({doctors.length} active)</p>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#243B5A] font-bold">
                <FileCheck2 className="w-4 h-4 text-[#A84F70]" />
                <span>Existing Profile &amp; Verification Documents</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[#525666]">
                  Certificate:{' '}
                  {approvedSnapshot.registrationCertificateUrl ? (
                    <a
                      href={approvedSnapshot.registrationCertificateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#A84F70] font-semibold hover:underline"
                    >
                      View Certificate
                    </a>
                  ) : (
                    'Not uploaded'
                  )}
                </span>
                <span className="text-[#525666]">
                  Verification Docs:{' '}
                  {approvedSnapshot.verificationDocumentsUrl ? (
                    <a
                      href={approvedSnapshot.verificationDocumentsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#A84F70] font-semibold hover:underline"
                    >
                      View Documents
                    </a>
                  ) : (
                    'Not uploaded'
                  )}
                </span>
              </div>
            </div>
          </div>

          <ProfileRevisionHistoryList history={history} />
        </div>
      )}

      {mode === 'edit' && (
        <form onSubmit={handlePreview} className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1ECEE] pb-3">
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">Edit Hospital Profile Details</h3>
            <span className="text-xs text-[#525666]">Changes require Admin approval before publishing</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Hospital Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Hospital Registration Number</label>
              <input
                type="text"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Hospital Type *</label>
              <select
                value={form.facilityType}
                onChange={(e) => setForm({ ...form, facilityType: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              >
                <option value="HOSPITAL">Multi-Specialty Hospital</option>
                <option value="MATERNITY_CENTER">Maternity Center</option>
                <option value="CLINIC">Women &amp; Child Clinic</option>
                <option value="DIAGNOSTIC_CENTER">Diagnostic &amp; Care Center</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Authorized Contact Person</label>
              <input
                type="text"
                value={form.contactPersonName}
                onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Address / Street Location *</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Primary Contact Phone *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Emergency Helpline Phone</label>
              <input
                type="text"
                value={form.emergencyPhone}
                onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Official Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Hospital Website URL</label>
              <input
                type="url"
                placeholder="https://hospital.org"
                value={form.websiteUrl}
                onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Hospital Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Specialties (comma-separated)</label>
              <input
                type="text"
                placeholder="Obstetrics, NICU, Postpartum Care"
                value={form.specialtiesText}
                onChange={(e) => setForm({ ...form, specialtiesText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Facilities (comma-separated)</label>
              <input
                type="text"
                placeholder="24x7 NICU, ICU, Pharmacy, Blood Bank"
                value={form.facilitiesText}
                onChange={(e) => setForm({ ...form, facilitiesText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Maternity &amp; Medical Services (comma-separated)</label>
              <input
                type="text"
                placeholder="Antenatal Screening, High-Risk Pregnancy, Lactation Support"
                value={form.maternityServicesText}
                onChange={(e) => setForm({ ...form, maternityServicesText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Registration Certificate URL / Upload *</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.registrationCertificateUrl}
                  onChange={(e) => setForm({ ...form, registrationCertificateUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-[#FAF7F8] text-[#243B5A] font-bold cursor-pointer hover:bg-[#F1ECEE]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'registrationCertificateUrl' ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => handleUpload('registrationCertificateUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Additional Verification Documents</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.verificationDocumentsUrl}
                  onChange={(e) => setForm({ ...form, verificationDocumentsUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-[#FAF7F8] text-[#243B5A] font-bold cursor-pointer hover:bg-[#F1ECEE]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'verificationDocumentsUrl' ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => handleUpload('verificationDocumentsUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F1ECEE] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('view');
                setError('');
              }}
              className="px-4 py-2.5 rounded-xl border border-[#DDD5D7] text-[#243B5A] text-xs font-bold hover:bg-[#FAF7F8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46]"
            >
              <Eye className="w-4 h-4" />
              <span>Preview Changes</span>
            </button>
          </div>
        </form>
      )}

      {mode === 'preview' && (
        <div className="space-y-4">
          <ProfileDiffPreviewTable
            fields={HOSPITAL_FIELDS}
            currentData={approvedSnapshot}
            proposedData={toPayload()}
          />

          <div className="flex items-center justify-end gap-3 bg-white p-4 rounded-2xl border border-[#E9E4E5]">
            <button
              type="button"
              onClick={() => setMode('edit')}
              className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-[#243B5A] text-xs font-bold hover:bg-[#FAF7F8]"
            >
              Back to Edit
            </button>
            <button
              type="button"
              onClick={() => setMode('view')}
              className="px-4 py-2 rounded-xl border border-[#DDD5D7] text-[#525666] text-xs font-bold hover:bg-[#FAF7F8]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitRevision}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3E5C] disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{submitting ? 'Submitting...' : 'Save Changes for Admin Approval'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
