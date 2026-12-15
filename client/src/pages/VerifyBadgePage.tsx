import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Loader2 } from 'lucide-react';
import api from '../services/api';

/** Public page: anyone with the link can check a CareerBridge badge is genuine and unchanged. */
export const VerifyBadgePage: React.FC<{ badgeId: string }> = ({ badgeId }) => {
  const [r, setR] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.verifyBadge(badgeId).then(setR).catch((e) => setError(e.message || 'Badge not found')); }, [badgeId]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full p-6 rounded-3xl bg-white border border-[#E9E4E5] shadow-sm text-center space-y-3">
        {!r && !error && <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#A84F70]" />}
        {error && (<><ShieldAlert className="w-12 h-12 mx-auto text-rose-600" /><p className="font-bold text-[#243B5A]">This badge could not be found.</p></>)}
        {r && (
          <>
            {r.valid ? <ShieldCheck className="w-14 h-14 mx-auto text-emerald-600" /> : <ShieldAlert className="w-14 h-14 mx-auto text-rose-600" />}
            <p className={`text-lg font-bold ${r.valid ? 'text-emerald-700' : 'text-rose-700'}`}>
              {r.valid ? 'Genuine CareerBridge badge' : r.revoked ? 'This badge was withdrawn' : 'This badge has been changed and is not valid'}
            </p>
            <div className="text-sm text-[#292D35] space-y-1">
              <p><strong>{r.payload.name}</strong> is job-ready for <strong>{r.payload.targetRole}</strong></p>
              <p>{r.payload.pathTitle} · final exam {r.payload.finalScore}/{r.payload.finalTotal}</p>
              {r.payload.modulesPassed?.length > 0 && <p className="text-xs text-[#4F6B8A]">Modules passed: {r.payload.modulesPassed.join(', ')}</p>}
              <p className="text-xs text-[#4F6B8A]">Issued {new Date(r.payload.issuedAt).toLocaleDateString()} by CareerBridge</p>
            </div>
            <p className="text-[11px] text-gray-500 break-all">Signature ({r.algorithm}): {r.signature}</p>
          </>
        )}
      </div>
    </div>
  );
};
