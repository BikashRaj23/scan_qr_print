import os from 'os';

export interface OsDetails {
  platform: 'windows' | 'macos' | 'linux' | 'unknown';
  version: string;
  arch: string;
  hostname: string;
  recommendedInstaller: {
    format: string;
    filename: string;
    instructions: string;
  };
}

export function detectOperatingSystem(): OsDetails {
  const rawPlatform = os.platform();
  const version = os.release();
  const arch = os.arch();
  const hostname = os.hostname();

  if (rawPlatform === 'win32') {
    return {
      platform: 'windows',
      version,
      arch,
      hostname,
      recommendedInstaller: {
        format: 'EXE / MSI',
        filename: `smart-qr-print-agent-win-${arch}.msi`,
        instructions: 'Run the installer or execute agent/installers/install-windows.ps1 after reviewing permissions.',
      },
    };
  }

  if (rawPlatform === 'darwin') {
    return {
      platform: 'macos',
      version,
      arch,
      hostname,
      recommendedInstaller: {
        format: 'DMG / PKG',
        filename: `smart-qr-print-agent-macos-${arch}.pkg`,
        instructions: 'Install the PKG or run agent/installers/install-macos.sh to configure a local LaunchAgent.',
      },
    };
  }

  if (rawPlatform === 'linux') {
    return {
      platform: 'linux',
      version,
      arch,
      hostname,
      recommendedInstaller: {
        format: 'DEB / RPM / AppImage',
        filename: `smart-qr-print-agent-linux-${arch}.deb`,
        instructions: 'Ensure CUPS is installed (cups-client), then install the package or run agent/installers/install-linux.sh.',
      },
    };
  }

  return {
    platform: 'unknown',
    version,
    arch,
    hostname,
    recommendedInstaller: {
      format: 'Node.js Source',
      filename: 'smart-qr-print-agent-source.tar.gz',
      instructions: 'This OS is not directly packaged; run the agent manually from source with Node.js 18+.',
    },
  };
}
