import { execFile } from 'child_process';
import { promisify } from 'util';
import { PlatformPrintAdapter, PrinterInfo, PrintResult, PrintSettings } from './types';

const execFileAsync = promisify(execFile);

function mapWindowsStatus(statusCode: number): { status: PrinterInfo['status']; message?: string } {
  // Microsoft Win32_Printer PrinterStatus / ExtendedPrinterStatus codes
  switch (statusCode) {
    case 3:
      return { status: 'ready' };
    case 4:
      return { status: 'printing' };
    case 5:
      return { status: 'ready', message: 'Warming up' };
    case 6:
    case 7:
      return { status: 'offline', message: 'Printer offline or stopped' };
    default:
      return { status: 'ready' };
  }
}

function mapDetectedError(errorCode: number): string | undefined {
  switch (errorCode) {
    case 4:
      return 'Low paper';
    case 5:
      return 'Out of paper';
    case 6:
      return 'Low toner/ink';
    case 7:
      return 'No toner/ink';
    case 8:
      return 'Cover/door open';
    case 9:
      return 'Paper jam';
    case 10:
      return 'Offline';
    default:
      return undefined;
  }
}

export class WindowsPrintAdapter implements PlatformPrintAdapter {
  async listPrinters(): Promise<PrinterInfo[]> {
    const psScript = `
      Get-CimInstance Win32_Printer | Select-Object Name,DriverName,Default,PortName,PrinterStatus,DetectedErrorState,WorkOffline | ConvertTo-Json -Compress
    `;

    try {
      const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
        timeout: 12000,
      });

      const trimmed = stdout.trim();
      if (!trimmed) return [];

      const raw = JSON.parse(trimmed);
      const list = Array.isArray(raw) ? raw : [raw];
      const nowIso = new Date().toISOString();

      return list.map((p: any) => {
        const port = String(p.PortName || '').toLowerCase();
        let connectionType: PrinterInfo['connectionType'] = 'unknown';
        if (port.includes('usb')) connectionType = 'usb';
        else if (port.includes('wsd') || port.includes('ipp')) connectionType = 'wifi';
        else if (port.includes('tcp') || port.includes('ip_')) connectionType = 'network';
        else if (port.includes('portprompt') || port.includes('file') || port.includes('nul')) connectionType = 'virtual';

        const mapped = p.WorkOffline
          ? { status: 'offline' as const, message: 'Printer is offline' }
          : mapWindowsStatus(Number(p.PrinterStatus || 3));
        const errorMsg = mapDetectedError(Number(p.DetectedErrorState || 0));

        return {
          name: String(p.Name),
          displayName: String(p.Name),
          manufacturer: '',
          model: String(p.DriverName || 'Windows Printer'),
          status: errorMsg ? 'error' : mapped.status,
          statusMessage: errorMsg || mapped.message,
          isDefault: Boolean(p.Default),
          connectionType,
          capabilities: {
            paperSizes: ['A4', 'A3', 'A5', 'A6', 'Letter', 'Legal', 'Executive', '4x6', '5x7'],
            colorModes: ['color', 'grayscale', 'bw'],
            supportsDuplex: true,
            supportsBorderless: true,
            trays: ['auto'],
            supportedDpi: [150, 300, 600],
          },
          updatedAt: nowIso,
        };
      });
    } catch (err) {
      console.error('[agent/windows] Failed to query Windows printers:', err);
      return [];
    }
  }

  async printFile(filePath: string, settings: PrintSettings): Promise<PrintResult> {
    // Escapes single quotes for safe PowerShell invocation
    const safePath = filePath.replace(/'/g, "''");
    const safePrinter = (settings.printerName || '').replace(/'/g, "''");
    const copies = Math.max(1, Math.min(999, settings.copies || 1));

    // Uses Windows Shell PrintTo verb which delegates to the associated OS print driver/spooler.
    // Note: For headless PDF silent printing with custom duplex/paper-size flags, operators may install SumatraPDF.
    const psScript = safePrinter
      ? `for ($i = 0; $i -lt ${copies}; $i++) { Start-Process -FilePath '${safePath}' -Verb PrintTo -ArgumentList '"${safePrinter}"' -WindowStyle Hidden }`
      : `for ($i = 0; $i -lt ${copies}; $i++) { Start-Process -FilePath '${safePath}' -Verb Print -WindowStyle Hidden }`;

    try {
      await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
        timeout: 25000,
      });
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        errorMessage:
          err?.stderr?.trim() ||
          err?.message ||
          'Windows Print Spooler rejected the job. Ensure a default PDF/image handler and printer driver are installed.',
      };
    }
  }

  async cancelJob(_spoolJobId: string): Promise<boolean> {
    // Cancelling specific PrintTo jobs requires matching spooler job ID via Get-PrintJob/Remove-PrintJob.
    return false;
  }
}
