import { API_BASE } from '../config/env';
/**
 * Backend Health, Diagnostics & Local File Upload Service (Express + MySQL + Multer)
 */

export interface BackendHealthResult {
  connected: boolean;
  latencyMs: number;
  url: string;
  dbConnected: boolean;
  authReady: boolean;
  storageReady: boolean;
  realtimeReady: boolean;
  error?: string;
}

export interface DatabaseTableStats {
  tableName: string;
  count: number | null;
  status: 'OK' | 'EMPTY' | 'ERROR';
}

export async function checkBackendHealth(): Promise<BackendHealthResult> {
  const start = performance.now();
  try {
    const res = await fetch(`${API_BASE}/health`);
    const latencyMs = Math.round(performance.now() - start);
    if (!res.ok) {
      return {
        connected: false,
        latencyMs,
        url: `${API_BASE}/health`,
        dbConnected: false,
        authReady: false,
        storageReady: false,
        realtimeReady: false,
        error: `HTTP ${res.status}`,
      };
    }
    const data = await res.json();
    const dbConnected = Boolean(data?.database?.connected);
    return {
      connected: true,
      latencyMs: data?.database?.latencyMs ?? latencyMs,
      url: `${window.location.origin}/api`,
      dbConnected,
      authReady: true,
      storageReady: true,
      realtimeReady: true,
      error: data?.database?.error,
    };
  } catch (err: any) {
    return {
      connected: false,
      latencyMs: Math.round(performance.now() - start),
      url: `${API_BASE}/health`,
      dbConnected: false,
      authReady: false,
      storageReady: false,
      realtimeReady: false,
      error: err?.message || 'Unable to reach Express backend',
    };
  }
}

export async function getDatabaseTableDiagnostics(): Promise<DatabaseTableStats[]> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return [];
    const data = await res.json();
    const tables: Record<string, number> = data?.database?.tables || {};
    return Object.entries(tables).map(([tableName, count]) => ({
      tableName,
      count,
      status: 'OK',
    }));
  } catch {
    return [];
  }
}

async function uploadFileToBucket(
  bucket: 'resumes' | 'maternal-scans' | 'tickets',
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ url: string; path?: string; error?: string }> {
  if (onProgress) onProgress(15);
  const token = localStorage.getItem('careerbridge_token');
  const formData = new FormData();
  formData.append('file', file);

  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    if (onProgress) onProgress(45);
    const res = await fetch(`${API_BASE}/uploads/${bucket}`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (onProgress) onProgress(90);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        url: '',
        error: data?.error || `Upload failed with status ${res.status}`,
      };
    }
    if (onProgress) onProgress(100);
    return {
      url: data.publicUrl || '',
      path: data.path,
    };
  } catch (err: any) {
    return {
      url: '',
      error: err?.message || 'Network upload error',
    };
  }
}

export async function uploadScanReportFile(
  file: File,
  _userId: string = 'patient',
  onProgress?: (percent: number) => void
): Promise<{ url: string; path?: string; isBackendHosted: boolean; error?: string }> {
  const res = await uploadFileToBucket('maternal-scans', file, onProgress);
  return {
    url: res.url,
    path: res.path,
    isBackendHosted: Boolean(res.url),
    error: res.error,
  };
}

export async function uploadResumeDocument(
  file: File,
  _userId: string = 'candidate',
  onProgress?: (percent: number) => void
): Promise<{ url: string; isBackendHosted: boolean; error?: string }> {
  const res = await uploadFileToBucket('resumes', file, onProgress);
  return {
    url: res.url,
    isBackendHosted: Boolean(res.url),
    error: res.error,
  };
}

