import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize2,
  Bookmark,
  FileText,
  Languages,
  Search,
  CheckCircle2,
  Trash2,
  Plus,
  Clock,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../../services/api';

const EMPTY_LIST: any[] = [];

export interface TranscriptCue {
  index: number;
  startSeconds: number;
  endSeconds: number;
  timestampLabel: string;
  text: string;
}

export interface AudioTrackOption {
  id: string;
  languageCode: string;
  languageLabel: string;
  isDefault?: boolean;
  streamUrl: string;
}

export interface SubtitleTrackOption {
  id: string;
  languageCode: string;
  languageLabel: string;
  isDefault?: boolean;
  vttUrl: string;
}

export interface ControlledHlsVideoPlayerProps {
  videoId: string;
  title: string;
  hlsManifestUrl: string;
  thumbnailUrl?: string | null;
  durationSeconds: number;
  availableQualities?: string[];
  audioTracks?: AudioTrackOption[];
  subtitleTracks?: SubtitleTrackOption[];
  initialTranscriptCues?: TranscriptCue[];
  initialActiveSubtitleLanguage?: string;
  initialPositionSeconds?: number;
  initialSyncVersion?: number;
  initialCompletionPercentage?: number;
  initialCompletionStatus?: string;
  preferences?: {
    preferredAudioLanguage?: string;
    preferredSubtitleLanguage?: string | null;
    preferredPlaybackSpeed?: number;
    preferredQuality?: string;
    weeklyGoalMinutes?: number;
  };
  initialBookmarks?: any[];
  initialNotes?: any[];
  previewMode?: boolean;
  onProgressUpdated?: (progressData: any) => void;
  onSavePreferences?: (prefs: any) => Promise<any>;
}

function getOrCreateDeviceId(): string {
  try {
    const key = 'careerbridge_learning_device_id';
    let id = localStorage.getItem(key);
    if (!id) {
      id = `web-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'web-default';
  }
}

export function formatTimeLabel(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ControlledHlsVideoPlayer: React.FC<ControlledHlsVideoPlayerProps> = ({
  videoId,
  title,
  hlsManifestUrl,
  thumbnailUrl,
  durationSeconds,
  availableQualities = ['auto'],
  audioTracks = EMPTY_LIST,
  subtitleTracks = EMPTY_LIST,
  initialTranscriptCues = EMPTY_LIST,
  initialActiveSubtitleLanguage = '',
  initialPositionSeconds = 0,
  initialSyncVersion = 1,
  initialCompletionPercentage = 0,
  initialCompletionStatus = 'NOT_STARTED',
  preferences,
  initialBookmarks = EMPTY_LIST,
  initialNotes = EMPTY_LIST,
  previewMode = false,
  onProgressUpdated,
  onSavePreferences,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioOverlayRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialPositionSeconds || 0);
  const [knownDuration, setKnownDuration] = useState(durationSeconds || 0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(preferences?.preferredPlaybackSpeed || 1.0);
  const [selectedQuality, setSelectedQuality] = useState<string>(preferences?.preferredQuality || 'auto');
  const [hlsLevels, setHlsLevels] = useState<Array<{ index: number; label: string }>>([]);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1.0);

  const [selectedAudioLang, setSelectedAudioLang] = useState<string>(
    preferences?.preferredAudioLanguage || audioTracks.find((t) => t.isDefault)?.languageCode || audioTracks[0]?.languageCode || 'default'
  );
  const [selectedSubtitleLang, setSelectedSubtitleLang] = useState<string>(
    preferences?.preferredSubtitleLanguage !== undefined
      ? (preferences.preferredSubtitleLanguage || 'off')
      : (initialActiveSubtitleLanguage || subtitleTracks.find((s) => s.isDefault)?.languageCode || 'off')
  );

  const [completionPct, setCompletionPct] = useState(initialCompletionPercentage || 0);
  const [completionStatus, setCompletionStatus] = useState(initialCompletionStatus || 'NOT_STARTED');
  const [syncVersion, setSyncVersion] = useState(initialSyncVersion || 1);
  const [resumePromptVisible, setResumePromptVisible] = useState((initialPositionSeconds || 0) > 5 && !previewMode);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [activeSideTab, setActiveSideTab] = useState<'transcript' | 'bookmarks' | 'notes' | 'settings'>('transcript');
  const [transcriptCues, setTranscriptCues] = useState<TranscriptCue[]>(initialTranscriptCues);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [bookmarks, setBookmarks] = useState<any[]>(initialBookmarks);
  const [newBookmarkTitle, setNewBookmarkTitle] = useState('');
  const [notes, setNotes] = useState<any[]>(initialNotes);
  const [noteTopic, setNoteTopic] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSearch, setNoteSearch] = useState('');

  // Interval tracking refs (strict anti-skip accumulator)
  const lastTrackedSecondRef = useRef<number | null>(null);
  const pendingDeltasRef = useRef<Array<{ startSecond: number; endSecond: number }>>([]);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);

  useEffect(() => {
    setBookmarks(initialBookmarks);
  }, [initialBookmarks, videoId]);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes, videoId]);

  useEffect(() => {
    setTranscriptCues(initialTranscriptCues);
  }, [initialTranscriptCues, videoId]);

  useEffect(() => {
    setCompletionPct(initialCompletionPercentage || 0);
    setCompletionStatus(initialCompletionStatus || 'NOT_STARTED');
    setSyncVersion(initialSyncVersion || 1);
    setKnownDuration(durationSeconds || 0);
    setCurrentTime(initialPositionSeconds || 0);
    setResumePromptVisible((initialPositionSeconds || 0) > 5 && !previewMode);
    pendingDeltasRef.current = [];
    lastTrackedSecondRef.current = null;
  }, [videoId]);

  // Initialize HLS.js or native video stream
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !hlsManifestUrl) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsRef.current = hls;
      hls.loadSource(hlsManifestUrl);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        const mapped = (data.levels || []).map((lvl: any, idx: number) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setHlsLevels(mapped);
        if (selectedQuality !== 'auto') {
          const match = mapped.find((l) => l.label === selectedQuality);
          if (match) hls.currentLevel = match.index;
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = hlsManifestUrl;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [hlsManifestUrl]);

  // Apply playback rate
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
    if (audioOverlayRef.current) {
      audioOverlayRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Handle subtitle track visibility on <video>
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const tracks = videoEl.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      track.mode = selectedSubtitleLang !== 'off' && track.language === selectedSubtitleLang ? 'showing' : 'disabled';
    }
  }, [selectedSubtitleLang, subtitleTracks]);

  // Synchronize external uploaded audio track (when chosen track has streamUrl)
  const activeExternalAudio = useMemo(
    () => audioTracks.find((t) => t.languageCode === selectedAudioLang),
    [audioTracks, selectedAudioLang]
  );

  useEffect(() => {
    const videoEl = videoRef.current;
    const audioEl = audioOverlayRef.current;
    if (!videoEl) return;
    if (activeExternalAudio && audioEl) {
      videoEl.muted = true;
      audioEl.volume = muted ? 0 : volume;
      audioEl.currentTime = videoEl.currentTime;
      if (!videoEl.paused) {
        audioEl.play().catch(() => {});
      }
    } else {
      videoEl.muted = muted;
      videoEl.volume = volume;
      if (audioEl) audioEl.pause();
    }
  }, [activeExternalAudio, muted, volume]);

  // Flush watched intervals to backend
  const flushProgress = async (forcePos = false) => {
    if (previewMode) return;
    const videoEl = videoRef.current;
    const pos = videoEl ? videoEl.currentTime : currentTime;
    const deltas = pendingDeltasRef.current.splice(0, pendingDeltasRef.current.length);
    if (deltas.length === 0 && !forcePos) return;

    try {
      const res = await api.saveVideoProgress(videoId, {
        currentPositionSeconds: pos,
        watchedDeltas: deltas,
        playbackSpeed,
        syncVersion,
        deviceId,
        durationSeconds: knownDuration || durationSeconds,
        forcePositionUpdate: forcePos,
      });
      if (res?.videoProgress) {
        setCompletionPct(res.videoProgress.completionPercentage ?? completionPct);
        setCompletionStatus(res.videoProgress.completionStatus ?? completionStatus);
        setSyncVersion(res.videoProgress.syncVersion ?? syncVersion + 1);
        if (res.conflictResolved && videoEl && typeof res.videoProgress.lastPlaybackPosition === 'number') {
          videoEl.currentTime = res.videoProgress.lastPlaybackPosition;
          setCurrentTime(res.videoProgress.lastPlaybackPosition);
          setSyncNotice('Synced playback position from your latest device session.');
          setTimeout(() => setSyncNotice(null), 5000);
        }
        onProgressUpdated?.(res);
      }
    } catch {
      // Retain deltas cleanly only if network failed
    }
  };

  // Heartbeat & interval flush timer
  useEffect(() => {
    if (previewMode) return;
    const interval = setInterval(() => {
      if (isPlaying) {
        flushProgress(false);
        api.sendVideoPlaybackHeartbeat(videoId, deviceId).catch(() => {});
      }
    }, 5000);

    const onBeforeUnload = () => {
      flushProgress(false);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushProgress(false);
    };
  }, [isPlaying, videoId, playbackSpeed, syncVersion, previewMode]);

  const handleTimeUpdate = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const sec = videoEl.currentTime;
    setCurrentTime(sec);
    if (videoEl.duration && !Number.isNaN(videoEl.duration) && videoEl.duration > 0) {
      setKnownDuration(Math.round(videoEl.duration));
      if (videoEl.buffered.length > 0) {
        const bufEnd = videoEl.buffered.end(videoEl.buffered.length - 1);
        setBufferedPercent(Math.min(100, (bufEnd / videoEl.duration) * 100));
      }
    }

    const flo = Math.floor(sec);
    if (!videoEl.paused) {
      const prev = lastTrackedSecondRef.current;
      if (prev !== null && flo > prev && flo - prev <= 5) {
        pendingDeltasRef.current.push({ startSecond: prev, endSecond: flo });
      }
      lastTrackedSecondRef.current = flo;
    }
  };

  const togglePlay = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    setResumePromptVisible(false);
    if (videoEl.paused) {
      lastTrackedSecondRef.current = Math.floor(videoEl.currentTime);
      videoEl.play().catch(() => {});
      audioOverlayRef.current?.play().catch(() => {});
      setIsPlaying(true);
    } else {
      videoEl.pause();
      audioOverlayRef.current?.pause();
      setIsPlaying(false);
      flushProgress(false);
    }
  };

  const jumpRelativeSeconds = (deltaSeconds: -10 | 10) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    setResumePromptVisible(false);
    flushProgress(false);
    const maxD = knownDuration || videoEl.duration || durationSeconds || 0;
    const nextPos = Math.max(0, maxD > 0 ? Math.min(maxD, videoEl.currentTime + deltaSeconds) : videoEl.currentTime + deltaSeconds);
    videoEl.currentTime = nextPos;
    if (audioOverlayRef.current) audioOverlayRef.current.currentTime = nextPos;
    lastTrackedSecondRef.current = Math.floor(nextPos);
    setCurrentTime(nextPos);
    flushProgress(true);
  };

  const seekToTimestamp = (targetSec: number) => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    setResumePromptVisible(false);
    flushProgress(false);
    const maxD = knownDuration || videoEl.duration || durationSeconds || 0;
    const clamped = Math.max(0, maxD > 0 ? Math.min(maxD, targetSec) : targetSec);
    videoEl.currentTime = clamped;
    if (audioOverlayRef.current) audioOverlayRef.current.currentTime = clamped;
    lastTrackedSecondRef.current = Math.floor(clamped);
    setCurrentTime(clamped);
    flushProgress(true);
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') return;

    const blockedKeys = ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'j', 'J', 'l', 'L', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    if (blockedKeys.includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
      e.preventDefault();
      togglePlay();
    }
  };

  const handleQualityChange = (label: string) => {
    setSelectedQuality(label);
    const hls = hlsRef.current;
    if (hls) {
      if (label === 'auto') {
        hls.currentLevel = -1;
      } else {
        const match = hlsLevels.find((l) => l.label === label);
        if (match) hls.currentLevel = match.index;
      }
    }
    onSavePreferences?.({ preferredQuality: label }).catch(() => {});
  };

  const handleSubtitleChange = async (langCode: string) => {
    setSelectedSubtitleLang(langCode);
    onSavePreferences?.({ preferredSubtitleLanguage: langCode === 'off' ? null : langCode }).catch(() => {});
    if (langCode !== 'off') {
      try {
        const data = await api.getVideoTranscript(videoId, langCode);
        setTranscriptCues(data.cues || []);
      } catch {
        // ignore
      }
    }
  };

  const handleAudioChange = (langCode: string) => {
    setSelectedAudioLang(langCode);
    onSavePreferences?.({ preferredAudioLanguage: langCode }).catch(() => {});
  };

  const handleAddBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    const ts = Math.floor(currentTime);
    const res = await api.createVideoBookmark({
      videoId,
      timestampSeconds: ts,
      title: newBookmarkTitle.trim() || `Key point at ${formatTimeLabel(ts)}`,
    });
    if (res.bookmark) {
      setBookmarks((prev) => [...prev, res.bookmark].sort((a, b) => a.timestampSeconds - b.timestampSeconds));
      setNewBookmarkTitle('');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const ts = Math.floor(currentTime);
    const res = await api.createVideoNote({
      videoId,
      timestampSeconds: ts,
      topic: noteTopic.trim() || 'Lesson Note',
      content: noteContent.trim(),
    });
    if (res.note) {
      setNotes((prev) => [...prev, res.note].sort((a, b) => a.timestampSeconds - b.timestampSeconds));
      setNoteTopic('');
      setNoteContent('');
    }
  };

  const filteredCues = useMemo(() => {
    const q = transcriptSearch.trim().toLowerCase();
    if (!q) return transcriptCues;
    return transcriptCues.filter((c) => c.text.toLowerCase().includes(q));
  }, [transcriptCues, transcriptSearch]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => (n.topic || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q));
  }, [notes, noteSearch]);

  const progressRatio = knownDuration > 0 ? Math.min(100, (currentTime / knownDuration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleContainerKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 outline-none"
      data-testid="controlled-hls-player"
    >
      {/* Video Surface & Controlled Transport */}
      <div className="lg:col-span-8 space-y-3">
        <div className="relative rounded-3xl overflow-hidden bg-slate-950 border border-[#E9E4E5] shadow-lg select-none">
          <video
            ref={videoRef}
            poster={thumbnailUrl || undefined}
            playsInline
            controlsList="nodownload noplaybackrate"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onTimeUpdate={handleTimeUpdate}
            onPlay={() => {
              lastTrackedSecondRef.current = Math.floor(videoRef.current?.currentTime || currentTime);
              setIsPlaying(true);
            }}
            onPause={() => {
              setIsPlaying(false);
              flushProgress(false);
            }}
            onEnded={() => {
              setIsPlaying(false);
              flushProgress(true);
            }}
            className="w-full aspect-video bg-black object-contain"
          >
            {subtitleTracks.map((sub) => (
              <track
                key={sub.id}
                kind="subtitles"
                srcLang={sub.languageCode}
                label={sub.languageLabel}
                src={sub.vttUrl}
                default={sub.languageCode === selectedSubtitleLang}
              />
            ))}
          </video>

          {activeExternalAudio && (
            <audio ref={audioOverlayRef} src={activeExternalAudio.streamUrl} preload="auto" />
          )}

          {/* Top Policy Badge */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-bold backdrop-blur-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{previewMode ? 'Admin Preview' : 'CareerBridge Verified Stream • No Scrub Skipping'}</span>
            </span>
            {!previewMode && (
              <span
                data-testid="completion-badge"
                className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                  completionStatus === 'COMPLETED'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900/80 text-amber-200'
                }`}
              >
                {completionStatus === 'COMPLETED'
                  ? `Completed (${Math.round(completionPct)}%)`
                  : `${Math.round(completionPct)}% Unique Watched (90% req.)`}
              </span>
            )}
          </div>

          {/* Resume Prompt Overlay */}
          {resumePromptVisible && (
            <div
              data-testid="resume-prompt"
              className="absolute inset-x-4 bottom-20 bg-[#243B5A]/95 text-white p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 border border-white/15 shadow-xl"
            >
              <div className="text-xs">
                <span className="font-bold">Resume where you left off:</span>{' '}
                <span>Last saved at {formatTimeLabel(initialPositionSeconds)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    seekToTimestamp(initialPositionSeconds);
                    setResumePromptVisible(false);
                    videoRef.current?.play().catch(() => {});
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#A84F70] hover:bg-[#8E3F5D] text-white text-xs font-bold"
                >
                  Resume {formatTimeLabel(initialPositionSeconds)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    seekToTimestamp(0);
                    setResumePromptVisible(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                >
                  Start Over
                </button>
              </div>
            </div>
          )}

          {/* Read-only Progress Track & Controlled Transport Bar */}
          <div className="bg-slate-900/95 px-4 py-3 space-y-2.5 text-white">
            {/* Strictly non-interactive progress track */}
            <div
              data-testid="readonly-progress-track"
              aria-label="Read-only playback progress"
              className="relative h-2 w-full rounded-full bg-white/15 overflow-hidden pointer-events-none select-none"
            >
              <div
                className="absolute inset-y-0 left-0 bg-white/25 transition-all"
                style={{ width: `${bufferedPercent}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-[#A84F70] transition-all"
                style={{ width: `${progressRatio}%` }}
              />
              {/* 90% completion marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-emerald-400"
                style={{ left: '90%' }}
                title="90% Required Completion Threshold"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  data-testid="play-pause-btn"
                  className="p-2 rounded-xl bg-[#A84F70] hover:bg-[#8E3F5D] text-white"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => jumpRelativeSeconds(-10)}
                  data-testid="skip-back-10"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold"
                  title="Rewind 10 seconds"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>-10s</span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpRelativeSeconds(10)}
                  data-testid="skip-forward-10"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold"
                  title="Forward 10 seconds"
                >
                  <span>+10s</span>
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                <span className="font-mono text-[11px] text-slate-200 ml-1">
                  {formatTimeLabel(currentTime)} / {formatTimeLabel(knownDuration)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  title={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.1}
                  value={muted ? 0 : volume}
                  aria-label="Volume"
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-16 accent-[#A84F70]"
                />

                <select
                  aria-label="Playback Speed"
                  value={playbackSpeed}
                  onChange={(e) => {
                    const spd = Number(e.target.value);
                    setPlaybackSpeed(spd);
                    onSavePreferences?.({ preferredPlaybackSpeed: spd }).catch(() => {});
                  }}
                  className="bg-slate-800 text-white rounded-lg px-2 py-1 text-[11px] font-bold border border-white/15"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                    <option key={spd} value={spd}>
                      {spd}x
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Video Quality"
                  value={selectedQuality}
                  onChange={(e) => handleQualityChange(e.target.value)}
                  className="bg-slate-800 text-white rounded-lg px-2 py-1 text-[11px] font-bold border border-white/15"
                >
                  <option value="auto">Auto Quality</option>
                  {(hlsLevels.length > 0 ? hlsLevels.map((l) => l.label) : availableQualities.filter((q) => q !== 'auto')).map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>

                {audioTracks.length > 0 && (
                  <select
                    aria-label="Audio Language"
                    value={selectedAudioLang}
                    onChange={(e) => handleAudioChange(e.target.value)}
                    className="bg-slate-800 text-white rounded-lg px-2 py-1 text-[11px] font-bold border border-white/15"
                  >
                    {audioTracks.map((t) => (
                      <option key={t.id} value={t.languageCode}>
                        Audio: {t.languageLabel}
                      </option>
                    ))}
                  </select>
                )}

                {subtitleTracks.length > 0 && (
                  <select
                    aria-label="Subtitle Language"
                    value={selectedSubtitleLang}
                    onChange={(e) => handleSubtitleChange(e.target.value)}
                    className="bg-slate-800 text-white rounded-lg px-2 py-1 text-[11px] font-bold border border-white/15"
                  >
                    <option value="off">Subtitles: Off</option>
                    {subtitleTracks.map((s) => (
                      <option key={s.id} value={s.languageCode}>
                        CC: {s.languageLabel}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => videoRef.current?.requestFullscreen?.().catch(() => {})}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  title="Fullscreen"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {syncNotice && (
          <div className="px-4 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-semibold">
            {syncNotice}
          </div>
        )}

        <div className="p-4 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <h4 className="font-serif font-bold text-[#243B5A] text-base">{title}</h4>
            <p className="text-[#525666] mt-0.5">
              Seek bar scrubbing and fast-skip shortcuts are disabled. Use -10s / +10s or Transcript & Bookmarks.
            </p>
          </div>
          {!previewMode && (
            <div className="flex items-center gap-2">
              {completionStatus === 'COMPLETED' ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Lesson Verified (≥90% Watched)
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-[#F8E8ED] text-[#A84F70] font-bold">
                  {Math.round(completionPct)}% / 90% Required
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Side Workspace: Transcript, Bookmarks, Private Notes, Language Preferences */}
      <div className="lg:col-span-4 rounded-3xl bg-white border border-[#E9E4E5] p-4 flex flex-col max-h-[600px]">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#FFFCFA] border border-[#E9E4E5] mb-3 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setActiveSideTab('transcript')}
            className={`py-2 px-1 rounded-xl flex items-center justify-center gap-1 ${
              activeSideTab === 'transcript' ? 'bg-[#243B5A] text-white' : 'text-[#525666]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Transcript</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSideTab('bookmarks')}
            className={`py-2 px-1 rounded-xl flex items-center justify-center gap-1 ${
              activeSideTab === 'bookmarks' ? 'bg-[#243B5A] text-white' : 'text-[#525666]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Marks ({bookmarks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSideTab('notes')}
            className={`py-2 px-1 rounded-xl flex items-center justify-center gap-1 ${
              activeSideTab === 'notes' ? 'bg-[#243B5A] text-white' : 'text-[#525666]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Notes ({notes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSideTab('settings')}
            className={`py-2 px-1 rounded-xl flex items-center justify-center gap-1 ${
              activeSideTab === 'settings' ? 'bg-[#243B5A] text-white' : 'text-[#525666]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Lang</span>
          </button>
        </div>

        {/* Transcript Tab */}
        {activeSideTab === 'transcript' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#525666] absolute left-3 top-2.5" />
              <input
                type="text"
                value={transcriptSearch}
                onChange={(e) => setTranscriptSearch(e.target.value)}
                placeholder="Search spoken transcript..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E9E4E5] text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {filteredCues.length === 0 ? (
                <p className="text-xs text-[#525666] text-center py-8">
                  {subtitleTracks.length === 0
                    ? 'No subtitle/transcript track uploaded for this video yet.'
                    : 'No transcript lines match your search.'}
                </p>
              ) : (
                filteredCues.map((cue) => {
                  const isActive = currentTime >= cue.startSeconds && currentTime <= cue.endSeconds;
                  return (
                    <button
                      key={`${cue.index}-${cue.startSeconds}`}
                      type="button"
                      onClick={() => seekToTimestamp(cue.startSeconds)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                        isActive
                          ? 'bg-[#F8E8ED] border-[#A84F70] text-[#243B5A]'
                          : 'bg-[#FFFCFA] border-[#E9E4E5] hover:border-[#A84F70]/50 text-[#525666]'
                      }`}
                    >
                      <span className="font-mono font-bold text-[#A84F70] mr-2">{cue.timestampLabel}</span>
                      <span>{cue.text}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Bookmarks Tab */}
        {activeSideTab === 'bookmarks' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {!previewMode && (
              <form onSubmit={handleAddBookmark} className="flex gap-1.5">
                <input
                  type="text"
                  value={newBookmarkTitle}
                  onChange={(e) => setNewBookmarkTitle(e.target.value)}
                  placeholder={`Bookmark @ ${formatTimeLabel(currentTime)}`}
                  className="flex-1 px-3 py-2 rounded-xl border border-[#E9E4E5] text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-[#A84F70] text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save
                </button>
              </form>
            )}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {bookmarks.length === 0 ? (
                <p className="text-xs text-[#525666] text-center py-8">No private bookmarks saved for this video.</p>
              ) : (
                bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] flex items-center justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => seekToTimestamp(bm.timestampSeconds)}
                      className="text-left flex-1 hover:text-[#A84F70]"
                    >
                      <span className="font-mono font-bold text-[#A84F70] mr-2">
                        {formatTimeLabel(bm.timestampSeconds)}
                      </span>
                      <span className="font-semibold text-[#243B5A]">{bm.title}</span>
                    </button>
                    {!previewMode && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteVideoBookmark(bm.id);
                          setBookmarks((prev) => prev.filter((item) => item.id !== bm.id));
                        }}
                        className="p-1 text-rose-700 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Private Notes Tab */}
        {activeSideTab === 'notes' && (
          <div className="flex-1 flex flex-col min-h-0 space-y-2.5">
            {!previewMode && (
              <form onSubmit={handleAddNote} className="space-y-1.5">
                <input
                  type="text"
                  value={noteTopic}
                  onChange={(e) => setNoteTopic(e.target.value)}
                  placeholder="Topic title (optional)"
                  className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs"
                />
                <textarea
                  rows={2}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder={`Write private note @ ${formatTimeLabel(currentTime)}...`}
                  className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-xl bg-[#243B5A] text-white text-xs font-bold"
                >
                  Save Timestamped Note @ {formatTimeLabel(currentTime)}
                </button>
              </form>
            )}
            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Search your notes..."
              className="w-full px-3 py-1.5 rounded-xl border border-[#E9E4E5] text-xs"
            />
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredNotes.length === 0 ? (
                <p className="text-xs text-[#525666] text-center py-6">No private notes yet.</p>
              ) : (
                filteredNotes.map((n) => (
                  <div key={n.id} className="p-2.5 rounded-xl bg-[#FFFCFA] border border-[#E9E4E5] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => seekToTimestamp(n.timestampSeconds)}
                        className="font-bold text-[#243B5A] hover:text-[#A84F70]"
                      >
                        <span className="font-mono text-[#A84F70] mr-1.5">
                          {formatTimeLabel(n.timestampSeconds)}
                        </span>
                        {n.topic}
                      </button>
                      {!previewMode && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.deleteVideoNote(n.id);
                            setNotes((prev) => prev.filter((item) => item.id !== n.id));
                          }}
                          className="p-1 text-rose-700 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[#525666] whitespace-pre-wrap">{n.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Language & Playback Preferences Tab */}
        {activeSideTab === 'settings' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2 text-[#243B5A] font-bold">
              <Languages className="w-4 h-4 text-[#A84F70]" />
              <span>Learner Playback Preferences</span>
            </div>
            <p className="text-[#525666]">
              Saved preferences auto-apply across lessons when matching tracks are available.
            </p>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Preferred Audio Language</label>
              <select
                value={selectedAudioLang}
                onChange={(e) => handleAudioChange(e.target.value)}
                className="w-full p-2 rounded-xl border border-[#E9E4E5]"
              >
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="ta">Tamil (ta)</option>
                <option value="te">Telugu (te)</option>
                <option value="kn">Kannada (kn)</option>
                <option value="mr">Marathi (mr)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#243B5A] mb-1">Preferred Subtitles</label>
              <select
                value={selectedSubtitleLang}
                onChange={(e) => handleSubtitleChange(e.target.value)}
                className="w-full p-2 rounded-xl border border-[#E9E4E5]"
              >
                <option value="off">Off</option>
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="ta">Tamil (ta)</option>
                <option value="te">Telugu (te)</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
