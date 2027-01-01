import React from 'react';
import { CheckCircle2, Cpu, Download, RefreshCw, Terminal, X, XCircle } from 'lucide-react';
import { BrowserOsInfo, LocalAgentState } from '../hooks/useAgentStatus';
import { AgentInfo } from '../types';

interface AgentWizardModalProps {
  open: boolean;
  onClose: () => void;
  browserOs: BrowserOsInfo;
  status: LocalAgentState;
  agent: AgentInfo | null;
  checking: boolean;
  onProbe: () => void;
  onReconnect: () => void;
  onDisconnect: () => void;
}

export const AgentWizardModal: React.FC<AgentWizardModalProps> = ({
  open,
  onClose,
  browserOs,
  status,
  agent,
  checking,
  onProbe,
  onReconnect,
  onDisconnect,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Local Printing Agent Setup</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Required to discover OS printers and send approved jobs directly to hardware.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/50">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Detected OS</div>
            <div className="mt-0.5 font-semibold">
              {agent ? `${agent.osPlatform.toUpperCase()} ${agent.osVersion}` : browserOs.label}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Architecture</div>
            <div className="mt-0.5 font-semibold">{agent?.osArch || browserOs.arch}</div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Agent Status</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-semibold">
              {status === 'connected' ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Connected
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5 text-rose-500" />
                  {status === 'disconnected' ? 'Disconnected' : 'Not Installed / Stopped'}
                </>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Agent Version</div>
            <div className="mt-0.5 font-semibold">{agent?.agentVersion || '—'}</div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Download className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Recommended Installer: {browserOs.installerFormat}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Package: <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">{browserOs.installerFilename}</code>
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-slate-100">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <code className="overflow-x-auto whitespace-nowrap">{browserOs.commandHint}</code>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              For security, the local agent binds only to <code>127.0.0.1:4050</code> and never installs without your
              explicit permission.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <button onClick={onProbe} disabled={checking} className="btn-secondary">
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            Re-check
          </button>
          {status === 'connected' ? (
            <button onClick={onDisconnect} className="btn-danger">
              Disconnect
            </button>
          ) : (
            <button onClick={onReconnect} className="btn-primary">
              Connect / Reconnect
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
