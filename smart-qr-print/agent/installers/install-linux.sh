#!/usr/bin/env bash
set -euo pipefail

# Smart QR Local Printing Agent - Linux Setup Script (User-Approved)
SERVER_URL="${1:-http://localhost:4000}"
AUTH_SECRET="${2:-change-this-to-a-strong-random-32-char-secret}"
AGENT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Installing Smart QR Local Printing Agent for Linux..."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 18+ is required."
  exit 1
fi

if ! command -v lpstat >/dev/null 2>&1; then
  echo "Warning: CUPS client (lpstat/lp) not detected. Install with: sudo apt install cups cups-client"
fi

cd "$AGENT_DIR"

if [ ! -f ".env" ]; then
  cat > .env <<EOF
AGENT_HOST=127.0.0.1
AGENT_PORT=4050
AGENT_SERVER_URL=$SERVER_URL
AGENT_AUTH_SECRET=$AUTH_SECRET
PRINTER_POLL_INTERVAL_MS=15000
HEARTBEAT_INTERVAL_MS=15000
EOF
  echo "Created $AGENT_DIR/.env"
fi

npm install
npm run build

SERVICE_DIR="$HOME/.config/systemd/user"
mkdir -p "$SERVICE_DIR"
cat > "$SERVICE_DIR/smart-qr-print-agent.service" <<EOF
[Unit]
Description=Smart QR Wireless Printing Local Agent
After=network.target

[Service]
WorkingDirectory=$AGENT_DIR
ExecStart=$(command -v node) $AGENT_DIR/dist/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
EOF

echo "User systemd service created at $SERVICE_DIR/smart-qr-print-agent.service"
echo "Enable and start with:"
echo "  systemctl --user daemon-reload && systemctl --user enable --now smart-qr-print-agent"
