import assert from 'node:assert/strict';
import test from 'node:test';
import { generateSecureToken, sanitizeFilename, isAllowedMimeType } from '../security';
import { canTransitionStatus, isValidPageRange } from '../printQueue';

test('generateSecureToken returns unique URL-safe tokens', () => {
  const a = generateSecureToken(24);
  const b = generateSecureToken(24);
  assert.notEqual(a, b);
  assert.ok(a.length >= 30);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
});

test('sanitizeFilename strips traversal and illegal chars', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFilename('invoice:2026*final.pdf'), 'invoice_2026_final.pdf');
});

test('isAllowedMimeType permits images and documents only', () => {
  assert.equal(isAllowedMimeType('application/pdf'), true);
  assert.equal(isAllowedMimeType('image/jpeg'), true);
  assert.equal(isAllowedMimeType('application/x-msdownload'), false);
});

test('canTransitionStatus enforces operator approval workflow', () => {
  assert.equal(canTransitionStatus('pending', 'approved'), true);
  assert.equal(canTransitionStatus('pending', 'completed'), false);
  assert.equal(canTransitionStatus('approved', 'printing'), true);
  assert.equal(canTransitionStatus('printing', 'completed'), true);
  assert.equal(canTransitionStatus('completed', 'approved'), true); // reprint
});

test('isValidPageRange checks document bounds', () => {
  assert.equal(isValidPageRange('all', 5), true);
  assert.equal(isValidPageRange('1-3,5', 5), true);
  assert.equal(isValidPageRange('1-6', 5), false);
  assert.equal(isValidPageRange('4-2', 5), false);
});
