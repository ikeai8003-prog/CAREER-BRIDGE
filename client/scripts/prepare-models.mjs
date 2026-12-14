/**
 * Puts the face and phone detection files under public/mediapipe so the app serves them itself and no camera picture
 * ever goes to an outside service. Runs before `npm run dev` and `npm run build`; the models (~8 MB) download once.
 * If a download fails the build continues: only the Verified exam mode needs these files, and it says so when they are missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'mediapipe');
const wasmSrc = path.join(path.dirname(createRequire(import.meta.url).resolve('@mediapipe/tasks-vision')), 'wasm');
const BASE = 'https://storage.googleapis.com/mediapipe-models';
const MODELS = {
  'face_landmarker.task': `${BASE}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  'efficientdet_lite0.tflite': `${BASE}/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite`,
};

fs.mkdirSync(path.join(out, 'models'), { recursive: true });
fs.cpSync(wasmSrc, path.join(out, 'wasm'), { recursive: true });
for (const [name, url] of Object.entries(MODELS)) {
  const dest = path.join(out, 'models', name);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 100000) continue;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log(`[models] downloaded ${name}`);
  } catch (e) {
    console.warn(`[models] could not download ${name} (${e.message}). The Verified exam mode will not work until this succeeds.`);
  }
}
