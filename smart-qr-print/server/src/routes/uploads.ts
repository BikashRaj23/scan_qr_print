import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config';
import { getAppSettings, getDb, mapJobRow } from '../db';
import { processUploadedFile } from '../fileProcessor';
import {
  ALLOWED_EXTENSIONS,
  isAllowedMimeType,
  sanitizeFilename,
  validateFileMagicBytes,
} from '../security';
import { emitDashboard, emitSession } from '../socket';
import { DEFAULT_PRINT_SETTINGS, PrintSettings } from '../types';

const router = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(config.uploadDir)) {
      fs.mkdirSync(config.uploadDir, { recursive: true });
    }
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: config.maxFileSizeMb * 1024 * 1024,
    files: config.maxFilesPerUpload,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error(`Unsupported file extension: ${ext || 'none'}`));
    }
    if (file.mimetype && !isAllowedMimeType(file.mimetype) && file.mimetype !== 'application/octet-stream') {
      return cb(new Error(`Unsupported MIME type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});

// Upload one or more files for a valid active QR session token
router.post('/:token', (req, res) => {
  const db = getDb();
  const token = req.params.token;
  const sessionRow = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token) as
    | Record<string, any>
    | undefined;

  if (!sessionRow) {
    return res.status(404).json({ error: 'Invalid upload session.' });
  }
  if (!sessionRow.is_active || new Date(sessionRow.expires_at).getTime() <= Date.now()) {
    return res.status(403).json({ error: 'This upload session is inactive or expired.' });
  }

  upload.array('files', config.maxFilesPerUpload)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed.' });
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No files were uploaded.' });
    }

    const appSettings = getAppSettings();
    let requestedSettings: Partial<PrintSettings> = {};
    if (typeof req.body?.settings === 'string') {
      try {
        requestedSettings = JSON.parse(req.body.settings);
      } catch {
        requestedSettings = {};
      }
    }

    const createdJobs = [];
    const rejectedFiles: Array<{ filename: string; reason: string }> = [];

    for (const file of files) {
      const originalName = sanitizeFilename(file.originalname);
      const ext = path.extname(originalName).toLowerCase();

      // Magic-byte validation to block disguised executables / corrupt files
      const check = validateFileMagicBytes(file.path, ext);
      if (!check.valid) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // ignore
        }
        rejectedFiles.push({ filename: originalName, reason: check.reason || 'Invalid file signature' });
        continue;
      }

      // Dynamic size limit from app settings
      const maxBytes = Math.max(1, appSettings.maxFileSizeMb) * 1024 * 1024;
      if (file.size > maxBytes) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // ignore
        }
        rejectedFiles.push({
          filename: originalName,
          reason: `File exceeds limit of ${appSettings.maxFileSizeMb} MB`,
        });
        continue;
      }

      const meta = await processUploadedFile(file.path, file.filename, ext, config.uploadDir);
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      const jobSettings: PrintSettings = {
        ...DEFAULT_PRINT_SETTINGS,
        ...appSettings.defaultPrintSettings,
        ...requestedSettings,
        printerName:
          requestedSettings.printerName ||
          appSettings.defaultPrinterName ||
          appSettings.defaultPrintSettings.printerName ||
          '',
        isPhotoMode: requestedSettings.isPhotoMode ?? meta.isImage,
      };

      db.prepare(
        `INSERT INTO jobs (
          id, session_id, original_name, stored_name, thumbnail_name,
          mime_type, extension, file_size, page_count, is_image,
          status, progress, error_message, settings_json,
          created_at, updated_at, file_available
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, NULL, ?, ?, ?, 1)`
      ).run(
        id,
        sessionRow.id,
        originalName,
        file.filename,
        meta.thumbnailName,
        file.mimetype || 'application/octet-stream',
        ext,
        file.size,
        meta.pageCount,
        meta.isImage ? 1 : 0,
        JSON.stringify(jobSettings),
        nowIso,
        nowIso
      );

      const jobRow = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, any>;
      const job = mapJobRow(jobRow);
      createdJobs.push(job);
      emitDashboard('job:created', job);
    }

    if (createdJobs.length > 0) {
      emitSession(token, 'upload:accepted', {
        count: createdJobs.length,
        jobs: createdJobs.map((j) => ({ id: j.id, originalName: j.originalName, status: j.status })),
      });
    }

    const status = createdJobs.length > 0 ? 201 : 400;
    return res.status(status).json({ jobs: createdJobs, rejectedFiles });
  });
});

export default router;
