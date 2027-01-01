# REST & WebSocket API Reference

## Base URL
`http://localhost:4000/api`

## Health
- `GET /health` — Server health check.

## Sessions & QR
- `GET /sessions/active` — Returns the active upload session (auto-creates if none exist) and `qrDataUrl`.
- `GET /sessions` — Lists the 20 most recent sessions.
- `GET /sessions/validate/:token` — Validates a QR token for mobile clients.
- `GET /sessions/:id/qr?format=svg|png` — Returns the QR code image.
- `POST /sessions/regenerate` — Deactivates old active sessions and creates a fresh QR token.
- `PATCH /sessions/:id/status` — Body: `{ isActive: boolean }`. Activates or pauses a session.

## Mobile Uploads
- `POST /uploads/:token` — `multipart/form-data` with `files[]` and optional JSON string `settings`. Validates extensions, MIME types, file size, and magic bytes.

## Print Queue & Jobs
- `GET /jobs?scope=queue|history|all&status=...` — Lists print jobs.
- `GET /jobs/:id` — Returns job metadata.
- `GET /jobs/:id/file` — Streams original file for preview/download.
- `GET /jobs/:id/thumbnail` — Streams WebP thumbnail (for images when `sharp` is available).
- `PATCH /jobs/:id/settings` — Updates job-specific print settings (validates page ranges).
- `POST /jobs/:id/approve` — Approves job and dispatches `job:dispatch` to the local agent.
- `POST /jobs/:id/reject` — Rejects a pending job.
- `POST /jobs/:id/pause` — Pauses a job.
- `POST /jobs/:id/cancel` — Cancels a job and notifies the agent.
- `POST /jobs/:id/reprint` — Re-queues a job if its file is still available on disk.
- `DELETE /jobs/:id` — Deletes a job record and its temporary files.

## Printers
- `GET /printers` — Returns printers discovered by the connected local agent.
- `POST /printers/refresh` — Emits `printers:refresh` to the local agent.
- `POST /printers/:name/default` — Sets default printer in SQLite settings.

## Local Printing Agent (`Bearer <AGENT_AUTH_SECRET>`)
- `GET /agent/status` — Public dashboard status endpoint (heartbeat freshness check).
- `POST /agent/control` — Emits `refresh_printers`, `restart`, or `ping`.
- `POST /agent/heartbeat` — Authenticated agent registration/heartbeat with OS details.
- `POST /agent/printers` — Authenticated sync of OS-detected printers and capabilities.
- `GET /agent/pending-jobs` — Authenticated pull of approved jobs waiting to print.
- `GET /agent/jobs/:id/file` — Authenticated file download for printing.
- `POST /agent/jobs/:id/status` — Authenticated status/progress update (`printing`, `completed`, `failed`, `cancelled`).

## Settings
- `GET /settings` — Fetches persistent upload limits, retention hours, and default print settings.
- `PATCH /settings` — Updates persistent settings.
- `DELETE /settings/history` — Clears completed, failed, cancelled, and rejected jobs.

## Socket.IO Events
- Rooms: `dashboard`, `session:<token>`, `agent`
- Server → Dashboard: `session:updated`, `job:created`, `job:updated`, `job:deleted`, `printers:updated`, `agent:updated`, `agent:disconnected`, `settings:updated`, `history:cleared`
- Server → Mobile Session: `session:status`, `upload:accepted`
- Server → Agent: `agent:authenticated`, `agent:auth_error`, `job:dispatch`, `job:control`, `printers:refresh`, `agent:control`
