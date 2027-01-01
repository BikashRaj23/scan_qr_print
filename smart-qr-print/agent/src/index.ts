import express from 'express';
import cors from 'cors';
import { io, Socket } from 'socket.io-client';
import { agentConfig } from './config';
import { detectOperatingSystem } from './osDetect';
import { createPlatformPrintAdapter } from './platform';
import { cancelActiveJob, DispatchedJobPayload, processDispatchedJob } from './jobRunner';

const osInfo = detectOperatingSystem();
const adapter = createPlatformPrintAdapter();

let socket: Socket | null = null;
let serverConnected = false;
let lastPrinterCount = 0;

async function sendHeartbeat() {
  try {
    const res = await fetch(`${agentConfig.serverUrl}/api/agent/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${agentConfig.authSecret}`,
      },
      body: JSON.stringify({
        id: agentConfig.agentId,
        hostname: osInfo.hostname,
        osPlatform: osInfo.platform,
        osVersion: osInfo.version,
        osArch: osInfo.arch,
        agentVersion: agentConfig.agentVersion,
      }),
    });
    serverConnected = res.ok;
  } catch {
    serverConnected = false;
  }
}

async function syncPrinters() {
  const printers = await adapter.listPrinters();
  lastPrinterCount = printers.length;
  try {
    await fetch(`${agentConfig.serverUrl}/api/agent/printers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${agentConfig.authSecret}`,
      },
      body: JSON.stringify({ printers }),
    });
  } catch {
    // backend may be temporarily offline; retried on next interval
  }
  return printers;
}

async function checkPendingJobs() {
  try {
    const res = await fetch(`${agentConfig.serverUrl}/api/agent/pending-jobs`, {
      headers: { Authorization: `Bearer ${agentConfig.authSecret}` },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { jobs?: DispatchedJobPayload[] };
    for (const payload of data.jobs || []) {
      await processDispatchedJob(adapter, payload);
    }
  } catch {
    // ignore
  }
}

function connectSocket() {
  if (socket) socket.disconnect();
  socket = io(agentConfig.serverUrl, {
    reconnection: true,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 15000,
  });

  socket.on('connect', () => {
    socket?.emit('join:agent', { secret: agentConfig.authSecret, agentId: agentConfig.agentId });
  });

  socket.on('agent:authenticated', async () => {
    serverConnected = true;
    await sendHeartbeat();
    await syncPrinters();
    await checkPendingJobs();
  });

  socket.on('disconnect', () => {
    serverConnected = false;
  });

  socket.on('printers:refresh', () => {
    void syncPrinters();
  });

  socket.on('job:dispatch', (payload: DispatchedJobPayload) => {
    void processDispatchedJob(adapter, payload);
  });

  socket.on('job:control', (payload: { jobId: string; action: string }) => {
    if (payload.action === 'cancel') {
      void cancelActiveJob(adapter, payload.jobId);
    }
  });

  socket.on('agent:control', (payload: { action: string }) => {
    if (payload.action === 'refresh_printers') void syncPrinters();
    if (payload.action === 'ping') void sendHeartbeat();
    if (payload.action === 'restart') {
      connectSocket();
      void syncPrinters();
    }
  });
}

// Localhost-only HTTP interface so the web dashboard can detect if the agent is installed & running
const localApp = express();
localApp.use(cors());
localApp.use(express.json());

localApp.get('/status', (_req, res) => {
  res.json({
    installed: true,
    running: true,
    connectedToServer: serverConnected,
    agentId: agentConfig.agentId,
    agentVersion: agentConfig.agentVersion,
    serverUrl: agentConfig.serverUrl,
    os: osInfo,
    printerCount: lastPrinterCount,
  });
});

localApp.get('/printers', async (_req, res) => {
  const printers = await syncPrinters();
  res.json({ printers });
});

localApp.post('/reconnect', async (_req, res) => {
  connectSocket();
  await sendHeartbeat();
  await syncPrinters();
  res.json({ ok: true, connectedToServer: serverConnected });
});

localApp.post('/disconnect', (_req, res) => {
  socket?.disconnect();
  serverConnected = false;
  res.json({ ok: true, connectedToServer: false });
});

localApp.listen(agentConfig.port, agentConfig.host, () => {
  console.log(`Smart QR Local Printing Agent v${agentConfig.agentVersion}`);
  console.log(`  OS: ${osInfo.platform} ${osInfo.version} (${osInfo.arch})`);
  console.log(`  Local API: http://${agentConfig.host}:${agentConfig.port}`);
  console.log(`  Backend:   ${agentConfig.serverUrl}`);

  connectSocket();
  void sendHeartbeat();
  void syncPrinters();

  setInterval(() => void sendHeartbeat(), agentConfig.heartbeatIntervalMs);
  setInterval(() => void syncPrinters(), agentConfig.printerPollIntervalMs);
});
