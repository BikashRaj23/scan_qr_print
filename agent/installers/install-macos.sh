#!/usr/bin/env bash
set -euo pipefail

# Smart QR Local Printing Agent - macOS Setup Script (User-Approved)
SERVER_URL="${1:-http://localhost:4000}"
AUTH_SECRET="${2:-change-this-to-a-strong-random-32-char-secret}"
AGENT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Installing Smart QR Local Printing Agent for macOS..."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 18+ is required. Install via Homebrew (brew install node) or nodejs.org."
  exit 1
fi

if ! command -v lpstat >/dev/null 2>&1; then
  echo "Warning: CUPS utilities (lpstat) not found. Printing requires macOS CUPS."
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

PLIST_PATH="$HOME/Library/LaunchAgents/com.smartqrprint.agent.plist"
cat > "$PLIST_PATH" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.smartqrprint.agent</string>
  <key>ProgramArguments</key>
  <array>
    <string>$(command -v node)</string>
    <string>$AGENT_DIR/dist/index.js</string>
  </array>
  <key>WorkingDirectory</key><string>$AGENT_DIR</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
</dict>
</plist>
EOF

echo "LaunchAgent written to $PLIST_PATH"
echo "Load with: launchctl load $PLIST_PATH"
echo "Uninstall with: launchctl unload $PLIST_PATH && rm $PLIST_PATH"
