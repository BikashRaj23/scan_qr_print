import { execFile } from 'child_process';
import { promisify } from 'util';
import { PlatformPrintAdapter, PrinterCapabilities, PrinterInfo, PrintResult, PrintSettings } from './types';

const execFileAsync = promisify(execFile);

const DEFAULT_CUPS_CAPABILITIES: PrinterCapabilities = {
  paperSizes: ['A4', 'A3', 'A5', 'A6', 'Letter', 'Legal', 'Executive', '4x6', '5x7'],
  colorModes: ['color', 'grayscale', 'bw'],
  supportsDuplex: false,
  supportsBorderless: false,
  trays: ['auto'],
  supportedDpi: [150, 300, 600],
};

function inferConnectionType(deviceUri: string): PrinterInfo['connectionType'] {
  const uri = deviceUri.toLowerCase();
  if (uri.startsWith('usb://')) return 'usb';
  if (uri.startsWith('ipp://') || uri.startsWith('ipps://') || uri.startsWith('dnssd://')) return 'wifi';
  if (uri.startsWith('socket://') || uri.startsWith('lpd://') || uri.startsWith('smb://')) return 'network';
  if (uri.includes('pdf') || uri.includes('cups-pdf')) return 'virtual';
  return 'unknown';
}

function mapPaperSizeToCupsMedia(size: string, customW?: number, customH?: number, borderless?: boolean): string {
  const map: Record<string, string> = {
    A4: 'A4',
    A3: 'A3',
    A5: 'A5',
    A6: 'A6',
    Letter: 'Letter',
    Legal: 'Legal',
    Executive: 'Executive',
    '4x6': '4x6',
    '5x7': '5x7',
  };
  if (size === 'Custom' && customW && customH) {
    return `Custom.${customW}x${customH}mm`;
  }
  const base = map[size] || 'A4';
  return borderless ? `${base}.Borderless` : base;
}

export function buildCupsLpArgs(filePath: string, settings: PrintSettings): string[] {
  const args: string[] = [];

  if (settings.printerName) {
    args.push('-d', settings.printerName);
  }
  args.push('-n', String(Math.max(1, Math.min(999, settings.copies || 1))));

  const media = mapPaperSizeToCupsMedia(
    settings.isPhotoMode && settings.photoSize ? settings.photoSize : settings.paperSize,
    settings.customWidthMm,
    settings.customHeightMm,
    settings.borderless
  );
  args.push('-o', `media=${media}`);

  if (settings.orientation === 'landscape') {
    args.push('-o', 'landscape');
  } else {
    args.push('-o', 'portrait');
  }

  if (settings.duplex === 'duplex_long') {
    args.push('-o', 'sides=two-sided-long-edge');
  } else if (settings.duplex === 'duplex_short') {
    args.push('-o', 'sides=two-sided-short-edge');
  } else {
    args.push('-o', 'sides=one-sided');
  }

  if (settings.tray && settings.tray !== 'auto') {
    args.push('-o', `InputSlot=${settings.tray}`);
  }

  if (settings.colorMode === 'grayscale' || settings.colorMode === 'bw') {
    args.push('-o', 'ColorModel=Gray');
  } else {
    args.push('-o', 'ColorModel=RGB');
  }

  const qualityMap: Record<string, string> = {
    draft: '3',
    normal: '4',
    high: '5',
    best: '5',
  };
  args.push('-o', `print-quality=${qualityMap[settings.quality] || '4'}`);

  if (settings.pageRange && settings.pageRange.trim().toLowerCase() !== 'all') {
    args.push('-o', `page-ranges=${settings.pageRange.replace(/\s+/g, '')}`);
  }

  if (settings.pagesPerSheet && settings.pagesPerSheet > 1) {
    args.push('-o', `number-up=${settings.pagesPerSheet}`);
  }

  args.push('-o', `Collate=${settings.collate ? 'True' : 'False'}`);

  if (settings.scaling === 'fit' || (settings.isPhotoMode && settings.photoFit === 'fit')) {
    args.push('-o', 'fit-to-page');
  } else if (settings.scaling === 'custom' && settings.customScalePercent) {
    args.push('-o', `scaling=${Math.max(10, Math.min(400, settings.customScalePercent))}`);
  }

  if (settings.isPhotoMode && settings.photoFit === 'fill') {
    args.push('-o', 'fill');
  }

  if (settings.rotation && [90, 180, 270].includes(settings.rotation)) {
    args.push('-o', `orientation-requested=${settings.rotation === 90 ? 4 : settings.rotation === 180 ? 6 : 5}`);
  }

  args.push('--', filePath);
  return args;
}

async function queryPrinterCapabilities(printerName: string): Promise<PrinterCapabilities> {
  const caps: PrinterCapabilities = {
    ...DEFAULT_CUPS_CAPABILITIES,
    paperSizes: [...DEFAULT_CUPS_CAPABILITIES.paperSizes],
    colorModes: [...DEFAULT_CUPS_CAPABILITIES.colorModes],
    trays: [...DEFAULT_CUPS_CAPABILITIES.trays],
    supportedDpi: [...DEFAULT_CUPS_CAPABILITIES.supportedDpi],
  };

  try {
    const { stdout } = await execFileAsync('lpoptions', ['-p', printerName, '-l'], { timeout: 5000 });
    const lines = stdout.split('\n');
    for (const line of lines) {
      if (line.startsWith('Duplex/') || line.includes('two-sided')) {
        caps.supportsDuplex = true;
      }
      if (line.toLowerCase().includes('borderless')) {
        caps.supportsBorderless = true;
      }
      if (line.startsWith('InputSlot/')) {
        const [, opts] = line.split(':');
        if (opts) {
          const parsed = opts
            .trim()
            .split(/\s+/)
            .map((t) => t.replace(/^\*/, ''));
          if (parsed.length > 0) caps.trays = parsed;
        }
      }
    }
  } catch {
    // lpoptions may fail for restricted/offline printers; return safe baseline
  }

  return caps;
}

export class CupsPrintAdapter implements PlatformPrintAdapter {
  async listPrinters(): Promise<PrinterInfo[]> {
    const printers: PrinterInfo[] = [];
    const nowIso = new Date().toISOString();

    try {
      const { stdout: statusOut } = await execFileAsync('lpstat', ['-p', '-d'], { timeout: 8000 });
      const { stdout: uriOut } = await execFileAsync('lpstat', ['-v'], { timeout: 8000 }).catch(() => ({
        stdout: '',
      }));

      let defaultPrinter = '';
      const defaultMatch = statusOut.match(/system default destination:\s*(.+)/i);
      if (defaultMatch) defaultPrinter = defaultMatch[1].trim();

      const uriMap = new Map<string, string>();
      for (const line of uriOut.split('\n')) {
        const m = line.match(/device for\s+([^:]+):\s*(.+)/i);
        if (m) uriMap.set(m[1].trim(), m[2].trim());
      }

      for (const line of statusOut.split('\n')) {
        const m = line.match(/^printer\s+(\S+)\s+(is\s+idle|now printing|disabled)(.*)$/i);
        if (!m) continue;
        const name = m[1].trim();
        const stateText = m[2].toLowerCase();
        const detail = (m[3] || '').trim();

        let status: PrinterInfo['status'] = 'ready';
        if (stateText.includes('now printing')) status = 'printing';
        else if (stateText.includes('disabled')) status = 'paused';
        if (/offline|unreachable|jam|paper/i.test(detail)) status = 'error';

        const deviceUri = uriMap.get(name) || '';
        const capabilities = await queryPrinterCapabilities(name);

        printers.push({
          name,
          displayName: name.replace(/_/g, ' '),
          manufacturer: '',
          model: deviceUri ? deviceUri.split('://')[0].toUpperCase() : 'CUPS Printer',
          status,
          statusMessage: detail || undefined,
          isDefault: name === defaultPrinter,
          connectionType: inferConnectionType(deviceUri),
          capabilities,
          updatedAt: nowIso,
        });
      }
    } catch (err: any) {
      if (err?.code === 'ENOENT') {
        console.warn('[agent/cups] CUPS utilities (lpstat) not installed on this system.');
      }
      // Return empty array honestly when CUPS is unavailable or has no printers configured
      return [];
    }

    return printers;
  }

  async printFile(filePath: string, settings: PrintSettings): Promise<PrintResult> {
    try {
      const args = buildCupsLpArgs(filePath, settings);
      const { stdout } = await execFileAsync('lp', args, { timeout: 20000 });
      const match = stdout.match(/request id is\s+(\S+)/i);
      return {
        success: true,
        spoolJobId: match ? match[1] : undefined,
      };
    } catch (err: any) {
      return {
        success: false,
        errorMessage: err?.stderr?.trim() || err?.message || 'Failed to submit print job to CUPS',
      };
    }
  }

  async cancelJob(spoolJobId: string): Promise<boolean> {
    try {
      await execFileAsync('cancel', [spoolJobId], { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }
}
