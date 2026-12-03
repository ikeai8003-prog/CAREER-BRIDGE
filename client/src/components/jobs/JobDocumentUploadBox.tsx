import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { JobDocumentMeta } from '../../types';

const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_EXTS = ['.pdf', '.doc', '.docx'];

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

interface JobDocumentUploadBoxProps {
  jobId?: string;
  document: JobDocumentMeta | null;
  onDocumentChange: (doc: JobDocumentMeta | null, removedExisting?: boolean) => void;
}

export const JobDocumentUploadBox: React.FC<JobDocumentUploadBoxProps> = ({
  jobId,
  document: docMeta,
  onDocumentChange,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  const validateAndUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setSuccess('');

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXTS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setError('Invalid file format. Only PDF (.pdf), DOC (.doc), and DOCX (.docx) files are accepted.');
      return;
    }
    if (file.size <= 0) {
      setError('Uploaded file appears empty.');
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setError(`File "${file.name}" exceeds the 10 MB size limit.`);
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadJobDocument(file, jobId);
      onDocumentChange(res.document, false);
      setSuccess(`"${res.document.originalFilename}" (${formatFileSize(res.document.fileSize)}) uploaded securely.`);
    } catch (err: any) {
      setError(err.message || 'Failed to upload document.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDownload = async () => {
    if (!docMeta) return;
    setBusyAction(true);
    setError('');
    try {
      const target = docMeta.id ? { docId: docMeta.id } : { jobId };
      const { blob, filename } = await api.fetchJobDocumentBlob(target, 'attachment');
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = docMeta.originalFilename || filename;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Could not download document.');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePreview = async () => {
    if (!docMeta) return;
    if (!docMeta.mimeType?.includes('pdf')) {
      // Browsers cannot natively render .doc/.docx inline; trigger secure download
      await handleDownload();
      return;
    }
    setBusyAction(true);
    setError('');
    try {
      const target = docMeta.id ? { docId: docMeta.id } : { jobId };
      const { blob } = await api.fetchJobDocumentBlob(target, 'inline');
      const url = URL.createObjectURL(blob);
      setPreviewBlobUrl(url);
    } catch (err: any) {
      setError(err.message || 'Unable to preview PDF document.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemove = async () => {
    if (!docMeta) return;
    setBusyAction(true);
    setError('');
    setSuccess('');
    try {
      if (docMeta.id && !jobId) {
        await api.deleteEmployerJobDocument(docMeta.id);
      }
      onDocumentChange(null, true);
      setSuccess('Uploaded document removed.');
    } catch (err: any) {
      setError(err.message || 'Failed to remove uploaded document.');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-[#E9E4E5] bg-[#FAF7F8] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-[#243B5A]">Upload Job Description (Optional)</h4>
          <p className="text-[11px] text-[#525666]">
            Accepted formats: PDF (.pdf), Word (.doc, .docx) • Max size: 10 MB
          </p>
        </div>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {docMeta ? (
        <div className="p-3.5 rounded-xl bg-white border border-[#E9E4E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F8E8ED] text-[#A84F70] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#243B5A] truncate">{docMeta.originalFilename}</div>
              <div className="text-[11px] text-[#525666]">
                {formatFileSize(docMeta.fileSize)} •{' '}
                {docMeta.mimeType?.includes('pdf') ? 'PDF Document' : 'Word Document'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyAction}
              onClick={handlePreview}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD5D7] text-[11px] font-bold text-[#243B5A] hover:bg-[#FAF7F8]"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{docMeta.mimeType?.includes('pdf') ? 'Preview' : 'Open File'}</span>
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD5D7] text-[11px] font-bold text-[#243B5A] hover:bg-[#FAF7F8]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              disabled={uploading || busyAction}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E8F0F8] text-[#243B5A] text-[11px] font-bold hover:bg-[#DCE7F2]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleRemove}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold hover:bg-rose-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            validateAndUpload(e.dataTransfer.files?.[0]);
          }}
          className={`p-6 rounded-xl border-2 border-dashed text-center transition-colors ${
            dragActive ? 'border-[#A84F70] bg-[#F8E8ED]/40' : 'border-[#DDD5D7] bg-white'
          }`}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2 text-xs text-[#243B5A]">
              <Loader2 className="w-6 h-6 animate-spin text-[#A84F70]" />
              <span className="font-bold">Validating &amp; uploading document securely...</span>
            </div>
          ) : (
            <div className="space-y-2">
              <UploadCloud className="w-7 h-7 text-[#A84F70] mx-auto" />
              <p className="text-xs font-semibold text-[#243B5A]">
                Drag and drop a PDF or Word document here, or{' '}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="text-[#A84F70] font-bold underline hover:text-[#8E3E5C]"
                >
                  browse files
                </button>
              </p>
              <p className="text-[11px] text-[#525666]">
                Stored securely off public URLs; candidates can preview/download inside the job listing.
              </p>
            </div>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => validateAndUpload(e.target.files?.[0])}
      />

      {previewBlobUrl && (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full h-[80vh] flex flex-col overflow-hidden border border-[#E9E4E5] shadow-2xl">
            <div className="px-5 py-3.5 border-b border-[#E9E4E5] flex items-center justify-between">
              <span className="text-xs font-bold text-[#243B5A]">
                Preview: {docMeta?.originalFilename}
              </span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewBlobUrl);
                  setPreviewBlobUrl(null);
                }}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F8] text-[#525666]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              src={previewBlobUrl}
              title={docMeta?.originalFilename || 'Job Description PDF Preview'}
              className="w-full flex-1 border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};

