export type JobStatus = 'pending' | 'approved' | 'printing' | 'paused' | 'completed' | 'failed' | 'rejected' | 'cancelled';

export interface PrintSettings {
  printerName: string;
  paperSize: 'A4' | 'A3' | 'A5' | 'A6' | 'Letter' | 'Legal' | 'Executive' | '4x6' | '5x7' | 'Custom';
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: 'portrait' | 'landscape';
  duplex: 'single' | 'duplex_long' | 'duplex_short';
  tray?: string;
  colorMode: 'color' | 'grayscale' | 'bw';
  quality: 'draft' | 'normal' | 'high' | 'best';
  dpi: number;
  // Document printing
  pageRange: string; // e.g. "all", "1-3,5"
  copies: number;
  pagesPerSheet: 1 | 2 | 4 | 6 | 9 | 16;
  collate: boolean;
  scaling: 'fit' | 'actual' | 'custom';
  customScalePercent?: number;
  margins: 'normal' | 'narrow' | 'none' | 'custom';
  // Photo printing
  isPhotoMode: boolean;
  photoSize?: '4x6' | '5x7' | 'A4' | 'Custom';
  borderless: boolean;
  photoFit: 'fit' | 'fill' | 'original';
  rotation: 0 | 90 | 180 | 270;
}

export interface PrinterCapabilities {
  paperSizes: string[];
  colorModes: Array<'color' | 'grayscale' | 'bw'>;
  supportsDuplex: boolean;
  supportsBorderless: boolean;
  trays: string[];
  supportedDpi: number[];
}

export interface PrinterInfo {
  name: string;
  displayName: string;
  manufacturer: string;
  model: string;
  status: 'ready' | 'printing' | 'offline' | 'error' | 'paused';
  statusMessage?: string;
  isDefault: boolean;
  connectionType: 'usb' | 'wifi' | 'network' | 'virtual' | 'unknown';
  capabilities: PrinterCapabilities;
  updatedAt: string;
}

export interface AgentInfo {
  id: string;
  hostname: string;
  osPlatform: 'windows' | 'macos' | 'linux' | 'unknown';
  osVersion: string;
  osArch: string;
  agentVersion: string;
  status: 'connected' | 'disconnected';
  lastHeartbeatAt: string;
}

export interface UploadSession {
  id: string;
  token: string;
  label: string;
  isActive: boolean;
  createdAt: string;
  expiresAt: string;
  qrUrl: string;
  uploadUrl: string;
}

export interface PrintJob {
  id: string;
  sessionId: string;
  originalName: string;
  storedName: string;
  thumbnailName: string | null;
  mimeType: string;
  extension: string;
  fileSize: number;
  pageCount: number;
  isImage: boolean;
  status: JobStatus;
  progress: number;
  errorMessage: string | null;
  settings: PrintSettings;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  fileAvailable: boolean;
}

export interface AppSettings {
  maxFileSizeMb: number;
  maxFilesPerUpload: number;
  fileRetentionHours: number;
  defaultPrinterName: string;
  defaultPrintSettings: PrintSettings;
}

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  printerName: '',
  paperSize: 'A4',
  orientation: 'portrait',
  duplex: 'single',
  tray: 'auto',
  colorMode: 'color',
  quality: 'normal',
  dpi: 300,
  pageRange: 'all',
  copies: 1,
  pagesPerSheet: 1,
  collate: true,
  scaling: 'fit',
  customScalePercent: 100,
  margins: 'normal',
  isPhotoMode: false,
  photoSize: '4x6',
  borderless: false,
  photoFit: 'fit',
  rotation: 0,
};
