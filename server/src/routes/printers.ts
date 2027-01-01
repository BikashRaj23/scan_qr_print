import { Router } from 'express';
import { getAppSettings, getDb, mapPrinterRow, saveAppSettings } from '../db';
import { emitAgent, emitDashboard } from '../socket';

const router = Router();

// List printers discovered by the connected local printing agent
router.get('/', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM printers ORDER BY is_default DESC, display_name ASC').all() as Record<
    string,
    any
  >[];
  res.json({ printers: rows.map(mapPrinterRow) });
});

// Request the local printing agent to refresh OS printers immediately
router.post('/refresh', (_req, res) => {
  emitAgent('printers:refresh', { requestedAt: new Date().toISOString() });
  res.json({ requested: true });
});

// Set the preferred default printer
router.post('/:name/default', (req, res) => {
  const db = getDb();
  const name = decodeURIComponent(req.params.name);
  const row = db.prepare('SELECT * FROM printers WHERE name = ?').get(name);
  if (!row) return res.status(404).json({ error: 'Printer not found' });

  db.prepare('UPDATE printers SET is_default = 0').run();
  db.prepare('UPDATE printers SET is_default = 1 WHERE name = ?').run(name);
  saveAppSettings({ defaultPrinterName: name });

  const updated = (db.prepare('SELECT * FROM printers ORDER BY is_default DESC, display_name ASC').all() as Record<
    string,
    any
  >[]).map(mapPrinterRow);

  emitDashboard('printers:updated', updated);
  return res.json({ printers: updated, defaultPrinterName: name, settings: getAppSettings() });
});

export default router;
