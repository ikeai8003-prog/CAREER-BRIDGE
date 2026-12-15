import { useCallback, useEffect, useRef, useState } from 'react';
import api, { ReadinessAnswer, ReadinessPaper } from '../../services/api';
import { closeMedia, openMedia, Proctor } from '../../services/proctor';

export const canFullscreen = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
export const enterFullscreen = () => (canFullscreen() && !document.fullscreenElement ? document.documentElement.requestFullscreen().catch(() => {}) : Promise.resolve());
export const leaveFullscreen = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };

const MESSAGES: Record<string, string> = {
  tab_switch: 'You left the exam window.', fullscreen_exit: 'You left full screen.', copy_paste: 'Copy and paste are turned off in this exam.',
  face_missing: 'We cannot see your face. Please look at the screen.', multiple_faces: 'Someone else is in view.', look_away: 'Please keep looking at the screen.',
  phone_detected: 'A phone or book is in view. Please put it away.', talking: 'Please do not talk during the exam.',
  camera_off: 'Your camera is off or covered.', mic_off: 'Your microphone is off.',
  detector_error: 'The camera check stopped working. You can continue, and this is noted in your report.',
};

/**
 * Detects leaving the window in every mode (recorded only in Practice). Standard adds full screen and copy/paste rules,
 * Verified adds the camera. The server counts violations and decides when the exam is over.
 */
export function useExamGuards(paper: ReadinessPaper, getAnswers: () => ReadinessAnswer[], onEnded: () => void) {
  const enforced = paper.mode !== 'PRACTICE';
  const [warning, setWarning] = useState<string | null>(null);
  const [violations, setViolations] = useState(paper.violations);
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  const [cameraOn, setCameraOn] = useState(false);
  const ref = useRef({ getAnswers, onEnded, lastCounted: 0, active: true });
  ref.current.getAnswers = getAnswers;
  ref.current.onEnded = onEnded;

  const report = useCallback((type: string, durationMs = 0) => {
    const r = ref.current;
    if (!r.active) return;
    if (type === 'tab_switch' || type === 'fullscreen_exit') {   // one action can cause both: count it once
      if (Date.now() - r.lastCounted < 2000) return;
      r.lastCounted = Date.now();
    }
    if (enforced) setWarning(MESSAGES[type]);
    api.reportReadinessEvent(paper.id, type, durationMs, r.getAnswers()).then((e) => {
      setViolations(e.violations);
      if (e.counted) setWarning(`${MESSAGES[type]} Warning ${e.violations} of ${e.maxViolations}: the exam ends at ${e.maxViolations}.`);
      if (e.ended && r.active) { r.active = false; r.onEnded(); }
    }).catch(() => {});   // offline: the exam itself must go on
  }, [paper.id, enforced]);

  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>;
    // wait a moment: a reload also hides the page, but then this never runs and the server counts the reload instead
    const later = (fn: () => void) => { clearTimeout(wait); wait = setTimeout(fn, 300); };
    const onVisibility = () => { if (document.hidden) later(() => report('tab_switch')); };
    const onBlur = () => later(() => { if (document.hidden || !document.hasFocus()) report('tab_switch'); });
    const onFull = () => { const on = !!document.fullscreenElement; setFull(on); if (!on) report('fullscreen_exit'); };
    const block = (e: Event) => { e.preventDefault(); if (e.type !== 'contextmenu') report('copy_paste'); };
    const blocked = ['copy', 'cut', 'paste', 'drop', 'contextmenu'];
    document.addEventListener('visibilitychange', onVisibility);
    if (enforced) {
      window.addEventListener('blur', onBlur);
      document.addEventListener('fullscreenchange', onFull);
      blocked.forEach((t) => document.addEventListener(t, block));
    }
    return () => {
      clearTimeout(wait);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFull);
      blocked.forEach((t) => document.removeEventListener(t, block));
    };
  }, [enforced, report]);

  useEffect(() => {
    if (paper.mode !== 'VERIFIED') return;
    let gone = false;
    const p = new Proctor(() => {}, report);
    openMedia()
      .then(() => { if (gone) { closeMedia(); return undefined; } setCameraOn(true); return p.start(); })
      .catch(() => { if (!gone) report('detector_error'); });
    return () => { gone = true; p.stop(); closeMedia(); };
  }, [paper.mode, report]);

  const stop = useCallback(() => { ref.current.active = false; }, []);
  const resume = useCallback(() => { ref.current.active = true; }, []);
  return { enforced, warning, clearWarning: () => setWarning(null), violations, needsFullscreen: enforced && canFullscreen() && !full, cameraOn, stop, resume };
}
