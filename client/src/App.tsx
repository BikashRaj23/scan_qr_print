import React, { useCallback, useEffect, useState } from 'react';
import { api, getSocket } from './api/client';
import { AgentWizardModal } from './components/AgentWizardModal';
import { FilePreviewModal } from './components/FilePreviewModal';
import { PrintSettingsModal } from './components/PrintSettingsModal';
import { NavTab, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useAgentStatus } from './hooks/useAgentStatus';
import { useTheme } from './hooks/useTheme';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { MobileUploadPage } from './pages/MobileUploadPage';
import { PrintersPage } from './pages/PrintersPage';
import { PrintQueuePage } from './pages/PrintQueuePage';
import { SettingsPage } from './pages/SettingsPage';
import { AppSettings, PrintJob, PrintSettings, PrinterInfo, UploadSession } from './types';

const PAGE_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  queue: 'Print Queue',
  printers: 'Printers',
  history: 'Print History',
  settings: 'Settings',
};

function getUploadRouteToken(): string | null {
  const match = window.location.pathname.match(/^\/upload\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const App: React.FC = () => {
  const uploadToken = getUploadRouteToken();
  if (uploadToken) {
    return <MobileUploadPage token={uploadToken} />;
  }

  return <OperatorDashboard />;
};

const OperatorDashboard: React.FC = () => {
  const { dark, toggle: toggleTheme } = useTheme();
  const agentState = useAgentStatus();

  const [tab, setTab] = useState<NavTab>('dashboard');
  const [session, setSession] = useState<UploadSession | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [sessionLoading, setSessionLoading] = useState(false);

  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);

  const [previewJob, setPreviewJob] = useState<PrintJob | null>(null);
  const [configJob, setConfigJob] = useState<PrintJob | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadAll = useCallback(async () => {
    const [sessRes, jobsRes, printersRes, settingsRes] = await Promise.all([
      api.getActiveSession().catch(() => null),
      api.getJobs('all').catch(() => ({ jobs: [] })),
      api.getPrinters().catch(() => ({ printers: [] })),
      api.getSettings().catch(() => ({ settings: null })),
    ]);
    if (sessRes) {
      setSession(sessRes.session);
      setQrDataUrl(sessRes.qrDataUrl);
    }
    setJobs(jobsRes.jobs);
    setPrinters(printersRes.printers);
    setAppSettings(settingsRes.settings);
  }, []);

  useEffect(() => {
    void loadAll();
    const socket = getSocket();
    socket.emit('join:dashboard');

    socket.on('job:created', (job: PrintJob) => {
      setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)]);
      showToast(`New file received: ${job.originalName}`);
    });
    socket.on('job:updated', (job: PrintJob) => {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? job : j)));
      if (job.status === 'completed') showToast(`Printed: ${job.originalName}`);
      if (job.status === 'failed') showToast(`Failed: ${job.errorMessage || job.originalName}`, 'error');
    });
    socket.on('job:deleted', ({ id }: { id: string }) => {
      setJobs((prev) => prev.filter((j) => j.id !== id));
    });
    socket.on('printers:updated', (next: PrinterInfo[]) => setPrinters(next));
    socket.on('session:updated', (next: UploadSession) => setSession(next));
    socket.on('settings:updated', (next: AppSettings) => setAppSettings(next));
    socket.on('history:cleared', () => {
      setJobs((prev) => prev.filter((j) => !['completed', 'failed', 'cancelled', 'rejected'].includes(j.status)));
    });
    socket.on('agent:updated', () => void agentState.probe());

    return () => {
      socket.off('job:created');
      socket.off('job:updated');
      socket.off('job:deleted');
      socket.off('printers:updated');
      socket.off('session:updated');
      socket.off('settings:updated');
      socket.off('history:cleared');
      socket.off('agent:updated');
    };
  }, [loadAll, showToast, agentState.probe]);

  const handleToggleSession = async () => {
    if (!session) return;
    setSessionLoading(true);
    try {
      const res = await api.setSessionStatus(session.id, !session.isActive);
      setSession(res.session);
      setQrDataUrl(res.qrDataUrl);
      showToast(res.session.isActive ? 'QR session activated' : 'QR session paused');
    } finally {
      setSessionLoading(false);
    }
  };

  const handleRegenerateSession = async () => {
    setSessionLoading(true);
    try {
      const res = await api.regenerateSession();
      setSession(res.session);
      setQrDataUrl(res.qrDataUrl);
      showToast('New QR code generated');
    } finally {
      setSessionLoading(false);
    }
  };

  const handleApprove = async (job: PrintJob, settingsOverride?: PrintSettings) => {
    try {
      await api.approveJob(job.id, settingsOverride);
      showToast(`Sent to printer: ${job.originalName}`);
    } catch (err: any) {
      showToast(err.message || 'Could not approve job', 'error');
    }
  };

  const handleSaveJobSettings = async (jobId: string, settings: PrintSettings, approveNow: boolean) => {
    const job = jobs.find((j) => j.id === jobId);
    setConfigJob(null);
    if (!job) return;
    try {
      if (approveNow) {
        await handleApprove(job, settings);
      } else {
        await api.updateJobSettings(jobId, settings);
        showToast('Print settings saved');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save settings', 'error');
    }
  };

  const pendingCount = jobs.filter((j) => j.status === 'pending').length;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar active={tab} onSelect={setTab} pendingCount={pendingCount} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={PAGE_TITLES[tab]}
          sessionActive={Boolean(session?.isActive)}
          agentStatus={agentState.status}
          dark={dark}
          onToggleTheme={toggleTheme}
          onOpenAgentWizard={() => setWizardOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-6">
          {tab === 'dashboard' && (
            <DashboardPage
              session={session}
              qrDataUrl={qrDataUrl}
              sessionLoading={sessionLoading}
              jobs={jobs}
              printers={printers}
              agentStatus={agentState.status}
              agent={agentState.agent}
              browserOs={agentState.browserOs}
              onToggleSession={handleToggleSession}
              onRegenerateSession={handleRegenerateSession}
              onApprove={(j) => void handleApprove(j)}
              onReject={(j) => void api.rejectJob(j.id)}
              onPreview={setPreviewJob}
              onConfigure={setConfigJob}
              onOpenAgentWizard={() => setWizardOpen(true)}
              onNavigateQueue={() => setTab('queue')}
            />
          )}

          {tab === 'queue' && (
            <PrintQueuePage
              jobs={jobs}
              onApprove={(j) => void handleApprove(j)}
              onReject={(j) => void api.rejectJob(j.id)}
              onPause={(j) => void api.pauseJob(j.id)}
              onCancel={(j) => void api.cancelJob(j.id)}
              onReprint={(j) => void api.reprintJob(j.id)}
              onDelete={(j) => void api.deleteJob(j.id)}
              onPreview={setPreviewJob}
              onConfigure={setConfigJob}
            />
          )}

          {tab === 'printers' && (
            <PrintersPage
              printers={printers}
              agentConnected={agentState.status === 'connected'}
              onRefresh={() => {
                void api.refreshPrinters();
                showToast('Refreshing printers from local agent...');
              }}
              onSetDefault={async (name) => {
                const res = await api.setDefaultPrinter(name);
                setPrinters(res.printers);
                showToast(`Default printer set to ${name}`);
              }}
              onOpenAgentWizard={() => setWizardOpen(true)}
            />
          )}

          {tab === 'history' && (
            <HistoryPage
              jobs={jobs}
              onReprint={(j) => void api.reprintJob(j.id)}
              onClearHistory={async () => {
                const res = await api.clearHistory();
                showToast(`Cleared ${res.deleted} history record(s)`);
              }}
            />
          )}

          {tab === 'settings' && (
            <SettingsPage
              settings={appSettings}
              printers={printers}
              onSave={async (patch) => {
                const res = await api.updateSettings(patch);
                setAppSettings(res.settings);
                showToast('Settings saved');
              }}
            />
          )}
        </main>
      </div>

      <FilePreviewModal job={previewJob} onClose={() => setPreviewJob(null)} />
      <PrintSettingsModal
        job={configJob}
        printers={printers}
        onClose={() => setConfigJob(null)}
        onSave={handleSaveJobSettings}
      />
      <AgentWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        browserOs={agentState.browserOs}
        status={agentState.status}
        agent={agentState.agent}
        checking={agentState.checking}
        onProbe={() => void agentState.probe()}
        onReconnect={() => void agentState.reconnectLocal()}
        onDisconnect={() => void agentState.disconnectLocal()}
      />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-2.5 text-xs font-medium text-white shadow-lg ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-indigo-600'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};

export default App;
