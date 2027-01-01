import fs from 'fs';
import { Request, Response, NextFunction, Router } from 'express';
import { config } from '../config';
import { getDb, mapAgentRow, mapJobRow, mapPrinterRow } from '../db';
import { safeResolvePath, timingSafeEqualStrings } from '../security';
import { emitAgent, emitDashboard } from '../socket';
import { JobStatus, PrinterInfo } from '../types';

const router = Router();

function requireAgentAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : String(req.query.secret || '');
  if (!timingSafeEqualStrings(token, config.agentAuthSecret)) {
    return res.status(401).json({ error: 'Unauthorized local printing agent' });
  }
  return next();
}

// Public status endpoint for PC dashboard
router.get('/status', (_req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM agents ORDER BY last_heartbeat_at DESC LIMIT 1').get() as
    | Record<string, any>
    | undefined;

  if (!row) {
    return res.json({ connected: false, agent: null });
  }

  const lastMs = new Date(row.last_heartbeat_at).getTime();
  const isFresh = Date.now() - lastMs < 45_000;
  const agent = mapAgentRow({ ...row, status: isFresh ? 'connected' : 'disconnected' });
  return res.json({ connected: isFresh, agent });
});

// Trigger reconnect / restart request to connected agent
router.post('/control', (req, res) => {
  const action = req.body?.action;
  if (!['refresh_printers', 'restart', 'ping'].includes(action)) {
    return res.status(400).json({ error: 'Unsupported agent control action' });
  }
  emitAgent('agent:control', { action });
  return res.json({ sent: true, action });
});

// Authenticated agent heartbeat & registration
router.post('/heartbeat', requireAgentAuth, (req, res) => {
  const db = getDb();
  const { id, hostname, osPlatform, osVersion, osArch, agentVersion } = req.body || {};
  if (!id || !hostname) {
    return res.status(400).json({ error: 'Missing agent id or hostname' });
  }
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO agents (id, hostname, os_platform, os_version, os_arch, agent_version, status, last_heartbeat_at)
     VALUES (?, ?, ?, ?, ?, ?, 'connected', ?)
     ON CONFLICT(id) DO UPDATE SET
       hostname = excluded.hostname,
       os_platform = excluded.os_platform,
       os_version = excluded.os_version,
       os_arch = excluded.os_arch,
       agent_version = excluded.agent_version,
       status = 'connected',
       last_heartbeat_at = excluded.last_heartbeat_at`
  ).run(
    String(id),
    String(hostname),
    String(osPlatform || 'unknown'),
    String(osVersion || ''),
    String(osArch || ''),
    String(agentVersion || '1.0.0'),
    nowIso
  );

  const updated = mapAgentRow(db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as Record<string, any>);
  emitDashboard('agent:updated', updated);
  return res.json({ ok: true, agent: updated });
});

// Authenticated agent syncs real OS-detected printers
router.post('/printers', requireAgentAuth, (req, res) => {
  const db = getDb();
  const incoming: PrinterInfo[] = Array.isArray(req.body?.printers) ? req.body.printers : [];
  const nowIso = new Date().toISOString();

  const existingDefault = db
    .prepare('SELECT name FROM printers WHERE is_default = 1 LIMIT 1')
    .get() as { name: string } | undefined;

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM printers').run();
    const stmt = db.prepare(
      `INSERT INTO printers (
        name, display_name, manufacturer, model, status, status_message,
        is_default, connection_type, capabilities_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of incoming) {
      const keepDefault = existingDefault ? existingDefault.name === p.name : Boolean(p.isDefault);
      stmt.run(
        p.name,
        p.displayName || p.name,
        p.manufacturer || '',
        p.model || '',
        p.status || 'ready',
        p.statusMessage || null,
        keepDefault ? 1 : 0,
        p.connectionType || 'unknown',
        JSON.stringify(p.capabilities || {}),
        nowIso
      );
    }
  });
  tx();

  const printers = (db.prepare('SELECT * FROM printers ORDER BY is_default DESC, display_name ASC').all() as Record<
    string,
    any
  >[]).map(mapPrinterRow);

  emitDashboard('printers:updated', printers);
  return res.json({ ok: true, count: printers.length });
});

// Authenticated agent downloads approved job file
router.get('/jobs/:id/file', requireAgentAuth, (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row || !row.file_available) return res.status(404).json({ error: 'Job file unavailable' });

  try {
    const filePath = safeResolvePath(config.uploadDir, row.stored_name);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' });
    return res.sendFile(filePath);
  } catch {
    return res.status(400).json({ error: 'Invalid path' });
  }
});

// Authenticated agent reports real-time print progress / completion / errors
router.post('/jobs/:id/status', requireAgentAuth, (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as Record<string, any> | undefined;
  if (!row) return res.status(404).json({ error: 'Job not found' });

  const status = String(req.body?.status || '') as JobStatus;
  const progress = Math.max(0, Math.min(100, Number(req.body?.progress ?? row.progress)));
  const errorMessage = req.body?.errorMessage ? String(req.body.errorMessage) : null;
  const nowIso = new Date().toISOString();
  const completedAt = ['completed', 'failed', 'cancelled'].includes(status) ? nowIso : row.completed_at;

  db.prepare(
    'UPDATE jobs SET status = ?, progress = ?, error_message = ?, updated_at = ?, completed_at = ? WHERE id = ?'
  ).run(status, progress, errorMessage, nowIso, completedAt, row.id);

  const updated = mapJobRow(db.prepare('SELECT * FROM jobs WHERE id = ?').get(row.id) as Record<string, any>);
  emitDashboard('job:updated', updated);
  return res.json({ ok: true, job: updated });
});

// Authenticated agent fetches pending approved jobs on startup/reconnect
router.get('/pending-jobs', requireAgentAuth, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM jobs WHERE status = 'approved' AND file_available = 1 ORDER BY updated_at ASC")
    .all() as Record<string, any>[];
  const jobs = rows.map(mapJobRow).map((job) => ({
    job,
    downloadUrl: `${config.serverPublicUrl}/api/agent/jobs/${job.id}/file`,
  }));
  res.json({ jobs });
});

export default router;
