/**
 * Camera and microphone checks for the Verified exam mode. Everything runs in the browser: no picture, video or sound
 * is stored or sent anywhere, only event names such as "face_missing".
 * Faces, head turn and lips: MediaPipe Face Landmarker. Phone or book: MediaPipe Object Detector. Voice: Web Audio.
 */
export interface ProctorStatus { faces: number | null; dark: boolean; level: number }
type OnEvent = (type: string, durationMs: number) => void;

// seconds a condition must last before it is reported, chosen to forgive short, normal movements
const LIMITS = { faceMissing: 8, multipleFaces: 3, lookAway: 6, talking: 4, cameraDark: 5, deviceOff: 2, yawDeg: 30, pitchDeg: 25 };
const VOICE = { overNoise: 3, min: 0.014 }, LIP_MOVEMENT = 0.045, TICK_MS = 250;

let stream: MediaStream | null = null;
let video: HTMLVideoElement | null = null;
let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
const live = (t?: MediaStreamTrack | null) => !!t && t.readyState === 'live' && !t.muted && t.enabled;

/** Why this device cannot use the Verified mode, or null. */
export function verifiedModeProblem(): string | null {
  if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return 'Verified mode needs a desktop or laptop. You can use Practice or Standard on this device.';
  if (!window.isSecureContext) return 'The camera only works on a secure (https) address.';
  if (!navigator.mediaDevices?.getUserMedia) return 'This browser cannot use the camera. Use the latest Chrome or Edge.';
  return null;
}

export async function openMedia(): Promise<void> {
  if (live(stream?.getVideoTracks()[0]) && live(stream?.getAudioTracks()[0])) return;
  closeMedia();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    });
  } catch (e: any) {
    const why: Record<string, string> = {
      NotAllowedError: 'Camera or microphone permission was blocked. Click the camera icon in the address bar, allow access, then try again.',
      NotFoundError: 'No camera or microphone was found on this computer.',
      NotReadableError: 'Another app is using the camera or microphone. Close it and try again.',
    };
    throw new Error(why[e?.name] || 'Could not start the camera and microphone.');
  }
  video = video || document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, autoplay: true, srcObject: stream });
  await video.play().catch(() => {});
  audioCtx = new AudioContext();
  const high = audioCtx.createBiquadFilter(), low = audioCtx.createBiquadFilter();   // speech band only: ignores most fans and clicks
  high.type = 'highpass'; high.frequency.value = 300;
  low.type = 'lowpass'; low.frequency.value = 3400;
  analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024;
  audioCtx.createMediaStreamSource(stream).connect(high); high.connect(low); low.connect(analyser);
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

export function closeMedia(): void {
  stream?.getTracks().forEach((t) => t.stop());
  audioCtx?.close().catch(() => {});
  if (video) video.srcObject = null;
  stream = null; audioCtx = null; analyser = null;
}
export const cameraElement = () => video;

const buf = new Float32Array(1024);
function micLevel(): number {
  if (!analyser) return 0;
  analyser.getFloatTimeDomainData(buf);
  return Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length);
}

let models: Promise<{ face: any; objects: any }> | null = null;
function loadModels() {
  if (!models) {
    models = (async () => {
      const { FilesetResolver, FaceLandmarker, ObjectDetector } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const create = async (Cls: any, opts: any, path: string) => {
        const withDelegate = (delegate: string) => Cls.createFromOptions(files, { ...opts, runningMode: 'VIDEO', baseOptions: { modelAssetPath: path, delegate } });
        try { return await withDelegate('GPU'); } catch { return withDelegate('CPU'); }
      };
      return {
        face: await create(FaceLandmarker, { numFaces: 3, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }, '/mediapipe/models/face_landmarker.task'),
        objects: await create(ObjectDetector, { scoreThreshold: 0.45, maxResults: 5, categoryAllowlist: ['cell phone', 'book'] }, '/mediapipe/models/efficientdet_lite0.tflite'),
      };
    })();
    models.catch(() => { models = null; });
  }
  return models;
}

const deg = (r: number) => (r * 180) / Math.PI;
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
interface Pose { yaw: number; pitch: number }
let straightAhead: Pose | null = null;   // her own "looking at the screen" position, learned in the system check

/** Reports a condition once when it has lasted long enough; ready again after it has been clear for 1.5 seconds. */
export class HoldTimer {
  private since: number | null = null;
  private last = 0;
  private fired = false;
  update(on: boolean, seconds: number, now: number): number | null {
    if (on) {
      this.last = now;
      if (this.since === null) this.since = now;
      if (!this.fired && now - this.since >= seconds * 1000) { this.fired = true; return Math.round(now - this.since); }
    } else if (this.since !== null && now - this.last > 1500) { this.since = null; this.fired = false; }
    return null;
  }
}

export class Proctor {
  private timer?: ReturnType<typeof setInterval>;
  private holds: Record<string, HoldTimer> = {};
  private det: { face: any; objects: any } | null = null;
  private poses: Pose[] = [];
  private jaw: number[] = [];
  private hits: boolean[] = [];
  private noise = 0.006;
  private slowAt = 0;
  private dark = false;
  private stopped = false;
  private failures = 0;
  private small = document.createElement('canvas');

  /** Without onEvent it only reports status and learns her head position (system check). */
  constructor(private onStatus: (s: ProctorStatus) => void, private onEvent?: OnEvent) {}

  async start(): Promise<void> {
    this.det = await loadModels();
    if (!this.stopped) this.timer = setInterval(() => this.tick(), TICK_MS);
  }
  stop(): void { this.stopped = true; clearInterval(this.timer); }

  private check(type: string, on: boolean, seconds: number, now: number) {
    const held = (this.holds[type] = this.holds[type] || new HoldTimer()).update(on, seconds, now);
    if (held !== null) this.onEvent?.(type, held);
  }

  private isDark(v: HTMLVideoElement): boolean {
    this.small.width = 32; this.small.height = 24;
    const ctx = this.small.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(v, 0, 0, 32, 24);
    const d = ctx.getImageData(0, 0, 32, 24).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return s / (d.length / 4) < 18;
  }

  private tick() {
    const now = performance.now();
    const camOn = live(stream?.getVideoTracks()[0]), micOn = live(stream?.getAudioTracks()[0]);
    const level = micLevel();
    this.noise = level < this.noise ? this.noise * 0.9 + level * 0.1 : this.noise + (level - this.noise) * 0.002;
    const voice = micOn && level > Math.max(VOICE.min, this.noise * VOICE.overNoise);
    this.check('mic_off', !micOn, LIMITS.deviceOff, now);

    const v = video;
    if (!camOn || !v || v.readyState < 2) {
      this.check('camera_off', !camOn, LIMITS.deviceOff, now);
      this.onStatus({ faces: null, dark: false, level });
      return;
    }
    const slow = now - this.slowAt > 1000;
    if (slow) { this.slowAt = now; this.dark = this.isDark(v); }
    this.check('camera_off', this.dark, LIMITS.cameraDark, now);

    let res: any;
    try {
      res = this.det!.face.detectForVideo(v, now);
      if (slow && this.onEvent) {
        this.hits = [...this.hits, this.det!.objects.detectForVideo(v, now).detections.length > 0].slice(-3);
      }
      this.failures = 0;
    } catch {
      if (++this.failures === 20) this.onEvent?.('detector_error', 0);   // about 5 seconds without a result
      return;
    }
    const faces: number = res.faceLandmarks.length;
    let away = false, lips = false;
    if (faces === 1) {
      const m = res.facialTransformationMatrixes?.[0]?.data;
      if (m?.length >= 16) {
        const pose = { yaw: deg(Math.asin(Math.max(-1, Math.min(1, -m[2])))), pitch: deg(Math.atan2(m[6], m[10])) };
        if (!this.onEvent || !straightAhead) {
          this.poses = [...this.poses, pose].slice(-40);
          if (this.poses.length >= 12) straightAhead = { yaw: median(this.poses.map((p) => p.yaw)), pitch: median(this.poses.map((p) => p.pitch)) };
        }
        if (straightAhead) away = Math.abs(wrap(pose.yaw - straightAhead.yaw)) > LIMITS.yawDeg || Math.abs(wrap(pose.pitch - straightAhead.pitch)) > LIMITS.pitchDeg;
      }
      const open = res.faceBlendshapes?.[0]?.categories?.find((c: any) => c.categoryName === 'jawOpen')?.score;
      if (open != null) this.jaw = [...this.jaw, open].slice(-6);
      const mean = this.jaw.reduce((a, b) => a + b, 0) / (this.jaw.length || 1);
      lips = this.jaw.length >= 4 && Math.sqrt(this.jaw.reduce((a, b) => a + (b - mean) ** 2, 0) / this.jaw.length) > LIP_MOVEMENT;
    } else this.jaw = [];

    this.check('face_missing', faces === 0 && !this.dark, LIMITS.faceMissing, now);
    this.check('multiple_faces', faces > 1, LIMITS.multipleFaces, now);
    this.check('look_away', away, LIMITS.lookAway, now);
    this.check('phone_detected', this.hits.filter(Boolean).length >= 2, 0, now);
    this.check('talking', voice && lips, LIMITS.talking, now);   // both needed, so a child or TV in the room is not counted
    this.onStatus({ faces, dark: this.dark, level });
  }
}
