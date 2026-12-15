import React, { useEffect, useState } from 'react';
import { Download, Eye, Loader2, RefreshCw, X, AlertCircle } from 'lucide-react';
import api from '../../services/api';

interface PrivateImagePreviewProps {
  communityId: string;
  attachmentId: string;
  filename: string;
  compact?: boolean;
}

export const PrivateImagePreview: React.FC<PrivateImagePreviewProps> = ({
  communityId,
  attachmentId,
  filename,
  compact = false,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const loadImage = async () => {
    setLoading(true);
    setError(null);
    try {
      const blob = await api.fetchCommunityAttachmentBlob(communityId, attachmentId, false);
      const url = URL.createObjectURL(blob);
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } catch (err: any) {
      setError(err.message || 'Image unavailable');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const blob = await api.fetchCommunityAttachmentBlob(communityId, attachmentId, false);
        if (!mounted) return;
        const url = URL.createObjectURL(blob);
        setObjectUrl(url);
        setError(null);
      } catch (err: any) {
        if (mounted) setError(err.message || 'Image unavailable');
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [communityId, attachmentId]);

  const handleDownload = async () => {
    try {
      const blob = await api.fetchCommunityAttachmentBlob(communityId, attachmentId, true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'community-image.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || 'Unable to download image.');
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center rounded-xl bg-slate-100 border border-[#E9E4E5] ${compact ? 'w-28 h-20' : 'w-44 h-32'}`}>
        <Loader2 className="w-4 h-4 animate-spin text-[#A84F70]" />
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-center gap-2">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate max-w-[160px]">{error || 'Image unavailable'}</span>
        <button type="button" onClick={loadImage} className="text-[#243B5A] hover:underline font-bold inline-flex items-center gap-1">
          <RefreshCw className="w-3 h-3" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="group relative inline-block rounded-xl overflow-hidden border border-[#E9E4E5] bg-[#FFFCFA]">
        <img
          src={objectUrl}
          alt={filename}
          onClick={() => setIsLightboxOpen(true)}
          className={`object-cover cursor-pointer ${compact ? 'max-h-36 max-w-[200px]' : 'max-h-52 max-w-[280px]'}`}
        />
        <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => setIsLightboxOpen(true)}
            title="Full-screen preview"
            className="p-1.5 rounded-lg bg-[#243B5A]/90 text-white hover:bg-[#1B2E46] shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Download image"
            className="p-1.5 rounded-lg bg-white/95 text-[#243B5A] hover:bg-[#F8E8ED] border border-[#E9E4E5] shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {isLightboxOpen && (
        <div className="fixed inset-0 z-[80] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#E9E4E5]">
            <div className="px-5 py-3 border-b border-[#E9E4E5] flex items-center justify-between bg-[#FFFCFA]">
              <span className="text-xs font-bold text-[#243B5A] truncate">{filename}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-3 py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#1B2E46]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(false)}
                  aria-label="Close image preview"
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-[#525666]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-950/90 flex items-center justify-center max-h-[78vh] overflow-auto">
              <img src={objectUrl} alt={filename} className="max-h-[70vh] max-w-full object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
