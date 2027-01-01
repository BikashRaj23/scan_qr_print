import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AppSettings, PrinterInfo } from '../types';

interface SettingsPageProps {
  settings: AppSettings | null;
  printers: PrinterInfo[];
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ settings, printers, onSave }) => {
  const [form, setForm] = useState<AppSettings | null>(settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  if (!form) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <div className="card p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold">Upload &amp; Retention</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Control maximum file sizes and automatic cleanup of temporary files.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Max File Size (MB)</label>
            <input
              type="number"
              min={1}
              max={500}
              value={form.maxFileSizeMb}
              onChange={(e) => setForm({ ...form, maxFileSizeMb: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Max Files / Upload</label>
            <input
              type="number"
              min={1}
              max={50}
              value={form.maxFilesPerUpload}
              onChange={(e) => setForm({ ...form, maxFilesPerUpload: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Retention (hours)</label>
            <input
              type="number"
              min={1}
              max={720}
              value={form.fileRetentionHours}
              onChange={(e) => setForm({ ...form, fileRetentionHours: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
      </div>

      <div className="card p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold">Default Print Preferences</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Applied automatically to newly uploaded files before operator review.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Default Printer</label>
            <select
              value={form.defaultPrinterName}
              onChange={(e) => setForm({ ...form, defaultPrinterName: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">System Default</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Default Paper Size</label>
            <select
              value={form.defaultPrintSettings.paperSize}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultPrintSettings: {
                    ...form.defaultPrintSettings,
                    paperSize: e.target.value as AppSettings['defaultPrintSettings']['paperSize'],
                  },
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {['A4', 'A3', 'A5', 'A6', 'Letter', 'Legal', 'Executive'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Default Colour</label>
            <select
              value={form.defaultPrintSettings.colorMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultPrintSettings: {
                    ...form.defaultPrintSettings,
                    colorMode: e.target.value as AppSettings['defaultPrintSettings']['colorMode'],
                  },
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="color">Full Colour</option>
              <option value="grayscale">Grayscale</option>
              <option value="bw">Black &amp; White</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium">Default Quality</label>
            <select
              value={form.defaultPrintSettings.quality}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultPrintSettings: {
                    ...form.defaultPrintSettings,
                    quality: e.target.value as AppSettings['defaultPrintSettings']['quality'],
                  },
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="draft">Draft</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="best">Best</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
          {saved && <span className="text-xs font-medium text-emerald-600">Saved!</span>}
        </div>
      </div>
    </form>
  );
};
