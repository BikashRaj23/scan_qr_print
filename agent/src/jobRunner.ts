import fs from 'fs';
import path from 'path';
import { agentConfig } from './config';
import { PlatformPrintAdapter, PrintSettings } from './platform/types';

export interface DispatchedJobPayload {
  job: {
    id: string;
    originalName: string;
    extension: string;
    settings: PrintSettings;
  };
  downloadUrl: string;
}

const activeSpoolJobs = new Map<string, string>();

async function reportJobStatus(
  jobId: string,
  status: 'printing' | 'completed' | 'failed' | 'cancelled',
  progress: number,
  errorMessage?: string
) {
  try {
    await fetch(`${agentConfig.serverUrl}/api/agent/jobs/${jobId}/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${agentConfig.authSecret}`,
      },
      body: JSON.stringify({ status, progress, errorMessage }),
    });
  } catch (err) {
    console.error(`[agent] Failed to report status for job ${jobId}:`, err);
  }
}

export async function processDispatchedJob(
  adapter: PlatformPrintAdapter,
  payload: DispatchedJobPayload
): Promise<void> {
  const { job, downloadUrl } = payload;
  const tempPath = path.join(agentConfig.tempDir, `smartqr_${job.id}${job.extension || '.bin'}`);

  await reportJobStatus(job.id, 'printing', 20);

  try {
    const res = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${agentConfig.authSecret}` },
    });
    if (!res.ok) {
      throw new Error(`Failed to download job file (HTTP ${res.status})`);
    }
    const arrayBuffer = await res.arrayBuffer();
    fs.writeFileSync(tempPath, Buffer.from(arrayBuffer));

    await reportJobStatus(job.id, 'printing', 55);

    const result = await adapter.printFile(tempPath, job.settings);
    if (!result.success) {
      await reportJobStatus(job.id, 'failed', 0, result.errorMessage || 'Printer driver error');
      return;
    }

    if (result.spoolJobId) {
      activeSpoolJobs.set(job.id, result.spoolJobId);
    }

    await reportJobStatus(job.id, 'completed', 100);
  } catch (err: any) {
    await reportJobStatus(job.id, 'failed', 0, err?.message || 'Unexpected agent error');
  } finally {
    // Allow OS spooler brief time to ingest file before cleaning temp copy
    setTimeout(() => {
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // ignore
      }
      activeSpoolJobs.delete(job.id);
    }, 30_000);
  }
}

export async function cancelActiveJob(adapter: PlatformPrintAdapter, jobId: string): Promise<boolean> {
  const spoolId = activeSpoolJobs.get(jobId);
  if (!spoolId) return false;
  return adapter.cancelJob(spoolId);
}
