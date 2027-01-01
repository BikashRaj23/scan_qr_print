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

export interface PrintSettings {
  printerName: string;
  paperSize: string;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: 'portrait' | 'landscape';
  duplex: 'single' | 'duplex_long' | 'duplex_short';
  tray?: string;
  colorMode: 'color' | 'grayscale' | 'bw';
  quality: 'draft' | 'normal' | 'high' | 'best';
  dpi: number;
  pageRange: string;
  copies: number;
  pagesPerSheet: number;
  collate: boolean;
  scaling: 'fit' | 'actual' | 'custom';
  customScalePercent?: number;
  margins: string;
  isPhotoMode: boolean;
  photoSize?: string;
  borderless: boolean;
  photoFit: 'fit' | 'fill' | 'original';
  rotation: number;
}

export interface PrintResult {
  success: boolean;
  spoolJobId?: string;
  errorMessage?: string;
}

export interface PlatformPrintAdapter {
  listPrinters(): Promise<PrinterInfo[]>;
  printFile(filePath: string, settings: PrintSettings): Promise<PrintResult>;
  cancelJob(spoolJobId: string): Promise<boolean>;
}
