import React, { useState } from 'react';
import { Check, Eye, Pause, Printer, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { formatBytes, formatDateTime } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { JobStatus, PrintJob } from '../types';

interface PrintQueuePageProps {
  jobs: PrintJob[];
  onApprove: (job: PrintJob) => void;
  onReject: (job: PrintJob) => void;
  onPause: (job: PrintJob) => void;
  onCancel: (job: PrintJob) => void;
  onReprint: (job: PrintJob) => void;
  onDelete: (job: PrintJob) => void;
  onPreview: (job: PrintJob) => void;
  onConfigure: (job: PrintJob) => void;
}

const FILTERS: Array<'all' | JobStatus> = ['all', 'pending', 'approved', 'printing', 'paused', 'completed', 'failed'];

export const PrintQueuePage: React.FC<PrintQueuePageProps> = ({
  jobs,
  onApprove,
  onReject,
  onPause,
  onCancel,
  onReprint,
  onDelete,
  onPreview,
  onConfigure,
}) => {
  const [filter, setFilter] = useState<'all' | JobStatus>('all');
  const filtered = filter === 'all' ? jobs : jobs.filter((j) => j.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize transition ${
              filter === f
                ? 'border-slate-900 bg-slate-900 text-white dark:border-indigo-500 dark:bg-indigo-600'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <tr>
              <th className="px-5 py-3">File</th>
              <th className="px-4 py-3">Format / Size</th>
              <th className="px-4 py-3">Pages</th>
              <th className="px-4 py-3">Configuration</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                  No jobs match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3.5">
                    <div className="max-w-[240px] truncate font-medium">{job.originalName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(job.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                    {job.extension.replace('.', '').toUpperCase()} · {formatBytes(job.fileSize)}
                  </td>
                  <td className="px-4 py-3.5 text-xs">{job.pageCount}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                    {job.settings.copies}× · {job.settings.paperSize} · {job.settings.colorMode}
                    {job.settings.printerName ? ` · ${job.settings.printerName}` : ''}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={job.status} />
                    {job.status === 'printing' && (
                      <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div className="h-full bg-indigo-600 transition-all" style={{ width: `${job.progress}%` }} />
                      </div>
                    )}
                    {job.errorMessage && (
                      <div className="mt-1 max-w-[180px] truncate text-[11px] text-rose-600">{job.errorMessage}</div>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => onPreview(job)} className="btn-secondary px-2 py-1.5 text-xs" title="Preview">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => onConfigure(job)} className="btn-secondary px-2 py-1.5 text-xs" title="Configure">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                      {job.status === 'pending' && (
                        <>
                          <button onClick={() => onApprove(job)} className="btn-primary px-2.5 py-1.5 text-xs" title="Approve & Print">
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => onReject(job)} className="btn-danger px-2 py-1.5 text-xs" title="Reject">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {(job.status === 'approved' || job.status === 'printing') && (
                        <>
                          <button onClick={() => onPause(job)} className="btn-secondary px-2 py-1.5 text-xs" title="Pause">
                            <Pause className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => onCancel(job)} className="btn-danger px-2 py-1.5 text-xs" title="Cancel">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {['completed', 'failed', 'cancelled', 'paused'].includes(job.status) && job.fileAvailable && (
                        <button onClick={() => onReprint(job)} className="btn-secondary px-2 py-1.5 text-xs" title="Reprint / Resume">
                          {job.status === 'paused' ? <Printer className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      <button onClick={() => onDelete(job)} className="btn-secondary px-2 py-1.5 text-xs text-rose-600" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
