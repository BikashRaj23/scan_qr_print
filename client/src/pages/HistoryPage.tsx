import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { formatDateTime } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { PrintJob } from '../types';

interface HistoryPageProps {
  jobs: PrintJob[];
  onReprint: (job: PrintJob) => void;
  onClearHistory: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ jobs, onReprint, onClearHistory }) => {
  const history = jobs.filter((j) => ['completed', 'failed', 'cancelled', 'rejected'].includes(j.status));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Print History</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Completed, failed, cancelled, and rejected print jobs.
          </p>
        </div>
        {history.length > 0 && (
          <button onClick={onClearHistory} className="btn-danger text-xs">
            <Trash2 className="h-3.5 w-3.5" /> Clear History
          </button>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <tr>
              <th className="px-5 py-3">File</th>
              <th className="px-4 py-3">Printer</th>
              <th className="px-4 py-3">Copies</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Reprint</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                  No print history yet.
                </td>
              </tr>
            ) : (
              history.map((job) => (
                <tr key={job.id}>
                  <td className="px-5 py-3.5 font-medium">{job.originalName}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                    {job.settings.printerName || 'Default'}
                  </td>
                  <td className="px-4 py-3.5 text-xs">{job.settings.copies}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTime(job.completedAt || job.updatedAt)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {job.fileAvailable ? (
                      <button onClick={() => onReprint(job)} className="btn-secondary px-3 py-1.5 text-xs">
                        <RotateCcw className="h-3.5 w-3.5" /> Reprint
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">File expired</span>
                    )}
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
