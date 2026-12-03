import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  FileCheck2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  ShieldCheck,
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

const COMPANY_FIELDS: ProfileFieldDescriptor[] = [
  { key: 'name', label: 'Company Name' },
  { key: 'registrationNumber', label: 'Registration / CIN Number' },
  { key: 'industry', label: 'Industry' },
  { key: 'companySize', label: 'Company Size' },
  { key: 'address', label: 'Company Address' },
  { key: 'location', label: 'Primary City / Location' },
  { key: 'contactPerson', label: 'Authorized Contact Person' },
  { key: 'contactEmail', label: 'Contact Email' },
  { key: 'contactPhone', label: 'Contact Phone' },
  { key: 'website', label: 'Website' },
  { key: 'description', label: 'Company Description' },
  { key: 'hiringInfo', label: 'Hiring Information' },
  { key: 'logoUrl', label: 'Company Logo' },
  { key: 'verificationDocumentsUrl', label: 'Verification Documents' },
];

function buildCompanyForm(source: any) {
  return {
    name: source?.name || '',
    registrationNumber: source?.registrationNumber || '',
    industry: source?.industry || '',
    companySize: source?.companySize || '',
    address: source?.address || '',
    location: source?.location || '',
    contactPerson: source?.contactPerson || '',
    contactEmail: source?.contactEmail || '',
    contactPhone: source?.contactPhone || '',
    website: source?.website || '',
    description: source?.description || '',
    hiringInfo: source?.hiringInfo || '',
    logoUrl: source?.logoUrl || '',
    verificationDocumentsUrl: source?.verificationDocumentsUrl || '',
  };
}

export const CompanyProfileSettingsSection: React.FC<{ onProfileSubmitted?: () => void }> = ({
  onProfileSubmitted,
}) => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [approvedProfile, setApprovedProfile] = useState<any>(null);
  const [approvalStatus, setApprovalStatus] = useState<string>('APPROVED');
  const [pendingRevision, setPendingRevision] = useState<ProfileRevisionItem | null>(null);
  const [latestRevision, setLatestRevision] = useState<ProfileRevisionItem | null>(null);
  const [history, setHistory] = useState<ProfileRevisionItem[]>([]);

  const [mode, setMode] = useState<'view' | 'edit' | 'preview'>('view');
  const [form, setForm] = useState<ReturnType<typeof buildCompanyForm>>(buildCompanyForm({}));

  const isPending = approvalStatus.toUpperCase() === 'PENDING_APPROVAL';

  const loadCompany = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getCompanyProfile();
      const base = res.approvedProfile || res.company || res.profile || {};
      setApprovedProfile(base);
      setApprovalStatus(res.profileStatus || res.profileApprovalStatus || base.profileApprovalStatus || 'APPROVED');
      setPendingRevision(res.pendingRevision || null);
      setLatestRevision(res.latestRevision || null);
      setHistory(res.history || []);
      setForm(buildCompanyForm(base));
    } catch (err: any) {
      setError(err.message || 'Failed to load company profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompany();
  }, []);

  const toPayload = () => ({
    name: form.name.trim(),
    registrationNumber: form.registrationNumber.trim(),
    industry: form.industry.trim(),
    companySize: form.companySize.trim(),
    address: form.address.trim(),
    location: form.location.trim(),
    contactPerson: form.contactPerson.trim(),
    contactEmail: form.contactEmail.trim(),
    contactPhone: form.contactPhone.trim(),
    website: form.website.trim(),
    description: form.description.trim(),
    hiringInfo: form.hiringInfo.trim(),
    logoUrl: form.logoUrl.trim(),
    verificationDocumentsUrl: form.verificationDocumentsUrl.trim(),
  });

  const validateForm = () => {
    if (!form.name.trim()) return 'Company Name is required.';
    if (!form.industry.trim()) return 'Industry is required.';
    if (!form.address.trim() && !form.location.trim()) return 'Company Address or Primary Location is required.';
    if (!form.contactPerson.trim()) return 'Authorized Contact Person is required.';
    if (!form.contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) {
      return 'Valid Contact Email address is required.';
    }
    if (form.website.trim() && !/^https?:\/\//i.test(form.website.trim())) {
      return 'Website URL must start with http:// or https://.';
    }
    return '';
  };

  const handleUpload = async (field: 'logoUrl' | 'verificationDocumentsUrl', file?: File | null) => {
    if (!file) return;
    setUploadingField(field);
    setError('');
    try {
      const res = await api.uploadFile(file, field === 'logoUrl' ? 'logos' : 'documents');
      const url = res.publicUrl || res.url;
      setForm((prev) => ({ ...prev, [field]: url }));
      setSuccess(`Uploaded ${file.name} and attached to draft company profile.`);
    } catch (err: any) {
      setError(err.message || 'File upload failed.');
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
    setForm(buildCompanyForm(source));
    setMode('edit');
  };

  const handlePreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const errMsg = validateForm();
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setMode('preview');
  };

  const handleSubmitRevision = async () => {
    const errMsg = validateForm();
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.submitCompanyProfileRevision(toPayload());
      setSuccess(res.message || 'Company profile update submitted for Administrator approval.');
      setMode('view');
      await loadCompany();
      onProfileSubmitted?.();
    } catch (err: any) {
      setError(err.message || 'Failed to submit company profile revision.');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-xl font-bold text-[#243B5A]">Company Profile</h2>
            <ApprovalStatusBadge status={approvalStatus} />
          </div>
          <p className="text-xs text-[#525666] mt-1">
            Manage your organization identity, hiring overview, logo, and verification records. Updates require Admin approval.
          </p>
        </div>

        {mode === 'view' && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleOpenEdit(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3E5C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title={isPending ? 'A revision is already pending admin review' : 'Edit company profile'}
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
        onResubmit={!isPending ? () => handleOpenEdit(true) : undefined}
      />

      {mode === 'view' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F1ECEE] pb-4">
              <div className="flex items-center gap-3.5">
                {approvedProfile?.logoUrl ? (
                  <img
                    src={approvedProfile.logoUrl}
                    alt={`${approvedProfile.name || 'Company'} logo`}
                    className="w-12 h-12 rounded-2xl object-cover border border-[#E9E4E5]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-[#243B5A]/10 flex items-center justify-center text-[#243B5A]">
                    <Building2 className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#243B5A]">
                    {approvedProfile?.name || 'Company Profile'}
                  </h3>
                  <p className="text-xs text-[#525666]">
                    Reg. No: <strong className="text-[#243B5A]">{approvedProfile?.registrationNumber || 'Not provided'}</strong> •{' '}
                    Industry: <strong className="text-[#243B5A]">{approvedProfile?.industry || 'Not specified'}</strong>
                  </p>
                </div>
              </div>
              {approvedProfile?.verificationStatus === 'VERIFIED' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Recruiter
                </span>
              )}
            </div>

            {approvedProfile?.description && (
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#525666] mb-1">
                  Company Description
                </h4>
                <p className="text-sm text-[#243B5A] leading-relaxed">{approvedProfile.description}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <MapPin className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Company Address</span>
                </div>
                <p className="text-[#243B5A] font-medium">
                  {[approvedProfile?.address, approvedProfile?.location].filter(Boolean).join(', ') || '—'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <Users className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Size &amp; Contact Person</span>
                </div>
                <p className="text-[#243B5A] font-medium">Size: {approvedProfile?.companySize || '—'}</p>
                <p className="text-[#525666] mt-0.5">Contact: {approvedProfile?.contactPerson || '—'}</p>
                <p className="text-[#525666] mt-0.5">Phone: {approvedProfile?.contactPhone || '—'}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF7F8] border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#525666] mb-1">
                  <Mail className="w-3.5 h-3.5 text-[#A84F70]" />
                  <span>Email &amp; Website</span>
                </div>
                <p className="text-[#243B5A] font-medium break-all">{approvedProfile?.contactEmail || '—'}</p>
                {approvedProfile?.website ? (
                  <a
                    href={approvedProfile.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#A84F70] font-semibold mt-1 hover:underline break-all"
                  >
                    <Globe className="w-3 h-3 shrink-0" />
                    <span>{approvedProfile.website}</span>
                  </a>
                ) : (
                  <p className="text-[#525666] mt-1">Website: —</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#243B5A] mb-1.5">
                  <Briefcase className="w-4 h-4 text-[#A84F70]" />
                  <span>Hiring Information</span>
                </div>
                <p className="text-[#525666] leading-relaxed">
                  {approvedProfile?.hiringInfo || 'No returnship / hiring policies documented yet.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-[#EFE9EB]">
                <div className="flex items-center gap-1.5 font-bold text-[#243B5A] mb-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#46617E]" />
                  <span>Existing Verification Documents</span>
                </div>
                <p className="text-[#525666]">
                  {approvedProfile?.verificationDocumentsUrl ? (
                    <a
                      href={approvedProfile.verificationDocumentsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#A84F70] font-semibold hover:underline break-all"
                    >
                      View Verification Documents
                    </a>
                  ) : (
                    'No verification document uploaded yet.'
                  )}
                </p>
              </div>
            </div>
          </div>

          <ProfileRevisionHistoryList history={history} />
        </div>
      )}

      {mode === 'edit' && (
        <form onSubmit={handlePreview} className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1ECEE] pb-3">
            <h3 className="font-serif text-lg font-bold text-[#243B5A]">Edit Company Profile</h3>
            <span className="text-xs text-[#525666]">Updates require Admin approval before going live</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Registration / CIN Number</label>
              <input
                type="text"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Industry *</label>
              <input
                type="text"
                required
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Size</label>
              <select
                value={form.companySize}
                onChange={(e) => setForm({ ...form, companySize: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              >
                <option value="">Select company size</option>
                <option value="1-50 employees">1–50 employees</option>
                <option value="51-200 employees">51–200 employees</option>
                <option value="201-500 employees">201–500 employees</option>
                <option value="501-1000 employees">501–1000 employees</option>
                <option value="1000+ employees">1000+ employees</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Address *</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Primary City / Location *</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Contact Email *</label>
              <input
                type="email"
                required
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Contact Phone</label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Website</label>
              <input
                type="url"
                placeholder="https://company.com"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Company Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-bold text-[#243B5A] mb-1">Hiring Information &amp; Returnship Programs</label>
              <textarea
                rows={2}
                placeholder="Describe return-to-work fellowships, hybrid flexibility, and open hiring tracks..."
                value={form.hiringInfo}
                onChange={(e) => setForm({ ...form, hiringInfo: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Company Logo URL / Upload</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-white text-[#243B5A] focus:outline-none focus:border-[#A84F70]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD5D7] bg-[#FAF7F8] text-[#243B5A] font-bold cursor-pointer hover:bg-[#F1ECEE]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'logoUrl' ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    className="hidden"
                    onChange={(e) => handleUpload('logoUrl', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Verification Documents URL / Upload</label>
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
            fields={COMPANY_FIELDS}
            currentData={approvedProfile || {}}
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
