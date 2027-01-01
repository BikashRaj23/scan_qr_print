import fs from 'fs';
import { Router } from 'express';
import { config } from '../config';
import { getDb, mapJobRow } from '../db';
import { canTransitionStatus, isValidPageRange } from '../printQueue';
import { safeResolvePath } from '../security';
import { emitAgent, emitDashboard } from '../socket';
import { JobStatus } from '../types';

const router = Router();

// List active queue jobs (or history via ?scope=history)
router.get('/', (req, res) => {
  const db = getDb();
  const scope = req.query.scope;
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';

  let query = 'SELECT * FROM jobs';
  const params: string[] = [];
  const clauses: string[] = [];

  if (scope === 'history') {
    clauses.push("status IN ('completed', 'failed', 'cancelled', 'rejected')");
  } else if (scope === 'queue') {
    clauses.push("status IN ('pending', 'approved', 'printing', 'paused', 'failed')");
  }

  if (statusFilter && statusFilter !== 'all') {
    clauses.push('status = ?');
    params.push(statusFilter);
  }

  if (clauses.length > 0) {
    query += ' WHERE ' + clauses.join(' AND ');
  }
  query += ' ORDER BY created_at DESC LIMIT 250';

  const rows = db.prepare(query).all(...params) as Record<string, any>[];
  res.json({ jobs: rows.map(mapJobRow) });
});

// Get single job
router.get('/:id', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });
  res.json({ job: mapJobRow(row) });
});

// Serve original file for preview or local agent download
router.get('/:id/file', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row || !row.file_available) return res.status(404).json({ error: 'File is no longer available' });

  try {
    const filePath = safeResolvePath(config.uploadDir, row.stored_name);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on disk' });
    res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${row.original_name}"`);
    return res.sendFile(filePath);
  } catch {
    return res.status(400).json({ error: 'Invalid file path' });
  }
});

// Serve lightweight thumbnail image
router.get('/:id/thumbnail', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row || !row.file_available) return res.status(404).json({ error: 'Thumbnail not available' });

  const target = row.thumbnail_name || (row.is_image ? row.stored_name : null);
  if (!target) return res.status(404).json({ error: 'No thumbnail for this file type' });

  try {
    const filePath = safeResolvePath(config.uploadDir, target);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Thumbnail missing' });
    return res.sendFile(filePath);
  } catch {
    return res.status(400).json({ error: 'Invalid path' });
  }
});

// Update print settings for an individual job
router.patch('/:id/settings', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  const currentSettings = JSON.parse(row.settings_json);
  const nextSettings = { ...currentSettings, ...(req.body?.settings || {}) };

  if (nextSettings.pageRange && !isValidPageRange(String(nextSettings.pageRange), row.page_count || 1)) {
    return res.status(400).json({
      error: `Invalid page range "${nextSettings.pageRange}". Document has ${row.page_count} page(s).`,
    });
  }

  const nowIso = new Date().toISOString();
  db.prepare('UPDATE jobs SET settings_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(nextSettings),
    nowIso,
    row.id
  );

  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  return res.json({ job: updated });
});

// Operator approves a job -> dispatches to local printing agent immediately
router.post('/:id/approve', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });
  if (!row.file_available) return res.status(409).json({ error: 'Original file was deleted and cannot be printed.' });

  const currentStatus = row.status as JobStatus;
  if (!canTransitionStatus(currentStatus, 'approved')) {
    return res.status(400).json({ error: `Cannot approve job from status "${currentStatus}".` });
  }

  const settings = { ...JSON.parse(row.settings_json), ...(req.body?.settings || {}) };
  if (!settings.printerName) {
    // Fallback to default printer if available
    const defaultPrinter = db
      .prepare('SELECT name FROM printers WHERE is_default = 1 LIMIT 1')
      .get() as { name: string } | undefined;
    const anyPrinter = db.prepare('SELECT name FROM printers LIMIT 1').get() as { name: string } | undefined;
    settings.printerName = defaultPrinter?.name || anyPrinter?.name || '';
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE jobs
     SET status = 'approved', progress = 5, error_message = NULL, settings_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(JSON.stringify(settings), nowIso, row.id);

  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  emitAgent('job:dispatch', {
    job: updated,
    downloadUrl: `${config.serverPublicUrl}/api/agent/jobs/${updated.id}/file`,
  });

  return res.json({ job: updated });
});

// Reject job
router.post('/:id/reject', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE jobs SET status = 'rejected', progress = 0, error_message = ?, updated_at = ?, completed_at = ? WHERE id = ?`
  ).run(req.body?.reason || 'Rejected by operator', nowIso, nowIso, row.id);

  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  return res.json({ job: updated });
});

// Pause / Resume / Cancel job
router.post('/:id/pause', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  const nowIso = new Date().toISOString();
  db.prepare("UPDATE jobs SET status = 'paused', updated_at = ? WHERE id = ?").run(nowIso, row.id);
  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  emitAgent('job:control', { jobId: row.id, action: 'pause' });
  return res.json({ job: updated });
});

router.post('/:id/cancel', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  const nowIso = new Date().toISOString();
  db.prepare("UPDATE jobs SET status = 'cancelled', updated_at = ?, completed_at = ? WHERE id = ?").run(
    nowIso,
    nowIso,
    row.id
  );
  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  emitAgent('job:control', { jobId: row.id, action: 'cancel' });
  return res.json({ job: updated });
});

// Reprint a completed/failed/cancelled job if original file is still available
router.post('/:id/reprint', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });
  if (!row.file_available) return res.status(409).json({ error: 'Original file is no longer available on disk.' });

  const settings = { ...JSON.parse(row.settings_json), ...(req.body?.settings || {}) };
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE jobs SET status = 'approved', progress = 5, error_message = NULL, settings_json = ?, updated_at = ?, completed_at = NULL WHERE id = ?`
  ).run(JSON.stringify(settings), nowIso, row.id);

  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  emitAgent('job:dispatch', {
    job: updated,
    downloadUrl: `${config.serverPublicUrl}/api/agent/jobs/${updated.id}/file`,
  });
  return res.json({ job: updated });
});

// Delete a job and its stored files
router.delete('/:id', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  try {
    const filePath = safeResolvePath(config.uploadDir, row.stored_name);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    if (row.thumbnail_name) {
      const thumbPath = safeResolvePath(config.uploadDir, row.thumbnail_name);
      if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
    }
  } catch {
    // ignore fs errors on delete
  }

  db.prepare('DELETE FROM jobs WHERE id = ?').run(row.id);
  emitDashboard('job:deleted', { id: row.id });
  return res.json({ deleted: true, id: row.id });
});

export default router;
