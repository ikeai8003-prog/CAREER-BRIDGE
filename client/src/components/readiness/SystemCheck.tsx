import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cameraElement, closeMedia, openMedia, Proctor, ProctorStatus, verifiedModeProblem } from '../../services/proctor';

export const CameraPreview: React.FC<{ className?: string }> = ({ className }) => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const v = cameraElement();
    if (!v || !box.current) return;
    v.className = 'w-full h-full object-cover -scale-x-100';
    box.current.appendChild(v);
    v.play().catch(() => {});
    return () => v.remove();
  }, []);
  return <div ref={box} aria-label="Your camera" className={`overflow-hidden bg-slate-900 ${className || ''}`} />;
};

const Step: React.FC<{ ok: boolean; children: React.ReactNode }> = ({ ok, children }) => (
  <li className="flex items-start gap-2 text-sm text-[#243B5A]">
    {ok ? <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" aria-label="Done" /> : <Circle className="w-5 h-5 shrink-0 text-gray-400" aria-label="Not done" />}
    <div className="flex-1">{children}</div>
  </li>
);

/** Consent, then camera, microphone and face check. The camera stays on for the exam; the page closes it afterwards. */
export const SystemCheck: React.FC<{ onReady: (ready: boolean) => void }> = ({ onReady }) => {
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'starting' | 'running'>('idle');
  const [status, setStatus] = useState<ProctorStatus | null>(null);
  const [faceOk, setFaceOk] = useState(false);
  const [error, setError] = useState<string | null>(verifiedModeProblem());
  const proctor = useRef<Proctor | null>(null);
  const good = useRef(0);
  const mounted = useRef(true);
  const blocked = verifiedModeProblem() !== null;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; proctor.current?.stop(); }; }, []);
  useEffect(() => { onReady(consent && faceOk); }, [consent, faceOk, onReady]);

  const start = async () => {
    setPhase('starting'); setError(null);
    try {
      await openMedia();
      const p = new Proctor((s) => {
        setStatus(s);
        good.current = s.faces === 1 && !s.dark ? good.current + 1 : 0;
        if (good.current >= 12) setFaceOk(true);   // about 3 seconds
      });
      proctor.current = p;
      await p.start().catch(() => { throw new Error('Face detection could not start on this computer. Please choose Practice or Standard.'); });
      if (mounted.current) setPhase('running');
      else { p.stop(); closeMedia(); }
    } catch (e: any) { closeMedia(); if (mounted.current) { setError(e.message); setPhase('idle'); } }
  };
  const hint = !status || status.faces === null ? 'Looking for your face…' : status.dark ? 'The picture is too dark. Turn on a light.'
    : status.faces === 0 ? 'No face found. Look at the screen.' : status.faces > 1 ? 'Only you should be in view.' : faceOk ? 'Face found. Sit like this during the exam.' : 'Hold still…';

  return (
    <section aria-label="System check" className="p-4 rounded-xl border border-[#E9E4E5] bg-[#FFFCFA] space-y-3">
      <h2 className="font-bold text-[#243B5A]">System check</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <ol className="space-y-3">
          <Step ok={consent}>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={consent} disabled={blocked || phase !== 'idle'} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
              <span>I agree that my camera and microphone are used during this exam to check for a missing or second face, looking away, a phone or book, and talking.
                The check runs on this computer. No photo, video or sound is saved or sent. CareerBridge admins can see my score and which events were noticed.</span>
            </label>
          </Step>
          <Step ok={phase === 'running'}>
            Camera and microphone
            {phase !== 'running' && (
              <button type="button" disabled={!consent || blocked || phase === 'starting'} onClick={start}
                className="mt-1 min-h-[44px] px-4 rounded-full bg-[#243B5A] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50">
                {phase === 'starting' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />} {phase === 'starting' ? 'Starting…' : 'Turn on'}
              </button>
            )}
            {phase === 'running' && <div className="h-2 mt-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden><div className="h-full bg-emerald-600" style={{ width: `${Math.min(100, (status?.level || 0) * 600)}%` }} /></div>}
          </Step>
          <Step ok={faceOk}>Your face is clearly visible{phase === 'running' && <p role="status" className="text-[#4F6B8A]">{hint}</p>}</Step>
        </ol>
        {phase === 'running' && <CameraPreview className="rounded-xl aspect-[4/3]" />}
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </section>
  );
};
