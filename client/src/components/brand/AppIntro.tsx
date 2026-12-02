import React, { useEffect, useMemo, useRef, useState } from 'react';
import logoUrl from '../../assets/brand/careerbridge-logo.webp';
import { LOGO_REGIONS, LOGO_W, LOGO_H, STAR_CENTER, clipPolygon } from './logoRegions';
import './AppIntro.css';

const FULL_MS = 3300;      // full animation
const REDUCED_MS = 900;    // reduced-motion: static logo
const EXIT_MS = 550;
const MAX_WAIT_MS = 10000; // after the animation starts (<= 2.5 s image wait), never block the app longer than this
const SESSION_KEY = 'cb_intro_shown';

const LAYERS: { key: keyof typeof LOGO_REGIONS; cls: string }[] = [
  { key: 'illus', cls: 'L-illus m-radial' },
  { key: 'bridge', cls: 'L-bridge m-wipe' },
  { key: 'swoosh', cls: 'L-swoosh m-wipe' },
  { key: 'career', cls: 'L-career m-wipe' },
  { key: 'brand', cls: 'L-brand m-wipe' },
  { key: 't1', cls: 'L-t1' },
  { key: 't2', cls: 'L-t2' },
  { key: 't3', cls: 'L-t3' },
  { key: 'star', cls: 'L-star' },
];

const SPARKS = [
  [-62, -30, 1], [58, -38, 1], [70, 18, 0], [-48, 42, 0], [8, -66, 1], [30, 60, 0],
] as const;

const DUST = [[18, 70, 0], [34, 78, .6], [62, 74, 1.1], [80, 68, .3], [72, 28, 1.6], [22, 26, 2]] as const;

const safeSession = {
  get: () => { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } },
  set: () => { try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* storage blocked */ } },
};

interface AppIntroProps {
  /** True once the app has finished its initial loading (e.g. auth check). */
  ready: boolean;
  /** Show even if already shown this session (used by tests / previews). */
  force?: boolean;
}

/**
 * Logo loading intro. Plays once per browser/app session while the app loads underneath.
 * Exits when the animation has played AND the app is ready (or on tap / key press).
 */
export const AppIntro: React.FC<AppIntroProps> = ({ ready, force = false }) => {
  const [visible, setVisible] = useState(() => force || (!safeSession.get() && import.meta.env.MODE !== 'test'));
  const [exiting, setExiting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  // Start only once the logo image is decoded, so a slow first launch does not play the animation unseen.
  const [imgReady, setImgReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useMemo(() => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  }, []);
  const minMs = reduced ? REDUCED_MS : FULL_MS;

  useEffect(() => {
    if (!visible) return;
    let done = false;
    const go = () => { if (!done) { done = true; setImgReady(true); } };
    const img = new Image();
    img.onload = go; img.onerror = go;
    img.src = logoUrl;
    if (img.complete) go();
    const fallback = window.setTimeout(go, 2500);      // never wait more than 2.5 s for the image
    return () => { done = true; window.clearTimeout(fallback); };
  }, [visible]);

  // clock for the loading bar and exit timing (starts when the animation actually starts)
  useEffect(() => {
    if (!visible || !imgReady) return;
    const start = Date.now();
    const id = window.setInterval(() => setElapsed(Date.now() - start), 100);
    return () => window.clearInterval(id);
  }, [visible, imgReady]);

  // start the comet (SMIL) together with the bridge wipe
  useEffect(() => {
    if (!visible || reduced || !imgReady) return;
    const t = window.setTimeout(() => {
      rootRef.current?.querySelectorAll<SVGAnimationElement>('.mot').forEach((m) => {
        if (typeof m.beginElement === 'function') m.beginElement();
      });
    }, 700);
    return () => window.clearTimeout(t);
  }, [visible, reduced, imgReady]);

  // exit when played + ready, or after the safety timeout
  useEffect(() => {
    if (!visible || exiting) return;
    if ((elapsed >= minMs && ready) || elapsed >= MAX_WAIT_MS) setExiting(true);
  }, [elapsed, ready, minMs, visible, exiting]);

  useEffect(() => {
    if (!exiting) return;
    safeSession.set();
    const t = window.setTimeout(() => setVisible(false), reduced ? 250 : EXIT_MS);
    return () => window.clearTimeout(t);
  }, [exiting, reduced]);

  // keyboard skip
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) setExiting(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible) return null;

  const progress = ready && elapsed >= minMs ? 100 : Math.min(ready ? 95 : 88, (elapsed / minMs) * (ready ? 95 : 88));
  const [sx, sy] = STAR_CENTER;

  return (
    <div
      ref={rootRef}
      className={`cb-intro ${imgReady ? 'play' : ''} ${reduced ? 'reduced' : ''} ${exiting ? 'exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="CareerBridge is loading. Pause. Prepare. Progress."
      onClick={() => setExiting(true)}
      data-testid="app-intro"
    >
      <div className="orb a" /><div className="orb b" />
      {DUST.map(([l, t, d], i) => (
        <div key={i} className="dust" style={{ left: `${l}%`, top: `${t}%`, ['--d' as any]: `${d}s` }} />
      ))}

      <div className="logo" aria-hidden="true">
        <div className="glow" />
        {LAYERS.map(({ key, cls }) => (
          <div
            key={key}
            className={`layer ${cls}`}
            style={{
              backgroundImage: `url(${logoUrl})`,
              clipPath: clipPolygon(LOGO_REGIONS[key]),
              WebkitClipPath: clipPolygon(LOGO_REGIONS[key]),
              ...(key === 'star' ? { transformOrigin: `${(sx / LOGO_W) * 100}% ${(sy / LOGO_H) * 100}%` } : {}),
            }}
          />
        ))}
        <div className="shimmer" />

        <svg className="fx" viewBox={`0 0 ${LOGO_W} ${LOGO_H}`}>
          <defs>
            <radialGradient id="cbSparkG"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="#FFD6EC" /><stop offset="1" stopColor="#C2387F" stopOpacity="0" /></radialGradient>
            <radialGradient id="cbHaloG"><stop offset="0" stopColor="#FFE3A6" stopOpacity=".95" /><stop offset=".5" stopColor="#F7B84B" stopOpacity=".35" /><stop offset="1" stopColor="#F7B84B" stopOpacity="0" /></radialGradient>
            <filter id="cbSoft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3" /></filter>
            <path id="cbTrail" d="M95 498 C190 410 330 352 470 395 C520 410 560 425 600 418 C760 392 980 392 1180 447" />
          </defs>
          <g opacity="0">
            <circle r="22" fill="url(#cbSparkG)" opacity=".75" />
            <circle r="6" fill="#fff" filter="url(#cbSoft)" />
            <circle r="3.2" fill="#fff" />
            <animateMotion className="mot" dur="1150ms" begin="indefinite" fill="freeze" keyPoints="0;0.49;1" keyTimes="0;0.43;1" calcMode="linear">
              <mpath href="#cbTrail" />
            </animateMotion>
            <animate className="mot" attributeName="opacity" dur="1150ms" begin="indefinite" fill="freeze" values="0;1;1;0" keyTimes="0;0.08;0.85;1" />
          </g>
          <circle className="halo" cx={sx} cy={sy} r="46" fill="url(#cbHaloG)" />
          <circle className="halo2" cx={sx} cy={sy} r="30" fill="url(#cbHaloG)" />
          <g fill="#F7B84B">
            {SPARKS.map(([dx, dy, big], i) => (
              <path
                key={i}
                className="spark-p"
                style={{ ['--dx' as any]: `${dx}px`, ['--dy' as any]: `${dy}px` }}
                d={big ? `M${sx} ${sy - 6}l2 4 4 2-4 2-2 4-2-4-4-2 4-2z` : `M${sx} ${sy - 4}l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z`}
              />
            ))}
            <circle className="spark-p" style={{ ['--dx' as any]: '-70px', ['--dy' as any]: '6px' }} cx={sx} cy={sy} r="2.4" fill="#FFD6EC" />
            <circle className="spark-p" style={{ ['--dx' as any]: '44px', ['--dy' as any]: '-60px' }} cx={sx} cy={sy} r="2" fill="#fff" />
          </g>
        </svg>
      </div>

      <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <i style={{ width: `${progress}%` }} />
      </div>
      <div className="caption">Preparing your comeback space…</div>
    </div>
  );
};
