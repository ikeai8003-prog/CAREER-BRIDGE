import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Edit2,
  Loader2,
  Plus,
  Power,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { CompanyJobConfigItem } from '../../types';

interface ExtractedCandidate {
  name: string;
  alreadyExists: boolean;
  selected: boolean;
}

interface ConfigBlockProps {
  title: string;
  subtitle: string;
  configType: 'JOB_ROLE' | 'JOB_TITLE';
  items: CompanyJobConfigItem[];
  icon: React.ReactNode;
  onRefresh: () => Promise<void>;
  onNotice?: (msg: string) => void;
}

const ConfigSectionCard: React.FC<ConfigBlockProps> = ({
  title,
  subtitle,
  configType,
  items,
  icon,
  onRefresh,
  onNotice,
}) => {
  const [manualInput, setManualInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const [reviewCandidates, setReviewCandidates] = useState<ExtractedCandidate[] | null>(null);
  const [sourceDocName, setSourceDocName] = useState('');
  const [newReviewEntry, setNewReviewEntry] = useState('');

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualInput.trim();
    if (clean.length < 2) {
      setError('Please enter at least 2 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.addEmployerJobConfig(configType, clean);
      setManualInput('');
      onNotice?.(`Added "${clean}" to ${title}.`);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to add option.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadExtract = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setExtracting(true);
    try {
      const res = await api.extractEmployerJobConfigsFromDocument(file, configType);
      setSourceDocName(res.sourceDocumentName || file.name);
      const list = (res.extractedItems || []).map((item) => ({
        name: item.name,
        alreadyExists: item.alreadyExists,
        selected: !item.alreadyExists,
      }));
      setReviewCandidates(list);
      if (list.length === 0) {
        setError(`No structured values could be extracted from "${file.name}". You can still add items below.`);
      }
    } catch (err: any) {
      setError(err.message || 'Could not extract options from uploaded document.');
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!reviewCandidates) return;
    const selectedNames = reviewCandidates
      .filter((c) => c.selected && c.name.trim().length >= 2)
      .map((c) => c.name.trim());
    if (selectedNames.length === 0) {
      setError('Select at least one extracted value to save.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.confirmEmployerJobConfigsBulk(configType, selectedNames, sourceDocName);
      setReviewCandidates(null);
      onNotice?.(res.message || `Saved extracted ${title}.`);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to save confirmed entries.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    if (editingName.trim().length < 2) {
      setError('Option name must be at least 2 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.updateEmployerJobConfig(id, { name: editingName.trim() });
      setEditingId(null);
      onNotice?.('Updated configuration option.');
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to update option.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (item: CompanyJobConfigItem) => {
    setBusy(true);
    setError('');
    try {
      await api.updateEmployerJobConfig(item.id, { isActive: !item.isActive });
      onNotice?.(
        `${item.isActive ? 'Deactivated' : 'Activated'} "${item.name}".`
      );
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to toggle option status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: CompanyJobConfigItem) => {
    setBusy(true);
    setError('');
    try {
      await api.deleteEmployerJobConfig(item.id);
      onNotice?.(`Deleted "${item.name}".`);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to delete option.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F1ECEE] pb-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#243B5A] flex items-center gap-2">
            {icon}
            <span>{title}</span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F8E8ED] text-[#A84F70]">
              {items.filter((i) => i.isActive).length} active
            </span>
          </h3>
          <p className="text-xs text-[#525666] mt-0.5">{subtitle}</p>
        </div>

        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E8F0F8] text-[#243B5A] text-xs font-bold cursor-pointer hover:bg-[#DCE7F2] shrink-0">
          {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
          <span>{extracting ? 'Extracting...' : 'Upload PDF / Word / Excel'}</span>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx"
            className="hidden"
            onChange={(e) => {
              handleUploadExtract(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Review & Confirmation Panel before saving extracted document values */}
      {reviewCandidates !== null && (
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#243B5A]">
                Review &amp; Confirm Extracted {title} ({sourceDocName})
              </h4>
              <p className="text-[11px] text-[#525666]">
                Review, edit, select/unselect items before saving to your company configuration.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewCandidates(null)}
              className="p-1 rounded-lg hover:bg-white text-[#525666]"
              aria-label="Discard extracted items"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5">
            {reviewCandidates.map((cand, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#E9E4E5]"
              >
                <input
                  type="checkbox"
                  checked={cand.selected}
                  onChange={(e) =>
                    setReviewCandidates((prev) =>
                      prev
                        ? prev.map((c, i) => (i === idx ? { ...c, selected: e.target.checked } : c))
                        : prev
                    )
                  }
                  className="w-4 h-4 accent-[#A84F70]"
                />
                <input
                  type="text"
                  value={cand.name}
                  onChange={(e) =>
                    setReviewCandidates((prev) =>
                      prev
                        ? prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c))
                        : prev
                    )
                  }
                  className="flex-1 px-2.5 py-1 rounded-lg border border-[#EFE9EB] text-xs text-[#243B5A]"
                />
                {cand.alreadyExists && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    Already saved
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add missed item to preview..."
              value={newReviewEntry}
              onChange={(e) => setNewReviewEntry(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-xl border border-[#DDD5D7] bg-white text-xs text-[#243B5A]"
            />
            <button
              type="button"
              onClick={() => {
                if (newReviewEntry.trim().length < 2) return;
                setReviewCandidates((prev) => [
                  ...(prev || []),
                  { name: newReviewEntry.trim(), alreadyExists: false, selected: true },
                ]);
                setNewReviewEntry('');
              }}
              className="px-3 py-1.5 rounded-xl border border-[#DDD5D7] bg-white text-xs font-bold text-[#243B5A]"
            >
              + Add Row
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-200/70">
            <button
              type="button"
              onClick={() => setReviewCandidates(null)}
              className="px-3.5 py-1.5 rounded-xl border border-[#DDD5D7] bg-white text-xs font-bold text-[#525666]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#A84F70] text-white text-xs font-bold hover:bg-[#8E3E5C] disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Confirm &amp; Save Selected</span>
            </button>
          </div>
        </div>
      )}

      {/* Manual Add Input */}
      <form onSubmit={handleManualAdd} className="flex gap-2">
        <input
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder={`Add new ${configType === 'JOB_ROLE' ? 'Job Role' : 'Job Title'} manually...`}
          className="flex-1 px-3.5 py-2 rounded-xl border border-[#DDD5D7] bg-white text-xs text-[#243B5A] focus:outline-none focus:border-[#243B5A]"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1B2E46] disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>

      {/* Saved List */}
      {items.length === 0 ? (
        <div className="p-5 rounded-2xl bg-[#FAF7F8] border border-dashed border-[#DDD5D7] text-center text-xs text-[#525666]">
          No {title.toLowerCase()} configured yet. Upload a PDF/Word/Excel document or add entries manually above.
        </div>
      ) : (
        <div className="divide-y divide-[#F1ECEE] rounded-2xl border border-[#EFE9EB] overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className={`px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                item.isActive ? 'bg-white' : 'bg-slate-50/80 opacity-80'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {editingId === item.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 px-2.5 py-1 rounded-lg border border-[#243B5A] text-xs text-[#243B5A]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveEdit(item.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#243B5A] text-white font-bold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2 py-1 rounded-lg border border-[#DDD5D7] text-[#525666]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-bold text-[#243B5A] truncate">{item.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.isActive
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.isActive ? 'Active' : 'Inactive'}
                    </span>
                    {item.sourceDocumentName && (
                      <span className="text-[10px] text-[#525666] hidden md:inline">
                        ({item.sourceDocumentName})
                      </span>
                    )}
                  </>
                )}
              </div>

              {editingId !== item.id && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditingId(item.id);
                      setEditingName(item.name);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DDD5D7] text-[#243B5A] font-semibold hover:bg-[#FAF7F8]"
                    title="Edit"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleActive(item)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold ${
                      item.isActive
                        ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    <span>{item.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold hover:bg-rose-100"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const JobConfigurationSettingsSection: React.FC<{
  onConfigUpdated?: () => void;
  onNotice?: (msg: string) => void;
}> = ({ onConfigUpdated, onNotice }) => {
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [roles, setRoles] = useState<CompanyJobConfigItem[]>([]);
  const [titles, setTitles] = useState<CompanyJobConfigItem[]>([]);
  const [error, setError] = useState('');

  const loadConfigs = async (notifyParent = false) => {
    setError('');
    try {
      const res = await api.getEmployerJobConfigs();
      setCompanyName(res.companyName || res.company?.name || null);
      setRoles(res.roles || []);
      setTitles(res.titles || []);
      if (notifyParent) {
        onConfigUpdated?.();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load company job configurations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfigs(false);
  }, []);

  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#A84F70]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-[#E9E4E5] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#243B5A]">Job Configuration</h2>
          <p className="text-xs text-[#525666] mt-0.5">
            Configure active <strong>Job Roles</strong> and <strong>Job Titles</strong> scoped specifically to{' '}
            <strong className="text-[#243B5A]">{companyName || 'your registered company'}</strong>. Only active options appear in Post a Job dropdowns.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      <ConfigSectionCard
        title="Job Roles"
        subtitle="Upload a PDF, Word (.doc/.docx), or Excel (.xls/.xlsx) file or manage your company's functional job roles manually."
        configType="JOB_ROLE"
        items={roles}
        icon={<Briefcase className="w-5 h-5 text-[#A84F70]" />}
        onRefresh={() => loadConfigs(true)}
        onNotice={onNotice}
      />

      <ConfigSectionCard
        title="Job Titles"
        subtitle="Upload a document or add approved job titles available when publishing job postings."
        configType="JOB_TITLE"
        items={titles}
        icon={<Tag className="w-5 h-5 text-[#243B5A]" />}
        onRefresh={() => loadConfigs(true)}
        onNotice={onNotice}
      />
    </div>
  );
};
