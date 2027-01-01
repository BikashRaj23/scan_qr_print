import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { IMAGE_EXTENSIONS } from './security';

export interface ProcessedFileMeta {
  pageCount: number;
  isImage: boolean;
  thumbnailName: string | null;
}

/**
 * Extracts page count (for PDFs) and generates a lightweight thumbnail (for images)
 * when sharp is available in the runtime environment.
 */
export async function processUploadedFile(
  filePath: string,
  storedName: string,
  extension: string,
  uploadDir: string
): Promise<ProcessedFileMeta> {
  const ext = extension.toLowerCase();
  const isImage = IMAGE_EXTENSIONS.has(ext);
  let pageCount = 1;
  let thumbnailName: string | null = null;

  if (ext === '.pdf') {
    try {
      const pdfBytes = fs.readFileSync(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      pageCount = Math.max(1, pdfDoc.getPageCount());
    } catch {
      pageCount = 1;
    }
  }

  if (isImage) {
    try {
      const sharp = (await import('sharp')).default;
      const thumbFile = `thumb_${path.parse(storedName).name}.webp`;
      const thumbPath = path.join(uploadDir, thumbFile);
      await sharp(filePath)
        .rotate()
        .resize({ width: 420, height: 420, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 })
        .toFile(thumbPath);
      thumbnailName = thumbFile;
    } catch {
      thumbnailName = null;
    }
  }

  return { pageCount, isImage, thumbnailName };
}
