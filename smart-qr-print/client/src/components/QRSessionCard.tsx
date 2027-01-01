import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Power, RefreshCw } from 'lucide-react';
import { UploadSession } from '../types';

interface QRSessionCardProps {
  session: UploadSession | null;
  qrDataUrl: string;
  loading: boolean;
  onToggleActive: () => void;
  onRegenerate: () => void;
}

export const QRSessionCard: React.FC<QRSessionCardProps> = ({
  session,
  qrDataUrl,
  loading,
  onToggleActive,
  onRegenerate,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!session) return;
    await navigator.clipboard.writeText(session.uploadUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Customer Upload QR Code</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Scan with any smartphone camera — no app or login required.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            session?.isActive
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
          }`}
        >
          {session?.isActive ? 'Active' : 'Inactive'}
        </span>
      </div>

      <div className="mt-5 flex flex-col items-center">
        <div
          className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 transition dark:border-slate-700 ${
            session?.isActive ? '' : 'opacity-40 grayscale'
          }`}
        >
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Upload session QR code" className="h-52 w-52 object-contain" />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-400">Loading QR...</div>
          )}
          {!session?.isActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/20">
              <span className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white">Paused</span>
            </div>
          )}
        </div>

        {session && (
          <div className="mt-4 flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
            <span className="flex-1 truncate font-mono">{session.uploadUrl}</span>
            <button onClick={handleCopy} className="hover:text-slate-900 dark:hover:text-white" title="Copy URL">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <a
              href={session.uploadUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-white"
              title="Open mobile upload page"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button onClick={onToggleActive} disabled={loading || !session} className="btn-secondary">
          <Power className="h-4 w-4" />
          {session?.isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button onClick={onRegenerate} disabled={loading} className="btn-primary">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Regenerate
        </button>
      </div>
    </div>
  );
};
