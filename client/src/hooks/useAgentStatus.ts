import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { AgentInfo } from '../types';

export interface BrowserOsInfo {
  platform: 'windows' | 'macos' | 'linux' | 'unknown';
  label: string;
  arch: string;
  installerFormat: string;
  installerFilename: string;
  commandHint: string;
}

export function detectBrowserOs(): BrowserOsInfo {
  const ua = navigator.userAgent.toLowerCase();
  const isArm = ua.includes('arm64') || ua.includes('aarch64');
  const arch = isArm ? 'arm64' : 'x64';

  if (ua.includes('win')) {
    return {
      platform: 'windows',
      label: 'Windows',
      arch,
      installerFormat: 'EXE / MSI',
      installerFilename: `smart-qr-print-agent-win-${arch}.msi`,
      commandHint: 'powershell -ExecutionPolicy Bypass -File agent\\installers\\install-windows.ps1',
    };
  }
  if (ua.includes('mac')) {
    return {
      platform: 'macos',
      label: 'macOS',
      arch,
      installerFormat: 'DMG / PKG',
      installerFilename: `smart-qr-print-agent-macos-${arch}.pkg`,
      commandHint: 'bash agent/installers/install-macos.sh',
    };
  }
  if (ua.includes('linux')) {
    return {
      platform: 'linux',
      label: 'Linux',
      arch,
      installerFormat: 'DEB / RPM / AppImage',
      installerFilename: `smart-qr-print-agent-linux-${arch}.deb`,
      commandHint: 'bash agent/installers/install-linux.sh',
    };
  }
  return {
    platform: 'unknown',
    label: 'Unknown OS',
    arch,
    installerFormat: 'Node.js Source',
    installerFilename: 'smart-qr-print-agent-source.tar.gz',
    commandHint: 'npm run start:agent',
  };
}

export type LocalAgentState = 'connected' | 'disconnected' | 'not_installed';

export function useAgentStatus() {
  const [browserOs] = useState<BrowserOsInfo>(() => detectBrowserOs());
  const [backendConnected, setBackendConnected] = useState(false);
  const [localReachable, setLocalReachable] = useState(false);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [checking, setChecking] = useState(false);

  const probe = useCallback(async () => {
    setChecking(true);
    try {
      const serverRes = await api.getAgentStatus().catch(() => ({ connected: false, agent: null }));
      setBackendConnected(serverRes.connected);
      setAgent(serverRes.agent);

      // Probe localhost agent strictly bound to 127.0.0.1:4050
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1800);
      try {
        const localRes = await fetch('http://127.0.0.1:4050/status', { signal: controller.signal });
        setLocalReachable(localRes.ok);
      } catch {
        setLocalReachable(false);
      } finally {
        clearTimeout(timeout);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void probe();
    const timer = setInterval(() => void probe(), 15_000);
    return () => clearInterval(timer);
  }, [probe]);

  const reconnectLocal = useCallback(async () => {
    try {
      await fetch('http://127.0.0.1:4050/reconnect', { method: 'POST' });
    } catch {
      await api.sendAgentControl('restart').catch(() => undefined);
    }
    await probe();
  }, [probe]);

  const disconnectLocal = useCallback(async () => {
    try {
      await fetch('http://127.0.0.1:4050/disconnect', { method: 'POST' });
    } catch {
      // ignore if unreachable
    }
    await probe();
  }, [probe]);

  let status: LocalAgentState = 'not_installed';
  if (backendConnected) status = 'connected';
  else if (localReachable) status = 'disconnected';

  return {
    browserOs,
    status,
    agent,
    localReachable,
    backendConnected,
    checking,
    probe,
    reconnectLocal,
    disconnectLocal,
  };
}
