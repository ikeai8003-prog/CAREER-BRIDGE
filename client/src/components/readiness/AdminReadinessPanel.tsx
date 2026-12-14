import React, { useEffect, useState } from 'react';
import api from '../../services/api';

const REASON: Record<string, string> = { SUBMITTED: 'Submitted', TIME_UP: 'Time ran out', VIOLATIONS: 'Ended by exam rules' };

/** Standard and Verified assessments with their integrity score. Read only. */
export const AdminReadinessPanel: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.getAdminReadiness().then((r) => setRows(r.assessments)).catch((e) => setError(e.message)); }, []);
  return (
    <section className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E9E4E5] shadow-card space-y-3 mb-5">
      <div>
        <h3 className="font-serif text-lg font-bold text-[#243B5A]">Readiness assessment integrity</h3>
        <p className="text-xs text-[#525666]">Latest 100 Standard and Verified assessments. Camera detection can be wrong (for example a child walking in), so treat events as a reason to ask, not as proof.</p>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {rows === null ? !error && <div className="cb-skeleton h-24 rounded-2xl" /> : rows.length === 0 ? <p className="text-sm text-[#4F6B8A]">No Standard or Verified assessments yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm text-left">
            <thead className="text-xs text-[#4F6B8A]"><tr>{['Candidate', 'Role', 'Mode', 'Score', 'Integrity', 'Events', 'Finished'].map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#F1E7EB]">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="py-2 pr-3">{r.email}</td>
                  <td className="py-2 pr-3">{r.targetRole} · {r.level}</td>
                  <td className="py-2 pr-3">{r.mode === 'VERIFIED' ? 'Verified' : 'Standard'}</td>
                  <td className="py-2 pr-3 tabular-nums">{r.score}</td>
                  <td className={`py-2 pr-3 tabular-nums font-semibold ${r.integrity >= 85 ? 'text-emerald-700' : r.integrity >= 60 ? 'text-amber-700' : 'text-rose-700'}`}>{r.integrity}</td>
                  <td className="py-2 pr-3">{r.events.map((e: any) => `${e.label} ×${e.count}`).join(', ') || 'None'}</td>
                  <td className="py-2 pr-3">{REASON[r.endReason]} · {new Date(r.submittedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
