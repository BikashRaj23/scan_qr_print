import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.rtf',
  '.odt',
  '.ods',
  '.odp',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.tiff',
  '.tif',
  '.bmp',
  '.gif',
]);

export const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.tiff',
  '.tif',
  '.bmp',
  '.gif',
]);

export const ALLOWED_MIME_PREFIXES = [
  'image/',
  'application/pdf',
  'text/plain',
  'text/rtf',
  'application/rtf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.oasis.opendocument',
];

/**
 * Generates a cryptographically secure, URL-safe token.
 */
export function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * Sanitizes original filename for display and prevents path traversal.
 */
export function sanitizeFilename(name: string): string {
  const base = path.basename(name || 'document');
  return base.replace(/[^\w.\- ()\[\]]+/g, '_').slice(0, 180) || 'document';
}

/**
 * Ensures resolved file path remains strictly inside baseDir.
 */
export function safeResolvePath(baseDir: string, filename: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, path.basename(filename));
  if (!resolvedTarget.startsWith(resolvedBase + path.sep) && resolvedTarget !== resolvedBase) {
    throw new Error('Invalid file path');
  }
  return resolvedTarget;
}

/**
 * Verifies file header magic bytes match expected document or image signatures.
 * Returns { valid, detectedType } so spoofed executables renamed to .pdf/.jpg are rejected.
 */
export function validateFileMagicBytes(filePath: string, extension: string): { valid: boolean; reason?: string } {
  const ext = extension.toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, reason: `Unsupported file extension: ${ext}` };
  }

  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead === 0) {
      return { valid: false, reason: 'Uploaded file is empty' };
    }

    const head = buf.subarray(0, bytesRead);

    // Reject Windows PE / ELF / Mach-O executables immediately
    if (head.length >= 2 && head[0] === 0x4d && head[1] === 0x5a) {
      return { valid: false, reason: 'Executable files are not allowed' };
    }
    if (head.length >= 4 && head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46) {
      return { valid: false, reason: 'Executable files are not allowed' };
    }

    // PDF: %PDF-
    if (ext === '.pdf') {
      return head.subarray(0, 5).toString('ascii') === '%PDF-'
        ? { valid: true }
        : { valid: false, reason: 'File content does not match PDF signature' };
    }

    // JPEG: FF D8 FF
    if (ext === '.jpg' || ext === '.jpeg') {
      return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
        ? { valid: true }
        : { valid: false, reason: 'File content does not match JPEG signature' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (ext === '.png') {
      const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      return head.length >= 8 && head.subarray(0, 8).equals(sig)
        ? { valid: true }
        : { valid: false, reason: 'File content does not match PNG signature' };
    }

    // WEBP: RIFF....WEBP
    if (ext === '.webp') {
      return head.length >= 12 &&
        head.subarray(0, 4).toString('ascii') === 'RIFF' &&
        head.subarray(8, 12).toString('ascii') === 'WEBP'
        ? { valid: true }
        : { valid: false, reason: 'File content does not match WEBP signature' };
    }

    // TIFF: II*\0 or MM\0*
    if (ext === '.tiff' || ext === '.tif') {
      const isLE = head.length >= 4 && head[0] === 0x49 && head[1] === 0x49 && head[2] === 0x2a && head[3] === 0x00;
      const isBE = head.length >= 4 && head[0] === 0x4d && head[1] === 0x4d && head[2] === 0x00 && head[3] === 0x2a;
      return isLE || isBE
        ? { valid: true }
        : { valid: false, reason: 'File content does not match TIFF signature' };
    }

    // GIF: GIF87a / GIF89a
    if (ext === '.gif') {
      const ascii = head.subarray(0, 6).toString('ascii');
      return ascii === 'GIF87a' || ascii === 'GIF89a'
        ? { valid: true }
        : { valid: false, reason: 'File content does not match GIF signature' };
    }

    // BMP: BM
    if (ext === '.bmp') {
      return head.length >= 2 && head[0] === 0x42 && head[1] === 0x4d
        ? { valid: true }
        : { valid: false, reason: 'File content does not match BMP signature' };
    }

    // OOXML / ODF (ZIP-based): PK\x03\x04
    if (['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp'].includes(ext)) {
      return head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && (head[2] === 0x03 || head[2] === 0x05)
        ? { valid: true }
        : { valid: false, reason: 'File content does not match Office document signature' };
    }

    // Legacy MS Office (OLE2 CFBF): D0 CF 11 E0 A1 B1 1A E1
    if (['.doc', '.xls', '.ppt'].includes(ext)) {
      const sig = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
      return head.length >= 8 && head.subarray(0, 8).equals(sig)
        ? { valid: true }
        : { valid: false, reason: 'File content does not match legacy Office signature' };
    }

    // RTF: {\rtf
    if (ext === '.rtf') {
      return head.subarray(0, 5).toString('ascii') === '{\\rtf'
        ? { valid: true }
        : { valid: false, reason: 'File content does not match RTF signature' };
    }

    // Plain text: disallow null bytes in header
    if (ext === '.txt') {
      return !head.includes(0x00)
        ? { valid: true }
        : { valid: false, reason: 'Binary content is not allowed in .txt files' };
    }

    return { valid: true };
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

export function isAllowedMimeType(mimeType: string): boolean {
  if (!mimeType) return false;
  return ALLOWED_MIME_PREFIXES.some((prefix) => mimeType.toLowerCase().startsWith(prefix));
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
