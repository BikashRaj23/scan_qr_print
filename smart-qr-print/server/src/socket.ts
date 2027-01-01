import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config';
import { timingSafeEqualStrings } from './security';

let ioInstance: SocketIOServer | null = null;

export function initSocket(server: HttpServer): SocketIOServer {
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, config.nodeEnv === 'development');
      },
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:dashboard', () => {
      socket.join('dashboard');
    });

    socket.on('join:session', (token: string) => {
      if (typeof token === 'string' && token.length >= 16) {
        socket.join(`session:${token}`);
      }
    });

    socket.on('join:agent', (payload: { secret?: string; agentId?: string }) => {
      const secret = payload?.secret || '';
      if (!timingSafeEqualStrings(secret, config.agentAuthSecret)) {
        socket.emit('agent:auth_error', { message: 'Invalid agent authentication secret' });
        return;
      }
      socket.join('agent');
      if (payload?.agentId) {
        socket.data.agentId = payload.agentId;
      }
      socket.emit('agent:authenticated', { ok: true });
    });

    socket.on('disconnect', () => {
      if (socket.data.agentId) {
        io.to('dashboard').emit('agent:disconnected', { agentId: socket.data.agentId });
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function emitDashboard(event: string, data: unknown): void {
  ioInstance?.to('dashboard').emit(event, data);
}

export function emitSession(token: string, event: string, data: unknown): void {
  ioInstance?.to(`session:${token}`).emit(event, data);
}

export function emitAgent(event: string, data: unknown): void {
  ioInstance?.to('agent').emit(event, data);
}
