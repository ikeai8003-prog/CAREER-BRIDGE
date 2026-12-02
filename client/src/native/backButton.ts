/**
 * Android hardware back button: go to the previous screen; on a home screen,
 * "Press back again to exit" (second press within 2 s exits the app). No-op on the web.
 */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

const HOME_PATHS = new Set(['/', '/dashboard', '/employer', '/admin', '/hospital']);
const EXIT_WINDOW_MS = 2000;

/** Pure decision logic (unit-tested). */
export function decideBack(path: string, lastBackAt: number, now: number): 'back' | 'hint' | 'exit' {
  if (!HOME_PATHS.has(path)) return 'back';
  return now - lastBackAt < EXIT_WINDOW_MS ? 'exit' : 'hint';
}

function toast(text: string) {
  const el = document.createElement('div');
  el.textContent = text;
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);'
    + 'background:#2E1A47;color:#fff;padding:10px 16px;border-radius:999px;font-size:13px;z-index:10000;'
    + 'box-shadow:0 6px 20px rgba(0,0,0,.2);transition:opacity .3s;';
  document.body.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; }, 1500);
  setTimeout(() => el.remove(), 1900);
}

export function installBackButton(): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let lastBackAt = 0;
  const handle = App.addListener('backButton', () => {
    const now = Date.now();
    const action = decideBack(window.location.pathname, lastBackAt, now);
    if (action === 'back') window.history.back();
    else if (action === 'hint') { lastBackAt = now; toast('Press back again to exit'); }
    else App.exitApp();
  });
  return () => { handle.then((h) => h.remove()).catch(() => {}); };
}
