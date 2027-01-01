import assert from 'node:assert/strict';
import test from 'node:test';
import { detectOperatingSystem } from '../osDetect';
import { buildCupsLpArgs } from '../platform/cups';

test('detectOperatingSystem returns valid platform metadata', () => {
  const info = detectOperatingSystem();
  assert.ok(['windows', 'macos', 'linux', 'unknown'].includes(info.platform));
  assert.ok(info.arch.length > 0);
  assert.ok(info.recommendedInstaller.filename.length > 0);
});

test('buildCupsLpArgs generates expected CUPS flags', () => {
  const args = buildCupsLpArgs('/tmp/doc.pdf', {
    printerName: 'HP_LaserJet',
    paperSize: 'A4',
    orientation: 'landscape',
    duplex: 'duplex_long',
    colorMode: 'grayscale',
    quality: 'high',
    dpi: 300,
    pageRange: '1-3',
    copies: 2,
    pagesPerSheet: 2,
    collate: true,
    scaling: 'fit',
    margins: 'normal',
    isPhotoMode: false,
    borderless: false,
    photoFit: 'fit',
    rotation: 0,
  });

  assert.ok(args.includes('-d'));
  assert.ok(args.includes('HP_LaserJet'));
  assert.ok(args.includes('landscape'));
  assert.ok(args.includes('sides=two-sided-long-edge'));
  assert.ok(args.includes('ColorModel=Gray'));
  assert.ok(args.includes('page-ranges=1-3'));
  assert.ok(args.includes('number-up=2'));
  assert.ok(args.includes('fit-to-page'));
  assert.equal(args[args.length - 1], '/tmp/doc.pdf');
});
