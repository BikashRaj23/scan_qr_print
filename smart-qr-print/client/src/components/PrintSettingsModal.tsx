import React, { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { PrintJob, PrintSettings, PrinterInfo } from '../types';

interface PrintSettingsModalProps {
  job: PrintJob | null;
  printers: PrinterInfo[];
  onClose: () => void;
  onSave: (jobId: string, settings: PrintSettings, approveNow: boolean) => void;
}

export const PrintSettingsModal: React.FC<PrintSettingsModalProps> = ({ job, printers, onClose, onSave }) => {
  const [settings, setSettings] = useState<PrintSettings | null>(null);

  useEffect(() => {
    if (job) {
      const defaultPrinter = printers.find((p) => p.isDefault)?.name || printers[0]?.name || '';
      setSettings({
        ...job.settings,
        printerName: job.settings.printerName || defaultPrinter,
      });
    }
  }, [job, printers]);

  if (!job || !settings) return null;

  const selectedPrinter = printers.find((p) => p.name === settings.printerName);
  const caps = selectedPrinter?.capabilities;
  const update = <K extends keyof PrintSettings>(key: K, value: PrintSettings[K]) =>
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold">Print Configuration</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job.originalName} ({job.pageCount} page{job.pageCount === 1 ? '' : 's'})
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
          {/* Printer & Paper */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Printer</label>
              <select
                value={settings.printerName}
                onChange={(e) => update('printerName', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {printers.length === 0 ? (
                  <option value="">No printers detected (connect local agent)</option>
                ) : (
                  printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName} ({p.status})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Paper Size</label>
              <select
                value={settings.paperSize}
                onChange={(e) => update('paperSize', e.target.value as PrintSettings['paperSize'])}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {(caps?.paperSizes || ['A4', 'A3', 'A5', 'A6', 'Letter', 'Legal', 'Executive', '4x6', '5x7', 'Custom']).map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  )
                )}
                <option value="Custom">Custom (mm)</option>
              </select>
            </div>

            {settings.paperSize === 'Custom' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Width (mm)</label>
                  <input
                    type="number"
                    min={50}
                    max={1000}
                    value={settings.customWidthMm || 210}
                    onChange={(e) => update('customWidthMm', Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Height (mm)</label>
                  <input
                    type="number"
                    min={50}
                    max={1500}
                    value={settings.customHeightMm || 297}
                    onChange={(e) => update('customHeightMm', Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Orientation</label>
              <select
                value={settings.orientation}
                onChange={(e) => update('orientation', e.target.value as PrintSettings['orientation'])}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Sides (Duplex)</label>
              <select
                value={settings.duplex}
                onChange={(e) => update('duplex', e.target.value as PrintSettings['duplex'])}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="single">Single-sided</option>
                {(!caps || caps.supportsDuplex) && (
                  <>
                    <option value="duplex_long">Double-sided (Long Edge)</option>
                    <option value="duplex_short">Double-sided (Short Edge)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Colour Mode</label>
              <select
                value={settings.colorMode}
                onChange={(e) => update('colorMode', e.target.value as PrintSettings['colorMode'])}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="color">Full Colour</option>
                <option value="grayscale">Grayscale</option>
                <option value="bw">Black &amp; White</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Quality &amp; DPI</label>
              <div className="flex gap-2">
                <select
                  value={settings.quality}
                  onChange={(e) => update('quality', e.target.value as PrintSettings['quality'])}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="draft">Draft</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="best">Best</option>
                </select>
                <select
                  value={settings.dpi}
                  onChange={(e) => update('dpi', Number(e.target.value))}
                  className="w-24 rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {(caps?.supportedDpi || [72, 150, 300, 600]).map((d) => (
                    <option key={d} value={d}>
                      {d} DPI
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Document Settings */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Document Options</h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Copies</label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={settings.copies}
                  onChange={(e) => update('copies', Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Page Range</label>
                <input
                  type="text"
                  placeholder="all or 1-3,5"
                  value={settings.pageRange}
                  onChange={(e) => update('pageRange', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Pages / Sheet</label>
                <select
                  value={settings.pagesPerSheet}
                  onChange={(e) => update('pagesPerSheet', Number(e.target.value) as PrintSettings['pagesPerSheet'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {[1, 2, 4, 6, 9, 16].map((n) => (
                    <option key={n} value={n}>
                      {n} per sheet
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Scaling</label>
                <select
                  value={settings.scaling}
                  onChange={(e) => update('scaling', e.target.value as PrintSettings['scaling'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="fit">Fit to Page</option>
                  <option value="actual">Actual Size</option>
                  <option value="custom">Custom Scale</option>
                </select>
              </div>
              {settings.scaling === 'custom' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Scale %</label>
                  <input
                    type="number"
                    min={10}
                    max={400}
                    value={settings.customScalePercent || 100}
                    onChange={(e) => update('customScalePercent', Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={settings.collate}
                    onChange={(e) => update('collate', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Collate copies
                </label>
              </div>
            </div>
          </div>

          {/* Photo Printing */}
          {(job.isImage || settings.isPhotoMode) && (
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Photo Printing</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Photo Size</label>
                  <select
                    value={settings.photoSize || '4x6'}
                    onChange={(e) => update('photoSize', e.target.value as PrintSettings['photoSize'])}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="4x6">4 × 6 in</option>
                    <option value="5x7">5 × 7 in</option>
                    <option value="A4">A4</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Fit Mode</label>
                  <select
                    value={settings.photoFit}
                    onChange={(e) => update('photoFit', e.target.value as PrintSettings['photoFit'])}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="fit">Fit</option>
                    <option value="fill">Fill</option>
                    <option value="original">Original Size</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">Rotation</label>
                  <select
                    value={settings.rotation}
                    onChange={(e) => update('rotation', Number(e.target.value) as PrintSettings['rotation'])}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value={0}>0°</option>
                    <option value={90}>90°</option>
                    <option value={180}>180°</option>
                    <option value={270}>270°</option>
                  </select>
                </div>
                <div className="flex items-center">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={settings.borderless}
                      onChange={(e) => update('borderless', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    Borderless printing
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button onClick={() => onSave(job.id, settings, false)} className="btn-secondary">
            Save Settings
          </button>
          <button onClick={() => onSave(job.id, settings, true)} className="btn-primary">
            <Printer className="h-4 w-4" />
            Approve &amp; Print
          </button>
        </div>
      </div>
    </div>
  );
};
