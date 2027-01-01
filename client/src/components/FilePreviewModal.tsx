import React, { useState } from 'react';
import { FileText, RotateCw, X } from 'lucide-react';
import { formatBytes } from '../api/client';
import { PrintJob } from '../types';

interface FilePreviewModalProps {
  job: PrintJob | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ job, onClose }) => {
  const [rotation, setRotation] = useState(0);
  if (!job) return null;

  const fileUrl = `/api/jobs/${job.id}/file`;
  const isPdf = job.extension === '.pdf';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="card flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold">{job.originalName}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {job.extension.toUpperCase()} · {formatBytes(job.fileSize)} · {job.pageCount} page(s)
            </p>
          </div>
          <div className="flex items-center gap-2">
            {job.isImage && (
              <button onClick={() => setRotation((r) => (r + 90) % 360)} className="btn-secondary px-3 py-1.5 text-xs">
                <RotateCw className="h-3.5 w-3.5" />
                Rotate
              </button>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-6 dark:bg-slate-950">
          {!job.fileAvailable ? (
            <div className="text-center text-sm text-slate-500">Original file has expired and was removed.</div>
          ) : job.isImage ? (
            <img
              src={fileUrl}
              alt={job.originalName}
              style={{ transform: `rotate(${rotation}deg)` }}
              className="max-h-full max-w-full rounded-lg object-contain shadow-md transition-transform"
            />
          ) : isPdf ? (
            <iframe src={fileUrl} title={job.originalName} className="h-full w-full rounded-lg border-0 bg-white" />
          ) : (
            <div className="text-center">
              <FileText className="mx-auto h-12 w-12 text-slate-400" />
              <p className="mt-3 text-sm font-medium">Inline preview is available for PDFs and images.</p>
              <a href={fileUrl} target="_blank" rel="noreferrer" className="btn-primary mt-4">
                Download / Open File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
