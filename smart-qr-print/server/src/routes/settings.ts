import { Router } from 'express';
import { getAppSettings, getDb, saveAppSettings } from '../db';
import { emitDashboard } from '../socket';

const router = Router();

router.get('/', (_req, res) => {
  res.json({ settings: getAppSettings() });
});

router.patch('/', (req, res) => {
  const body = req.body || {};
  const patch: Record<string, any> = {};

  if (typeof body.maxFileSizeMb === 'number' && body.maxFileSizeMb >= 1 && body.maxFileSizeMb <= 500) {
    patch.maxFileSizeMb = body.maxFileSizeMb;
  }
  if (typeof body.maxFilesPerUpload === 'number' && body.maxFilesPerUpload >= 1 && body.maxFilesPerUpload <= 50) {
    patch.maxFilesPerUpload = body.maxFilesPerUpload;
  }
  if (typeof body.fileRetentionHours === 'number' && body.fileRetentionHours >= 1 && body.fileRetentionHours <= 720) {
    patch.fileRetentionHours = body.fileRetentionHours;
  }
  if (typeof body.defaultPrinterName === 'string') {
    patch.defaultPrinterName = body.defaultPrinterName;
  }
  if (body.defaultPrintSettings && typeof body.defaultPrintSettings === 'object') {
    patch.defaultPrintSettings = body.defaultPrintSettings;
  }

  const settings = saveAppSettings(patch);
  emitDashboard('settings:updated', settings);
  res.json({ settings });
});

// Clear completed/failed/cancelled/rejected print history
router.delete('/history', (_req, res) => {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM jobs WHERE status IN ('completed', 'failed', 'cancelled', 'rejected')")
    .run();
  emitDashboard('history:cleared', { deleted: result.changes });
  res.json({ cleared: true, deleted: result.changes });
});

export default router;
