import { JobStatus } from './types';

const ALLOWED_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  pending: ['approved', 'rejected', 'cancelled', 'failed'],
  approved: ['printing', 'paused', 'cancelled', 'failed'],
  printing: ['paused', 'completed', 'failed', 'cancelled'],
  paused: ['approved', 'printing', 'cancelled', 'failed'],
  completed: ['approved'], // reprint
  failed: ['approved'],    // retry/reprint
  rejected: ['pending', 'approved'],
  cancelled: ['approved'], // reprint
};

export function canTransitionStatus(from: JobStatus, to: JobStatus): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isValidPageRange(range: string, maxPages: number): boolean {
  const cleaned = range.trim().toLowerCase();
  if (!cleaned || cleaned === 'all') return true;
  const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return false;
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n < 1 || n > maxPages) return false;
    } else if (/^\d+-\d+$/.test(part)) {
      const [a, b] = part.split('-').map(Number);
      if (a < 1 || b < a || b > maxPages) return false;
    } else {
      return false;
    }
  }
  return true;
}
