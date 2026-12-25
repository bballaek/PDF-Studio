import { PDFDocument } from 'pdf-lib';
import { getPdfJs } from './pdfjs-worker';
import { CompressionLevel } from './types';

export interface CompressOptions {
  pdfBytes: ArrayBuffer;
  level: CompressionLevel;
  onProgress?: (percent: number) => void;
}

export interface CompressResult {
  compressedBytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
}

export async function compressPdfDocument({
  pdfBytes,
  level,
  onProgress,
}: CompressOptions): Promise<CompressResult> {
  const originalSize = pdfBytes.byteLength;

  // Compression parameters based on level
  let scale = 1.2;
  let quality = 0.65;

  if (level === 'basic') {
    // พื้นฐาน: คุณภาพสูง ขนาดลดลงเล็กน้อย
    scale = 1.6;
    quality = 0.82;
  } else if (level === 'medium') {
    // ปานกลาง (แนะนำ): คุณภาพดี ขนาดลดลงกำลังดี
    scale = 1.15;
    quality = 0.62;
  } else if (level === 'small') {
    // เล็ก: ขนาดเล็กที่สุด เหมาะสำหรับส่งต่อหรือแนบไฟล์
    scale = 0.85;
    quality = 0.42;
  }

  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) });
  const srcDoc = await loadingTask.promise;
  const totalPages = srcDoc.numPages;

  const newDoc = await PDFDocument.create();

  for (let i = 1; i <= totalPages; i++) {
    const page = await srcDoc.getPage(i);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = renderViewport.width;
    canvas.height = renderViewport.height;
    const context = canvas.getContext('2d');

    if (!context) {
      throw new Error('Couldn’t create a canvas for compression');
    }

    await page.render({
      canvas,
      canvasContext: context,
      viewport: renderViewport,
    }).promise;

    const jpegBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    });

    if (!jpegBlob) {
      throw new Error(`Couldn’t compress page ${i}`);
    }

    const jpegBuffer = await jpegBlob.arrayBuffer();
    const embeddedImage = await newDoc.embedJpg(jpegBuffer);

    // Create page with original dimensions
    const newPage = newDoc.addPage([unscaledViewport.width, unscaledViewport.height]);
    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: unscaledViewport.width,
      height: unscaledViewport.height,
    });

    if (onProgress) {
      onProgress(Math.round((i / totalPages) * 100));
    }
  }

  await loadingTask.destroy();

  const compressedBytes = await newDoc.save({ useObjectStreams: true });
  const compressedSize = compressedBytes.byteLength;
  const savedPercent = Math.max(
    0,
    Math.round(((originalSize - compressedSize) / originalSize) * 100)
  );

  return {
    compressedBytes,
    originalSize,
    compressedSize,
    savedPercent,
  };
}
