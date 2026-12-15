import React, { useEffect, useState } from 'react';
import {
  Landmark,
  Plus,
  Edit2,
  Trash2,
  Power,
  History,
  X,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';

interface AdminSchemesManagementPanelProps {
  onNotice?: (message: string) => void;
}

export const AdminSchemesManagementPanel: React.FC<AdminSchemesManagementPanelProps> = ({ onNotice }) => {
  const [schemes, setSchemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingScheme, setEditingScheme] = useState<any | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [auditModal, setAuditModal] = useState<{ schemeName: string; logs: any[] } | null>(null);

  const emptyForm = {
    name: '',
    shortName: '',
    ministry: '',
    category: 'RESKILLING',
    level: 'CENTRAL',
    stateName: 'ALL_INDIA',
    districtName: '',
    benefitAmount: '',
    benefitType: 'Direct Benefit Transfer / Grant',
    validFrom: '2026-01-01',
    validUntil: '2028-12-31',
    officialUrl: 'https://www.india.gov.in',
    applicationUrl: '',
    description: '',
    status: 'ACTIVE',
    minAge: '',
    maxAge: '',
    maxIncomeLakhs: '',
    minBreakYears: '',
    allowedQualificationsText: '',
    requiresChildUnder6: false,
    questionsJsonText: '[{"key":"age","label":"Current Age (years)","type":"number","required":true}]',
  };

  const [form, setForm] = useState(emptyForm);

  const loadSchemes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminSchemes();
      setSchemes(res.schemes || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load government schemes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchemes();
  }, []);

  const openCreateModal = () => {
    setEditingScheme(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (s: any) => {
    const r = s.rules || {};
    setEditingScheme(s);
    setForm({
      name: s.name || '',
      shortName: s.shortName || '',
      ministry: s.ministry || '',
      category: s.category || 'RESKILLING',
      level: s.level || 'CENTRAL',
      stateName: s.stateName || r.stateName || 'ALL_INDIA',
      districtName: s.districtName || '',
      benefitAmount: s.benefitAmount || '',
      benefitType: s.benefitType || 'Grant',
      validFrom: s.validFrom || '',
      validUntil: s.validUntil || '',
      officialUrl: s.officialUrl || '',
      applicationUrl: s.applicationUrl || '',
      description: s.description || '',
      status: s.status || 'ACTIVE',
      minAge: r.minAge !== undefined && r.minAge !== null ? String(r.minAge) : '',
      maxAge: r.maxAge !== undefined && r.maxAge !== null ? String(r.maxAge) : '',
      maxIncomeLakhs: r.maxIncomeLakhs !== undefined && r.maxIncomeLakhs !== null ? String(r.maxIncomeLakhs) : '',
      minBreakYears: r.minBreakYears !== undefined && r.minBreakYears !== null ? String(r.minBreakYears) : '',
      allowedQualificationsText: Array.isArray(r.allowedQualifications) ? r.allowedQualifications.join(', ') : '',
      requiresChildUnder6: Boolean(r.requiresChildUnder6),
      questionsJsonText: JSON.stringify(s.questions || [], null, 2),
    });
    setShowModal(true);
  };

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      let parsedQuestions: any[] = [];
      if (form.questionsJsonText.trim()) {
        try {
          parsedQuestions = JSON.parse(form.questionsJsonText);
          if (!Array.isArray(parsedQuestions)) throw new Error('Questions must be a JSON array.');
        } catch (err: any) {
          setError(err?.message || 'Invalid questions JSON format.');
          setSaving(false);
          return;
        }
      }

      const rules: Record<string, any> = {};
      if (form.stateName && form.stateName !== 'ALL_INDIA') rules.stateName = form.stateName.trim();
      if (form.minAge) rules.minAge = Number(form.minAge);
      if (form.maxAge) rules.maxAge = Number(form.maxAge);
      if (form.maxIncomeLakhs) rules.maxIncomeLakhs = Number(form.maxIncomeLakhs);
      if (form.minBreakYears) rules.minBreakYears = Number(form.minBreakYears);
      if (form.requiresChildUnder6) rules.requiresChildUnder6 = true;
      if (form.allowedQualificationsText.trim()) {
        rules.allowedQualifications = form.allowedQualificationsText
          .split(',')
          .map((q) => q.trim())
          .filter(Boolean);
      }

      const payload = {
        name: form.name.trim(),
        shortName: form.shortName.trim() || form.name.trim(),
        ministry: form.ministry.trim(),
        category: form.category,
        level: form.level,
        stateName: form.stateName.trim() || 'ALL_INDIA',
        districtName: form.districtName.trim() || null,
        benefitAmount: form.benefitAmount.trim(),
        benefitType: form.benefitType.trim(),
        validFrom: form.validFrom.trim() || null,
        validUntil: form.validUntil.trim() || null,
        officialUrl: form.officialUrl.trim() || null,
        applicationUrl: form.applicationUrl.trim() || null,
        description: form.description.trim(),
        status: form.status,
        rules,
        questions: parsedQuestions,
      };

      if (editingScheme) {
        const res = await api.updateAdminScheme(editingScheme.id, payload);
        onNotice?.(res.message || 'Government scheme updated.');
      } else {
        const res = await api.createAdminScheme(payload);
        onNotice?.(res.message || 'Government scheme created.');
      }
      setShowModal(false);
      await loadSchemes();
    } catch (err: any) {
      setError(err?.message || 'Failed to save government scheme.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: any) => {
    const nextStatus = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await api.updateAdminSchemeStatus(s.id, nextStatus);
      onNotice?.(res.message || `Scheme marked ${nextStatus}.`);
      await loadSchemes();
    } catch (err: any) {
      setError(err?.message || 'Failed to update scheme status.');
    }
  };

  const handleDelete = async (s: any) => {
    if (!window.confirm(`Delete government scheme "${s.name}" permanently?`)) return;
    try {
      const res = await api.deleteAdminScheme(s.id);
      onNotice?.(res.message || 'Scheme deleted.');
      await loadSchemes();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete scheme.');
    }
  };

  const handleViewAudit = async (s: any) => {
    try {
      const res = await api.getAdminSchemeAudit(s.id);
      setAuditModal({ schemeName: s.name, logs: res.auditLogs || [] });
    } catch (err: any) {
      setError(err?.message || 'Unable to load scheme audit history.');
    }
  };

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-[#E9E4E5]">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
            <Landmark className="w-5 h-5 text-emerald-600" />
            <span>Dynamic Government Schemes & Eligibility Rules Oversight ({schemes.length})</span>
          </h3>
          <p className="text-xs text-[#525666]">
            Create/edit Central, State, District & All-India schemes, configure real backend eligibility rules, validity dates, and dynamic candidate questions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadSchemes}
            className="px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-[#243B5A] text-xs font-bold inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-3.5 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Scheme
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">{error}</div>
      )}

      {loading ? (
        <div className="p-6 text-xs text-[#525666]">Loading verified schemes catalog from MySQL...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schemes.map((scheme) => (
            <div key={scheme.id} className="p-5 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2.5 text-xs">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h4 className="font-bold text-sm text-[#243B5A]">{scheme.name}</h4>
                  <p className="text-[#525666]">{scheme.ministry}</p>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                    scheme.isExpired
                      ? 'bg-amber-100 text-amber-800'
                      : scheme.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {scheme.isExpired ? 'EXPIRED' : scheme.status || 'ACTIVE'}
                </span>
              </div>

              <div className="font-semibold text-emerald-700">{scheme.benefitAmount}</div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-[#243B5A]">
                <span className="px-2 py-0.5 rounded bg-white border border-[#E9E4E5]">
                  {scheme.level} • {scheme.stateName || 'ALL_INDIA'}{scheme.districtName ? ` (${scheme.districtName})` : ''}
                </span>
                {(scheme.validFrom || scheme.validUntil) && (
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E9E4E5]">
                    Valid: {scheme.validFrom || '...'} → {scheme.validUntil || '...'}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-white border border-[#E9E4E5]">
                  Config v{scheme.configVersion || 1}
                </span>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-[#E9E4E5]/70">
                <button
                  type="button"
                  onClick={() => handleViewAudit(scheme)}
                  className="px-2.5 py-1 rounded-lg border border-[#E9E4E5] text-[#243B5A] font-semibold inline-flex items-center gap-1"
                >
                  <History className="w-3 h-3" /> History
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(scheme)}
                  className="px-2.5 py-1 rounded-lg border border-[#E9E4E5] text-[#243B5A] font-semibold inline-flex items-center gap-1"
                >
                  <Power className="w-3 h-3" /> {scheme.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(scheme)}
                  className="px-2.5 py-1 rounded-lg border border-[#E9E4E5] bg-white text-[#243B5A] font-semibold inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(scheme)}
                  className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveScheme} className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-3 border border-[#E9E4E5] shadow-xl max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">
                {editingScheme ? 'Edit Government Scheme & Rules' : 'Add Dynamic Government Scheme'}
              </h4>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Full Scheme Name *</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Short Name *</label>
                <input type="text" required value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Ministry / Authority *</label>
                <input type="text" required value={form.ministry} onChange={(e) => setForm({ ...form, ministry: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Benefit Amount *</label>
                <input type="text" required value={form.benefitAmount} onChange={(e) => setForm({ ...form, benefitAmount: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Category</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white">
                  <option value="RESKILLING">RESKILLING</option>
                  <option value="MATERNITY_BENEFITS">MATERNITY_BENEFITS</option>
                  <option value="ENTREPRENEURSHIP">ENTREPRENEURSHIP</option>
                  <option value="CHILDCARE">CHILDCARE</option>
                  <option value="LEGAL_RIGHTS">LEGAL_RIGHTS</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Level & Scope</label>
                <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white">
                  <option value="CENTRAL">CENTRAL</option>
                  <option value="STATE">STATE</option>
                  <option value="DISTRICT">DISTRICT</option>
                  <option value="GLOBAL">GLOBAL</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">State (or ALL_INDIA)</label>
                <input type="text" value={form.stateName} onChange={(e) => setForm({ ...form, stateName: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">District (optional)</label>
                <input type="text" value={form.districtName} onChange={(e) => setForm({ ...form, districtName: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Valid From (YYYY-MM-DD)</label>
                <input type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Valid Until (YYYY-MM-DD)</label>
                <input type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Official Portal URL</label>
                <input type="url" value={form.officialUrl} onChange={(e) => setForm({ ...form, officialUrl: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <div>
                <label className="block font-bold text-[#243B5A] mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5] bg-white">
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] space-y-2">
              <div className="font-bold text-[#243B5A]">Structured Eligibility Criteria</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input type="number" placeholder="Min Age" value={form.minAge} onChange={(e) => setForm({ ...form, minAge: e.target.value })} className="p-2 rounded-xl border border-[#E9E4E5]" />
                <input type="number" placeholder="Max Age" value={form.maxAge} onChange={(e) => setForm({ ...form, maxAge: e.target.value })} className="p-2 rounded-xl border border-[#E9E4E5]" />
                <input type="number" step="0.1" placeholder="Max Income (Lakhs)" value={form.maxIncomeLakhs} onChange={(e) => setForm({ ...form, maxIncomeLakhs: e.target.value })} className="p-2 rounded-xl border border-[#E9E4E5]" />
                <input type="number" step="0.5" placeholder="Min Break (Yrs)" value={form.minBreakYears} onChange={(e) => setForm({ ...form, minBreakYears: e.target.value })} className="p-2 rounded-xl border border-[#E9E4E5]" />
              </div>
              <input
                type="text"
                placeholder="Allowed Qualifications (comma-separated, e.g. STEM, B.Tech, MBA)"
                value={form.allowedQualificationsText}
                onChange={(e) => setForm({ ...form, allowedQualificationsText: e.target.value })}
                className="w-full p-2 rounded-xl border border-[#E9E4E5]"
              />
              <label className="inline-flex items-center gap-2 font-semibold text-[#243B5A]">
                <input type="checkbox" checked={form.requiresChildUnder6} onChange={(e) => setForm({ ...form, requiresChildUnder6: e.target.checked })} />
                <span>Requires dependent child under 6 years</span>
              </label>
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Dynamic Eligibility Questions (JSON)</label>
              <textarea rows={3} value={form.questionsJsonText} onChange={(e) => setForm({ ...form, questionsJsonText: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5] font-mono text-[11px]" />
            </div>

            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Description</label>
              <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full p-2 rounded-xl border border-[#E9E4E5]" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-[#E9E4E5] font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#243B5A] text-white font-bold">
                {saving ? 'Saving...' : 'Save Scheme'}
              </button>
            </div>
          </form>
        </div>
      )}

      {auditModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-3 border border-[#E9E4E5] shadow-xl max-h-[80vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[#E9E4E5] pb-2">
              <h4 className="font-serif font-bold text-base text-[#243B5A]">Config Audit — {auditModal.schemeName}</h4>
              <button type="button" onClick={() => setAuditModal(null)}><X className="w-4 h-4" /></button>
            </div>
            {auditModal.logs.length === 0 ? (
              <p className="text-[#525666]">No changes logged yet.</p>
            ) : (
              auditModal.logs.map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5]">
                  <div className="font-bold text-[#243B5A]">{l.action} (v{l.configVersion})</div>
                  <div className="text-[#525666]">{l.changeSummary}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
