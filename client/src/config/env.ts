/**
 * Backend origin. Empty for the web app (Vite proxy / nginx serve /api on the same origin).
 * For the Android APK set VITE_API_BASE_URL (e.g. http://192.168.1.19:8080) in client/.env.android.
 */
export const API_ORIGIN: string = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api`;

/**
 * Resolve a file URL returned by the API. Server paths like "/uploads/x.pdf" are relative to the backend,
 * which inside the Android APK is NOT the app's own origin. Absolute URLs (https://...) are returned unchanged.
 */
export const fileUrl = (url?: string | null): string => {
  if (!url) return '';
  return url.startsWith('/') && !url.startsWith('//') ? `${API_ORIGIN}${url}` : url;
};
