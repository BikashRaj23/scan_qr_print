import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { config } from './config';
import {
  AgentInfo,
  AppSettings,
  DEFAULT_PRINT_SETTINGS,
  JobStatus,
  PrintJob,
  PrintSettings,
  PrinterInfo,
  UploadSession,
} from './types';

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dir = path.dirname(config.dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(config.uploadDir)) {
    fs.mkdirSync(config.uploadDir, { recursive: true });
  }

  const db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL DEFAULT 'Main Kiosk Session',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      thumbnail_name TEXT,
      mime_type TEXT NOT NULL,
      extension TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      page_count INTEGER NOT NULL DEFAULT 1,
      is_image INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      progress INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      settings_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT,
      file_available INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS printers (
      name TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      manufacturer TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ready',
      status_message TEXT,
      is_default INTEGER NOT NULL DEFAULT 0,
      connection_type TEXT NOT NULL DEFAULT 'unknown',
      capabilities_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      hostname TEXT NOT NULL,
      os_platform TEXT NOT NULL,
      os_version TEXT NOT NULL,
      os_arch TEXT NOT NULL,
      agent_version TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'connected',
      last_heartbeat_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export function mapSessionRow(row: Record<string, any>): UploadSession {
  const uploadUrl = `${config.publicBaseUrl}/upload/${row.token}`;
  return {
    id: row.id,
    token: row.token,
    label: row.label,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    qrUrl: `${config.serverPublicUrl}/api/sessions/${row.id}/qr`,
    uploadUrl,
  };
}

export function mapJobRow(row: Record<string, any>): PrintJob {
  let settings: PrintSettings = { ...DEFAULT_PRINT_SETTINGS };
  try {
    settings = { ...DEFAULT_PRINT_SETTINGS, ...JSON.parse(row.settings_json) };
  } catch {
    // fallback to defaults
  }
  return {
    id: row.id,
    sessionId: row.session_id,
    originalName: row.original_name,
    storedName: row.stored_name,
    thumbnailName: row.thumbnail_name || null,
    mimeType: row.mime_type,
    extension: row.extension,
    fileSize: row.file_size,
    pageCount: row.page_count,
    isImage: Boolean(row.is_image),
    status: row.status as JobStatus,
    progress: row.progress,
    errorMessage: row.error_message || null,
    settings,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at || null,
    fileAvailable: Boolean(row.file_available),
  };
}

export function mapPrinterRow(row: Record<string, any>): PrinterInfo {
  return {
    name: row.name,
    displayName: row.display_name,
    manufacturer: row.manufacturer,
    model: row.model,
    status: row.status,
    statusMessage: row.status_message || undefined,
    isDefault: Boolean(row.is_default),
    connectionType: row.connection_type,
    capabilities: JSON.parse(row.capabilities_json),
    updatedAt: row.updated_at,
  };
}

export function mapAgentRow(row: Record<string, any>): AgentInfo {
  return {
    id: row.id,
    hostname: row.hostname,
    osPlatform: row.os_platform,
    osVersion: row.os_version,
    osArch: row.os_arch,
    agentVersion: row.agent_version,
    status: row.status,
    lastHeartbeatAt: row.last_heartbeat_at,
  };
}

export function getAppSettings(): AppSettings {
  const db = getDb();
  const row = db.prepare('SELECT value_json FROM settings WHERE key = ?').get('app_settings') as
    | { value_json: string }
    | undefined;

  const fallback: AppSettings = {
    maxFileSizeMb: config.maxFileSizeMb,
    maxFilesPerUpload: config.maxFilesPerUpload,
    fileRetentionHours: config.fileRetentionHours,
    defaultPrinterName: '',
    defaultPrintSettings: { ...DEFAULT_PRINT_SETTINGS },
  };

  if (!row) return fallback;
  try {
    const parsed = JSON.parse(row.value_json);
    return {
      ...fallback,
      ...parsed,
      defaultPrintSettings: {
        ...DEFAULT_PRINT_SETTINGS,
        ...(parsed.defaultPrintSettings || {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveAppSettings(next: Partial<AppSettings>): AppSettings {
  const db = getDb();
  const current = getAppSettings();
  const merged: AppSettings = {
    ...current,
    ...next,
    defaultPrintSettings: {
      ...current.defaultPrintSettings,
      ...(next.defaultPrintSettings || {}),
    },
  };
  db.prepare(
    'INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json'
  ).run('app_settings', JSON.stringify(merged));
  return merged;
}
