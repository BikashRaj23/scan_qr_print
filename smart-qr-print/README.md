# Smart QR Wireless Printing System

A production-ready, cross-platform QR Code-Based Wireless Printing Web Application designed like a modern public printing kiosk:

**Scan QR → Upload Files → Select Print Settings → PC Operator Approves → Automatic Printing**

## Architecture

1. **PC Operator Dashboard (`client/`)** — React 18, TypeScript, Tailwind CSS, Vite. Includes light/dark mode, prominent QR code display, real-time print queue, file preview modal, full print configuration modal, printer discovery, history, settings, and OS-aware local agent wizard.
2. **Mobile Upload Webpage (`client/src/pages/MobileUploadPage.tsx`)** — Accessed by scanning the QR code (`/upload/:token`). No app installation or registration required. Multi-file upload, upload progress bar, remove files before submit, basic print preferences.
3. **Backend Server (`server/`)** — Node.js, Express, Socket.IO, SQLite (`better-sqlite3`), Multer, `qrcode`, `pdf-lib`, `sharp`. Manages cryptographic QR sessions, magic-byte file validation, PDF page counting, thumbnails, queue state machine, and scheduled temporary file cleanup.
4. **Cross-Platform Local Printing Agent (`agent/`)** — Node.js daemon strictly bound to `127.0.0.1:4050`. Automatically detects Windows, macOS, or Linux, retrieves real OS printers and capabilities, and dispatches approved print jobs directly to the OS print system (Windows Print Spooler via PowerShell / macOS & Linux CUPS via `lpstat`/`lpoptions`/`lp`).

> **Why GitHub Pages alone is insufficient:** Browser JavaScript cannot directly access OS print spoolers, USB printers, or validate/store uploaded files securely. Deploy `client/` to any static host (or behind Nginx), run `server/` on a Node.js host (Railway, Render, VPS, or local kiosk PC), and run `agent/` locally on the PC connected to the printer.

## Quick Start (Local Development)

### Prerequisites
- Node.js 18+
- On Linux: `cups` and `cups-client` (`lpstat`, `lpoptions`, `lp`, `cancel`) for real printer discovery and printing.
- On macOS: Built-in CUPS utilities (`lpstat`, `lp`).
- On Windows: PowerShell (`Get-CimInstance Win32_Printer`, `Start-Process -Verb PrintTo`).

### 1. Configure Environment
```bash
cp server/.env.example server/.env
cp agent/.env.example agent/.env
```
Ensure `AGENT_AUTH_SECRET` matches in both `server/.env` and `agent/.env`. For smartphone scanning on the same LAN, set `PUBLIC_BASE_URL=http://<YOUR_PC_LAN_IP>:5173` and `SERVER_PUBLIC_URL=http://<YOUR_PC_LAN_IP>:4000`.

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Run in Development (3 terminals)
```bash
# Terminal 1: Backend server (http://localhost:4000)
npm run dev:server

# Terminal 2: Frontend dashboard & mobile upload page (http://localhost:5173)
npm run dev:client

# Terminal 3: Local printing agent (http://127.0.0.1:4050)
npm run dev:agent
```

### 4. Production Build & Tests
```bash
npm run build
npm test
```

## Local Agent Installation (User-Approved)
- **Windows:** `powershell -ExecutionPolicy Bypass -File agent\installers\install-windows.ps1`
- **macOS:** `bash agent/installers/install-macos.sh` (creates a LaunchAgent)
- **Linux:** `bash agent/installers/install-linux.sh` (creates a systemd-user service)

## Security Highlights
- Cryptographically random base64url QR session tokens with configurable expiry.
- Operator approval is required before any file is dispatched to a printer.
- Extension, MIME type, and file header **magic-byte validation** (blocks spoofed executables disguised as `.pdf`/`.jpg`).
- Safe path resolution prevents directory traversal.
- Local agent binds strictly to `127.0.0.1:4050` and authenticates to the backend via `AGENT_AUTH_SECRET` using timing-safe comparison.
- Automated retention cleanup deletes temporary uploaded files after the configured period.
- Helmet security headers, CORS restrictions, and rate limiting enabled.

## OS & Hardware Limitations
- **Office formats (`.doc/.docx/.xls/.xlsx/.ppt/.pptx`)**: Stored and validated on upload; inline preview works natively for PDFs and images. On CUPS/Windows, silent printing of Office files requires LibreOffice (`soffice --headless --convert-to pdf`) or an associated OS print handler.
- **Windows silent PDF printing**: Uses PowerShell `Start-Process -Verb PrintTo` which relies on the default PDF viewer registered on Windows. For advanced headless duplex/DPI/scaling control on Windows, operators should pair with SumatraPDF or a commercial CLI spooler.
- **Printer capabilities & error codes**: Advanced statuses (paper jam, low toner, tray selection, borderless) depend on the printer driver exposing PPD options (CUPS) or `Win32_Printer.DetectedErrorState` (Windows).
