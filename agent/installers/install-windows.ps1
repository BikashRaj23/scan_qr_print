# Smart QR Local Printing Agent - Windows Setup Script (User-Approved)
# Usage: Right-click -> Run with PowerShell (requires Node.js 18+)
param(
  [string]$ServerUrl = "http://localhost:4000",
  [string]$AuthSecret = "change-this-to-a-strong-random-32-char-secret"
)

$ErrorActionPreference = "Stop"
Write-Host "Installing Smart QR Local Printing Agent for Windows..." -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 18+ is required. Download it from https://nodejs.org/ and re-run this script."
}

$AgentDir = Split-Path -Parent $PSScriptRoot
Push-Location $AgentDir

if (-not (Test-Path ".env")) {
  @"
AGENT_HOST=127.0.0.1
AGENT_PORT=4050
AGENT_SERVER_URL=$ServerUrl
AGENT_AUTH_SECRET=$AuthSecret
PRINTER_POLL_INTERVAL_MS=15000
HEARTBEAT_INTERVAL_MS=15000
"@ | Out-File -Encoding UTF8 ".env"
  Write-Host "Created agent/.env" -ForegroundColor Green
}

npm install
npm run build

Write-Host "Build complete. Starting agent on http://127.0.0.1:4050..." -ForegroundColor Green
Write-Host "To run automatically at login, add a Scheduled Task pointing to: node '$AgentDir\dist\index.js'"
Pop-Location
