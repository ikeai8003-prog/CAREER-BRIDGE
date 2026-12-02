import React, { useEffect, useMemo, useState } from 'react';
import { FileText } from 'lucide-react';

/**
 * Shown while a report is being analysed. The file preview gets a moving scan line, and the stage list
 * advances on a timer as a guide only: no stage is shown as finished until the real result arrives
 * (this component simply disappears then).
 */
const STAGES = {
  report: ['Uploading securely', 'Reading the report with NVIDIA vision', 'Comparing results with the report’s ranges', 'Writing a simple explanation'],
  resume: ['Uploading securely', 'Reading your resume', 'Checking dates and career gaps', 'Preparing your plan'],
};
const STAGE_AT_MS = [0, 1500, 7000, 11000];

export const ReportScanning: React.FC<{ file: File; kind?: 'report' | 'resume' }> = ({ file, kind = 'report' }) => {
  const isImage = file.type.startsWith('image/');
  const url = useMemo(() => (isImage ? URL.createObjectURL(file) : null), [file, isImage]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timers = STAGE_AT_MS.slice(1).map((ms, i) => window.setTimeout(() => setStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="cb-rise max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-bl-md bg-white border border-[#EADFF0] p-3 shadow-sm" role="status" aria-live="polite">
      <div className="flex gap-3">
        <div className="cb-scan relative w-24 h-32 shrink-0 rounded-lg overflow-hidden bg-[#F7F2F8] border border-[#EADFF0] flex items-center justify-center">
          {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <FileText className="w-10 h-10 text-[#A84F70]" />}
          <span className="cb-scan-line" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[#471C6B] cb-shimmer-text">Analysing {file.name}</p>
          <ol className="mt-2 space-y-1.5">
            {STAGES[kind].map((label, i) => (
              <li key={label} className={`flex items-center gap-2 text-xs transition-opacity duration-300 ${i > stage ? 'opacity-35' : 'opacity-100'}`}>
                <span className={`w-2 h-2 rounded-full ${i < stage ? 'bg-[#C3317A]/40' : i === stage ? 'bg-[#C3317A] cb-pulse-dot' : 'bg-gray-300'}`} />
                <span className={i === stage ? 'text-[#243B5A] font-medium' : 'text-gray-500'}>{label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[10px] text-gray-400">Your file is read once and not stored.</p>
        </div>
      </div>
    </div>
  );
};
