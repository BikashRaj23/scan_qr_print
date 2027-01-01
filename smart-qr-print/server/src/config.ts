import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value: string | undefined): string[] => {
  if (!value) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return value.split(',').map((s) => s.trim()).filter(Boolean);
};

export const config = {
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  serverPublicUrl: (process.env.SERVER_PUBLIC_URL || 'http://localhost:4000').replace(/\/$/, ''),
  allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS),

  dbPath: path.resolve(process.env.DB_PATH || './data/smart-qr-print.sqlite'),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './data/uploads'),

  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB || 50),
  maxFilesPerUpload: Number(process.env.MAX_FILES_PER_UPLOAD || 10),
  fileRetentionHours: Number(process.env.FILE_RETENTION_HOURS || 24),
  cleanupIntervalMinutes: Number(process.env.CLEANUP_INTERVAL_MINUTES || 15),

  sessionTtlMinutes: Number(process.env.SESSION_TTL_MINUTES || 120),
  agentAuthSecret: process.env.AGENT_AUTH_SECRET || 'dev-local-agent-secret-change-in-production',
  operatorApiKey: process.env.OPERATOR_API_KEY || '',

  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
};
