import type JSZip from 'jszip';
import type { CompressionLevel } from '@/lib/types';

// A .docx is a zip. Most of its weight is usually the images in word/media, so
// we shrink those and re-zip. Text and formatting are left untouched, and each
// image keeps its name and format so the document's references stay valid.
const IMAGE_SETTINGS: Record<CompressionLevel, { maxSide: number; jpegQuality: number }> = {
  basic: { maxSide: 2400, jpegQuality: 0.85 },
  medium: { maxSide: 1600, jpegQuality: 0.75 },
  small: { maxSide: 1100, jpegQuality: 0.6 },
};

// Re-encoding drops EXIF data, so a JPEG that relies on it to appear upright
// has to be left alone.
function hasExifRotation(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset);
    const length = view.getUint16(offset + 2);
    if (marker === 0xffe1 && offset + 18 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966) {
      const tiff = offset + 10;
      const little = view.getUint16(tiff) === 0x4949;
      const directory = tiff + view.getUint32(tiff + 4, little);
      if (directory + 2 > view.byteLength) return false;
      const entries = view.getUint16(directory, little);
      for (let index = 0; index < entries; index++) {
        const entry = directory + 2 + index * 12;
        if (entry + 10 > view.byteLength) return false;
        if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little) > 1;
      }
      return false;
    }
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return false;
    offset += 2 + length;
  }
  return false;
}

async function shrinkImage(bytes: Uint8Array, type: 'image/jpeg' | 'image/png', level: CompressionLevel) {
  const { maxSide, jpegQuality } = IMAGE_SETTINGS[level];
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type }));
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    // PNG is lossless here, so re-encoding only helps when it also gets smaller in pixels.
    if (type === 'image/png' && scale === 1) return null;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, jpegQuality));
    if (!blob || blob.size >= bytes.byteLength) return null;
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
}

export async function compressDocx({
  docxBytes,
  level,
  onProgress,
}: {
  docxBytes: ArrayBuffer;
  level: CompressionLevel;
  onProgress?: (percent: number) => void;
}) {
  const { default: Zip } = await import('jszip');
  let zip: JSZip;
  try {
    zip = await Zip.loadAsync(docxBytes);
  } catch {
    throw new Error('Couldn’t open this file. It may be damaged or password-protected.');
  }
  if (!zip.file('word/document.xml')) {
    throw new Error('This isn’t a Word (.docx) document.');
  }

  const images = zip.file(/^word\/media\/.+\.(jpe?g|png)$/i);
  for (const [index, entry] of images.entries()) {
    const bytes = await entry.async('uint8array');
    const type = /\.png$/i.test(entry.name) ? 'image/png' : 'image/jpeg';
    if (!(type === 'image/jpeg' && hasExifRotation(bytes))) {
      try {
        const smaller = await shrinkImage(bytes, type, level);
        if (smaller) zip.file(entry.name, smaller);
      } catch (cause) {
        console.warn(`Kept the original image ${entry.name}:`, cause);
      }
    }
    onProgress?.(Math.round(((index + 1) / images.length) * 90));
  }

  const output = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  onProgress?.(100);
  return output;
}
