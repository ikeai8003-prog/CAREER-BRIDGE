import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExternalLink, Info, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeOptionalPlayerProps {
  videoId?: string;
  externalVideoId: string;
  title: string;
  durationSeconds?: number;
  previewOnly?: boolean;
  onValidationResult?: (res: { ready: boolean; error?: string }) => void;
  onProgressUpdated?: (data: any) => void;
}

const YT_ERROR_MESSAGES: Record<number, string> = {
  2: 'Invalid YouTube video ID or malformed parameters.',
  5: 'YouTube HTML5 player playback error.',
  100: 'YouTube video was removed, deleted, or marked Private.',
  101: 'Video owner disabled embedding outside youtube.com.',
  150: 'Video owner disabled embedding outside youtube.com (Restricted).',
};

export const YouTubeOptionalPlayer: React.FC<YouTubeOptionalPlayerProps> = ({
  videoId,
  externalVideoId,
  title,
  durationSeconds = 0,
  previewOnly = false,
  onValidationResult,
  onProgressUpdated,
}) => {
  const reactId = useId();
  const iframeDomId = useMemo(() => `yt-player-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [reactId]);
  const playerRef = useRef<any>(null);
  const pollTimerRef = useRef<any>(null);
  const lastReportedSecRef = useRef<number>(0);

  const [playerReady, setPlayerReady] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [observedPct, setObservedPct] = useState(0);

  const embedSrc = useMemo(() => {
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      enablejsapi: '1',
    });
    if (typeof window !== 'undefined' && window.location?.origin) {
      params.set('origin', window.location.origin);
    }
    return `https://www.youtube.com/embed/${externalVideoId}?${params.toString()}`;
  }, [externalVideoId]);

  useEffect(() => {
    setErrorMsg(null);
    setPlayerReady(false);
    setIframeLoaded(false);
  }, [externalVideoId]);

  useEffect(() => {
    if (!iframeLoaded) return;
    let mounted = true;

    const attachApi = () => {
      if (!mounted || !window.YT?.Player) return;
      const el = document.getElementById(iframeDomId);
      if (!el) return;

      if (playerRef.current?.destroy) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
      }

      playerRef.current = new window.YT.Player(iframeDomId, {
        events: {
          onReady: () => {
            if (!mounted) return;
            setPlayerReady(true);
            setErrorMsg(null);
            onValidationResult?.({ ready: true });
          },
          onError: (evt: any) => {
            if (!mounted) return;
            const code = Number(evt?.data || 0);
            const msg = YT_ERROR_MESSAGES[code] || `YouTube IFrame playback error (code ${code}).`;
            setErrorMsg(msg);
            setPlayerReady(false);
            onValidationResult?.({ ready: false, error: msg });
          },
          onStateChange: (evt: any) => {
            if (!mounted || previewOnly || !videoId) return;
            if (evt?.data === 1 && !pollTimerRef.current) {
              pollTimerRef.current = setInterval(async () => {
                try {
                  const p = playerRef.current;
                  if (!p || typeof p.getCurrentTime !== 'function') return;
                  const cur = Math.floor(p.getCurrentTime() || 0);
                  const dur = Math.floor(p.getDuration?.() || durationSeconds || 0);
                  const prev = lastReportedSecRef.current;
                  const deltas = cur > prev && cur - prev <= 15 ? [{ startSecond: prev, endSecond: cur }] : [];
                  lastReportedSecRef.current = cur;
                  const res = await api.saveVideoProgress(videoId, {
                    currentPositionSeconds: cur,
                    watchedDeltas: deltas,
                    durationSeconds: dur,
                    deviceId: 'youtube-iframe',
                  });
                  if (res?.videoProgress) {
                    setObservedPct(res.videoProgress.completionPercentage || 0);
                    onProgressUpdated?.(res);
                  }
                } catch {
                  // ignore transient
                }
              }, 8000);
            } else if ((evt?.data === 2 || evt?.data === 0) && pollTimerRef.current) {
              clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }
          },
        },
      });
    };

    if (typeof window !== 'undefined') {
      if (window.YT?.Player) {
        attachApi();
      } else {
        const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
        if (!existingScript) {
          const tag = document.createElement('script');
          tag.src = 'https://www.youtube.com/iframe_api';
          document.head.appendChild(tag);
        }
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prevReady?.();
          attachApi();
        };
      }
    }

    return () => {
      mounted = false;
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (playerRef.current?.destroy) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
      }
    };
  }, [iframeLoaded, iframeDomId, videoId, previewOnly]);

  return (
    <div className="space-y-3" data-testid="youtube-optional-player">
      <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>Optional Supplementary Lesson • Provider-Observed YouTube Playback.</strong> Does not count toward mandatory 90% required completion.
          </span>
        </div>
        {!previewOnly && observedPct > 0 && (
          <span className="font-bold text-amber-800">{Math.round(observedPct)}% Provider-Observed</span>
        )}
      </div>

      <div className="relative rounded-3xl overflow-hidden bg-slate-950 border border-[#E9E4E5] aspect-video">
        <iframe
          id={iframeDomId}
          title={title}
          src={embedSrc}
          onLoad={() => setIframeLoaded(true)}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {playerReady && !errorMsg && (
        <div className="text-[11px] text-emerald-700 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            YouTube IFrame Player API ready & embeddable
          </span>
          <a
            href={`https://www.youtube.com/watch?v=${externalVideoId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#243B5A] font-semibold hover:underline"
          >
            <span>Open on YouTube</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
};
