import os from 'os';
import { CupsPrintAdapter } from './cups';
import { PlatformPrintAdapter } from './types';
import { WindowsPrintAdapter } from './windows';

export function createPlatformPrintAdapter(): PlatformPrintAdapter {
  const platform = os.platform();
  if (platform === 'win32') {
    return new WindowsPrintAdapter();
  }
  return new CupsPrintAdapter();
}
