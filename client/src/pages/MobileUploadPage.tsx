import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Image as ImageIcon, QrCode, UploadCloud, X } from 'lucide-react';
import { api, formatBytes, getSocket } from '../api/client';

interface MobileUploadPageProps {
  token: string;
}

interface SelectedFile {
  id: string;
  file: File;
  status: 'ready' | 'uploading' | 'done' | 'error';
  error?: string;
}

export const MobileUploadPage: React.FC<MobileUploadPageProps> = ({ token }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [validating, setValidating] = useState(true);
  const [sessionValid, setSessionValid] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [colorMode, setColorMode] = useState<'color' | 'grayscale' | 'bw'>('color');
  const [copies, setCopies] = useState(1);
  const [paperSize, setPaperSize] = useState<'A4' | 'Letter' | '4x6' | '5x7'>('A4');
  const [submitMessage, setSubmitMessage] = useState('');

  useEffect(() => {
    api
      .validateToken(token)
      .then((res) => {
        setSessionValid(res.valid);
        if (!res.valid) setSessionError(res.reason || 'Session inactive');
      })
      .catch((err) => {
        setSessionValid(false);
        setSessionError(err.message || 'Invalid QR session.');
      })
      .finally(() => setValidating(false));

    const socket = getSocket();
    socket.emit('join:session', token);
    socket.on('session:status', (payload: { isActive: boolean; reason?: string }) => {
      if (!payload.isActive) {
        setSessionValid(false);
        setSessionError(payload.reason || 'Session paused by operator.');
      } else {
        setSessionValid(true);
        setSessionError('');
      }
    });

    return () => {
      socket.off('session:status');
    };
  }, [token]);

  const handleSelectFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const additions: SelectedFile[] = Array.from(fileList).map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
      file,
      status: 'ready',
    }));
    setFiles((prev) => [...prev, ...additions]);
    setSubmitMessage('');
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSubmit = async () => {
    const ready = files.filter((f) => f.status === 'ready');
    if (ready.length === 0) return;

    setUploading(true);
    setProgress(0);
    setSubmitMessage('');

    const formData = new FormData();
    for (const item of ready) {
      formData.append('files', item.file);
    }
    formData.append('settings', JSON.stringify({ colorMode, copies, paperSize }));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/uploads/${encodeURIComponent(token)}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        setFiles((prev) => prev.map((f) => ({ ...f, status: 'done' })));
        setSubmitMessage(
          `Uploaded ${res.jobs.length} file(s)! The operator will approve and start printing shortly.`
        );
      } else {
        let message = 'Upload failed';
        try {
          message = JSON.parse(xhr.responseText).error || message;
        } catch {
          // ignore
        }
        setFiles((prev) => prev.map((f) => (f.status === 'ready' ? { ...f, status: 'error', error: message } : f)));
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setSubmitMessage('Network error while uploading. Please try again.');
    };

    xhr.send(formData);
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-indigo-600">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold leading-tight">Smart QR Print</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Upload photos or documents directly to print</p>
          </div>
        </div>

        {validating ? (
          <div className="card p-8 text-center text-sm text-slate-500">Checking QR session...</div>
        ) : !sessionValid ? (
          <div className="card p-8 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
            <h2 className="mt-3 text-base font-semibold">Session Unavailable</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{sessionError}</p>
          </div>
        ) : (
          <>
            <div
              onClick={() => inputRef.current?.click()}
              className="card cursor-pointer border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-indigo-500 dark:border-slate-700"
            >
              <UploadCloud className="mx-auto h-10 w-10 text-indigo-600 dark:text-indigo-400" />
              <p className="mt-3 text-sm font-medium">Tap to select files or photos</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, JPG, PNG, WEBP, TIFF
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.rtf,.odt,.ods,.odp,.jpg,.jpeg,.png,.webp,.tiff,.tif,.bmp,.gif"
                onChange={(e) => handleSelectFiles(e.target.files)}
              />
            </div>

            {files.length > 0 && (
              <div className="card divide-y divide-slate-100 dark:divide-slate-800">
                {files.map((item) => {
                  const isImg = item.file.type.startsWith('image/');
                  return (
                    <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {isImg ? (
                          <ImageIcon className="h-5 w-5 shrink-0 text-indigo-500" />
                        ) : (
                          <FileText className="h-5 w-5 shrink-0 text-slate-500" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{item.file.name}</div>
                          <div className="text-xs text-slate-500">
                            {formatBytes(item.file.size)} ·{' '}
                            {item.status === 'done' ? 'Sent' : item.status === 'error' ? item.error : 'Ready'}
                          </div>
                        </div>
                      </div>
                      {item.status === 'done' ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                      ) : (
                        <button
                          onClick={() => removeFile(item.id)}
                          disabled={uploading}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="card grid grid-cols-3 gap-3 p-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Paper</label>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                  <option value="4x6">4×6 Photo</option>
                  <option value="5x7">5×7 Photo</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Colour</label>
                <select
                  value={colorMode}
                  onChange={(e) => setColorMode(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="color">Colour</option>
                  <option value="grayscale">Grayscale</option>
                  <option value="bw">B&amp;W</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Copies</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Uploading...</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {submitMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                {submitMessage}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={uploading || files.filter((f) => f.status === 'ready').length === 0}
              className="btn-primary w-full py-3 text-sm"
            >
              {uploading ? 'Uploading...' : 'Send to Printer Queue'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
