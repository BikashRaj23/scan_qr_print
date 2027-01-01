import React from 'react';
import { CheckCircle2, Printer, RefreshCw, Star, Usb, Wifi } from 'lucide-react';
import { PrinterInfo } from '../types';

interface PrintersPageProps {
  printers: PrinterInfo[];
  agentConnected: boolean;
  onRefresh: () => void;
  onSetDefault: (name: string) => void;
  onOpenAgentWizard: () => void;
}

export const PrintersPage: React.FC<PrintersPageProps> = ({
  printers,
  agentConnected,
  onRefresh,
  onSetDefault,
  onOpenAgentWizard,
}) => (
  <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold">Detected Printers</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          USB, Wi-Fi, and network printers discovered by the local printing agent.
        </p>
      </div>
      <div className="flex gap-2">
        <button onClick={onOpenAgentWizard} className="btn-secondary">
          Agent Setup
        </button>
        <button onClick={onRefresh} className="btn-primary">
          <RefreshCw className="h-4 w-4" />
          Refresh Printers
        </button>
      </div>
    </div>

    {printers.length === 0 ? (
      <div className="card p-12 text-center">
        <Printer className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
        <h3 className="mt-3 text-sm font-semibold">
          {agentConnected ? 'No OS printers detected' : 'Local printing agent not connected'}
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {agentConnected
            ? 'Install a printer driver in your operating system settings and click Refresh Printers.'
            : 'Start the local printing agent on this computer to discover connected printers.'}
        </p>
        <button onClick={onOpenAgentWizard} className="btn-primary mt-5">
          Open Connection Wizard
        </button>
      </div>
    ) : (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {printers.map((p) => (
          <div key={p.name} className="card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {p.connectionType === 'wifi' || p.connectionType === 'network' ? (
                    <Wifi className="h-5 w-5" />
                  ) : (
                    <Usb className="h-5 w-5" />
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                    p.status === 'ready'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : p.status === 'error' || p.status === 'offline'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {p.status}
                </span>
              </div>

              <h3 className="mt-3 text-sm font-semibold">{p.displayName}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {p.manufacturer ? `${p.manufacturer} · ` : ''}
                {p.model || p.connectionType.toUpperCase()}
              </p>
              {p.statusMessage && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{p.statusMessage}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  {p.capabilities.supportsDuplex ? 'Duplex' : 'Single-sided'}
                </span>
                {p.capabilities.supportsBorderless && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-800">Borderless</span>
                )}
                <span className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  {p.capabilities.paperSizes.length} sizes
                </span>
              </div>
            </div>

            <div className="mt-5">
              {p.isDefault ? (
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Default Printer
                </div>
              ) : (
                <button onClick={() => onSetDefault(p.name)} className="btn-secondary w-full text-xs">
                  <Star className="h-3.5 w-3.5" /> Set as Default
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);
