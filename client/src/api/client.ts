import { io, Socket } from 'socket.io-client';
import { AppSettings, PrintJob, PrintSettings, PrinterInfo, UploadSession } from '../types';

const API_BASE = '';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getActiveSession: () => request<{ session: UploadSession; qrDataUrl: string }>('/api/sessions/active'),
  regenerateSession: (label?: string) =>
    request<{ session: UploadSession; qrDataUrl: string }>('/api/sessions/regenerate', {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),
  setSessionStatus: (id: string, isActive: boolean) =>
    request<{ session: UploadSession; qrDataUrl: string }>(`/api/sessions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  validateToken: (token: string) =>
    request<{ valid: boolean; reason?: string; session?: { label: string; expiresAt: string } }>(
      `/api/sessions/validate/${encodeURIComponent(token)}`
    ),

  getJobs: (scope: 'queue' | 'history' | 'all' = 'all', status?: string) =>
    request<{ jobs: PrintJob[] }>(
      `/api/jobs?scope=${scope}${status && status !== 'all' ? `&status=${encodeURIComponent(status)}` : ''}`
    ),
  updateJobSettings: (id: string, settings: Partial<PrintSettings>) =>
    request<{ job: PrintJob }>(`/api/jobs/${id}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({ settings }),
    }),
  approveJob: (id: string, settings?: Partial<PrintSettings>) =>
    request<{ job: PrintJob }>(`/api/jobs/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ settings }),
    }),
  rejectJob: (id: string, reason?: string) =>
    request<{ job: PrintJob }>(`/api/jobs/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  pauseJob: (id: string) => request<{ job: PrintJob }>(`/api/jobs/${id}/pause`, { method: 'POST' }),
  cancelJob: (id: string) => request<{ job: PrintJob }>(`/api/jobs/${id}/cancel`, { method: 'POST' }),
  reprintJob: (id: string, settings?: Partial<PrintSettings>) =>
    request<{ job: PrintJob }>(`/api/jobs/${id}/reprint`, {
      method: 'POST',
      body: JSON.stringify({ settings }),
    }),
  deleteJob: (id: string) => request<{ deleted: boolean }>(`/api/jobs/${id}`, { method: 'DELETE' }),

  getPrinters: () => request<{ printers: PrinterInfo[] }>('/api/printers'),
  refreshPrinters: () => request<{ requested: boolean }>('/api/printers/refresh', { method: 'POST' }),
  setDefaultPrinter: (name: string) =>
    request<{ printers: PrinterInfo[]; defaultPrinterName: string }>(
      `/api/printers/${encodeURIComponent(name)}/default`,
      { method: 'POST' }
    ),

  getAgentStatus: () => request<{ connected: boolean; agent: any }>('/api/agent/status'),
  sendAgentControl: (action: 'refresh_printers' | 'restart' | 'ping') =>
    request<{ sent: boolean }>('/api/agent/control', {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  getSettings: () => request<{ settings: AppSettings }>('/api/settings'),
  updateSettings: (settings: Partial<AppSettings>) =>
    request<{ settings: AppSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    }),
  clearHistory: () => request<{ cleared: boolean; deleted: number }>('/api/settings/history', { method: 'DELETE' }),
};

let socketInstance: Socket | null = null;
export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}
