import fs from 'fs';
import { config } from './config';
import { getAppSettings, getDb } from './db';
import { safeResolvePath } from './security';

/**
 * Deletes expired temporary uploaded files and marks them unavailable for reprint.
 * Runs periodically according to config.cleanupIntervalMinutes.
 */
export function runCleanup(): { deletedFiles: number; expiredSessions: number } {
  const db = getDb();
  const settings = getAppSettings();
  const retentionMs = Math.max(1, settings.fileRetentionHours) * 60 * 60 * 1000;
  const cutoffIso = new Date(Date.now() - retentionMs).toISOString();

  const expiredJobs = db
    .prepare(
      `SELECT id, stored_name, thumbnail_name FROM jobs
       WHERE file_available = 1
         AND status IN ('completed', 'failed', 'rejected', 'cancelled')
         AND COALESCE(completed_at, updated_at) < ?`
    )
    .all(cutoffIso) as Array<{ id: string; stored_name: string; thumbnail_name: string | null }>;

  let deletedFiles = 0;
  for (const job of expiredJobs) {
    try {
      const filePath = safeResolvePath(config.uploadDir, job.stored_name);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        deletedFiles++;
      }
      if (job.thumbnail_name) {
        const thumbPath = safeResolvePath(config.uploadDir, job.thumbnail_name);
        if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
      }
      db.prepare('UPDATE jobs SET file_available = 0 WHERE id = ?').run(job.id);
    } catch {
      // continue cleaning remaining files
    }
  }

  const nowIso = new Date().toISOString();
  const sessionRes = db
    .prepare('UPDATE sessions SET is_active = 0 WHERE is_active = 1 AND expires_at < ?')
    .run(nowIso);

  return { deletedFiles, expiredSessions: sessionRes.changes };
}

export function startCleanupScheduler(): NodeJS.Timeout {
  const intervalMs = Math.max(1, config.cleanupIntervalMinutes) * 60 * 1000;
  return setInterval(() => {
    try {
      const result = runCleanup();
      if (result.deletedFiles > 0 || result.expiredSessions > 0) {
        console.log(
          `[cleanup] Deleted ${result.deletedFiles} expired file(s), deactivated ${result.expiredSessions} expired session(s).`
        );
      }
    } catch (err) {
      console.error('[cleanup] Error:', err);
    }
  }, intervalMs);
}
