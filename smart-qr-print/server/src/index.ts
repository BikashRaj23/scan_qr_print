import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { getDb } from './db';
import { initSocket } from './socket';
import { startCleanupScheduler } from './cleanup';

import sessionsRouter from './routes/sessions';
import uploadsRouter from './routes/uploads';
import jobsRouter from './routes/jobs';
import printersRouter from './routes/printers';
import agentRouter from './routes/agent';
import settingsRouter from './routes/settings';

const app = express();
const server = http.createServer(app);

// Initialize SQLite database & Socket.IO
getDb();
initSocket(server);
startCleanupScheduler();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, config.nodeEnv === 'development');
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(
  rateLimit({
    windowMs: config.rateLimitWindowMs,
    max: config.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'smart-qr-print-server', timestamp: new Date().toISOString() });
});

app.use('/api/sessions', sessionsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/printers', printersRouter);
app.use('/api/agent', agentRouter);
app.use('/api/settings', settingsRouter);

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[server error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

server.listen(config.port, config.host, () => {
  console.log(`Smart QR Print Server listening on http://${config.host}:${config.port}`);
  console.log(`Public upload base URL: ${config.publicBaseUrl}`);
});
