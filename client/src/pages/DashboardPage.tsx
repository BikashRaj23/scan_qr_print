import React from 'react';
import { Check, Clock, Cpu, Eye, FileText, Image as ImageIcon, Printer, SlidersHorizontal, X } from 'lucide-react';
import { formatBytes, formatDateTime } from '../api/client';
import { QRSessionCard } from '../components/QRSessionCard';
import { StatusBadge } from '../components/StatusBadge';
import { BrowserOsInfo, LocalAgentState } from '../hooks/useAgentStatus';
import { AgentInfo, PrintJob, PrinterInfo, UploadSession } from '../types';

interface DashboardPageProps {
  session: UploadSession | null;
  qrDataUrl: string;
  sessionLoading: boolean;
  jobs: PrintJob[];
  printers: PrinterInfo[];
  agentStatus: LocalAgentState;
  agent: AgentInfo | null;
  browserOs: BrowserOsInfo;
  onToggleSession: () => void;
  onRegenerateSession: () => void;
  onApprove: (job: PrintJob) => void;
  onReject: (job: PrintJob) => void;
  onPreview: (job: PrintJob) => void;
  onConfigure: (job: PrintJob) => void;
  onOpenAgentWizard: () => void;
  onNavigateQueue: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  session,
  qrDataUrl,
  sessionLoading,
  jobs,
  printers,
  agentStatus,
  agent,
  browserOs,
  onToggleSession,
  onRegenerateSession,
  onApprove,
  onReject,
  onPreview,
  onConfigure,
  onOpenAgentWizard,
  onNavigateQueue,
}) => {
  const pendingCount = jobs.filter((j) => j.status === 'pending').length;
  const printingCount = jobs.filter((j) => j.status === 'printing' || j.status === 'approved').length;
  const completedCount = jobs.filter((j) => j.status === 'completed').length;
  const queuePreview = jobs.filter((j) => ['pending', 'approved', 'printing', 'failed'].includes(j.status)).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pending Approval</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">{pendingCount}</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Active Printing</span>
            <Printer className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">{printingCount}</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Completed Jobs</span>
            <Check className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">{completedCount}</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Connected Printers</span>
            <Cpu className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 text-2xl font-semibold">{printers.length}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <QRSessionCard
            session={session}
            qrDataUrl={qrDataUrl}
            loading={sessionLoading}
            onToggleActive={onToggleSession}
            onRegenerate={onRegenerateSession}
          />

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">Local Printing Agent</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {agent ? `${agent.osPlatform.toUpperCase()} ${agent.osVersion} (${agent.osArch})` : `${browserOs.label} (${browserOs.arch})`}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  agentStatus === 'connected'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                }`}
              >
                {agentStatus === 'connected' ? 'Connected' : agentStatus === 'disconnected' ? 'Disconnected' : 'Not Installed'}
              </span>
            </div>
            <button onClick={onOpenAgentWizard} className="btn-secondary mt-4 w-full text-xs">
              {agentStatus === 'connected' ? 'Manage Agent Connection' : 'Install & Connect Agent'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold">Incoming Print Queue</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Files uploaded via QR code appear here in real time.
                </p>
              </div>
              <button onClick={onNavigateQueue} className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                View all →
              </button>
            </div>

            {queuePreview.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <Printer className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
                <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">No active print jobs</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Scan the QR code from a smartphone to upload documents or photos.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {queuePreview.map((job) => (
                  <div key={job.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {job.isImage ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{job.originalName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {formatBytes(job.fileSize)} · {job.pageCount} pg · {job.settings.copies}× {job.settings.paperSize} · {formatDateTime(job.createdAt)}
                        </div>
                        {job.errorMessage && (
                          <div className="mt-0.5 text-xs text-rose-600 dark:text-rose-400">{job.errorMessage}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge status={job.status} />
                      <button onClick={() => onPreview(job)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Preview">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => onConfigure(job)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Settings">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                      {job.status === 'pending' && (
                        <>
                          <button onClick={() => onApprove(job)} className="btn-primary px-3 py-1.5 text-xs">
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button onClick={() => onReject(job)} className="btn-danger px-2.5 py-1.5 text-xs" title="Reject">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
