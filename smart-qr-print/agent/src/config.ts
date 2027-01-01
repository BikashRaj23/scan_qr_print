import os from 'os';
import dotenv from 'dotenv';

dotenv.config();

export const agentConfig = {
  agentId: process.env.AGENT_ID || `agent-${os.hostname().toLowerCase().replace(/[^a-z0-9-]/g, '-')}`,
  agentVersion: '1.0.0',
  host: '127.0.0.1', // Strictly bound to localhost for security
  port: Number(process.env.AGENT_PORT || 4050),
  serverUrl: (process.env.AGENT_SERVER_URL || 'http://localhost:4000').replace(/\/$/, ''),
  authSecret: process.env.AGENT_AUTH_SECRET || 'dev-local-agent-secret-change-in-production',
  printerPollIntervalMs: Number(process.env.PRINTER_POLL_INTERVAL_MS || 15000),
  heartbeatIntervalMs: Number(process.env.HEARTBEAT_INTERVAL_MS || 15000),
  tempDir: os.tmpdir(),
};
