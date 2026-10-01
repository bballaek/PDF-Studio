import { PDFDocument, rgb, degrees } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { WatermarkSettings, FontItem } from './types';
import { getFontArrayBuffer } from './font-manager';
import { hexToRgb } from './pdf-processor';

export interface ApplyWatermarkOptions {
  pdfBytes: ArrayBuffer;
  watermark: WatermarkSettings;
  fontsMap: Map<string, FontItem>;
}

export function parsePageScope(scope: string, customPages: string, totalPages: number): Set<number> {
  const result = new Set<number>();

  if (scope === 'all') {
    for (let i = 1; i <= totalPages; i++) result.add(i);
    return result;
  }

  if (scope === 'even') {
    for (let i = 1; i <= totalPages; i++) {
      if (i % 2 === 0) result.add(i);
    }
    return result;
  }

  if (scope === 'odd') {
    for (let i = 1; i <= totalPages; i++) {
      if (i % 2 !== 0) result.add(i);
    }
    return result;
  }

  // Custom pages e.g. "1-5, 8, 10-12"
  if (customPages) {
    const parts = customPages.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [start, end] = trimmed.split('-').map(Number);
        if (!isNaN(start) && !isNaN(end)) {
          for (let i = Math.max(1, start); i <= Math.min(totalPages, end); i++) {
            result.add(i);
          }
        }
      } else {
        const num = Number(trimmed);
        if (!isNaN(num) && num >= 1 && num <= totalPages) {
          result.add(num);
        }
      }
    }
  }

  return result;
}

export async function applyWatermarkToPdf({
  pdfBytes,
  watermark,
  fontsMap,
}: ApplyWatermarkOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
  doc.registerFontkit(fontkit);

  // Load font
  const targetFont = fontsMap.get(watermark.fontId) || fontsMap.get('sarabun');
  let embeddedFont;
  if (targetFont) {
    try {
      const fontBuffer = await getFontArrayBuffer(targetFont);
      embeddedFont = await doc.embedFont(fontBuffer, { subset: false });
    } catch (e) {
      console.warn('Failed to embed custom font for watermark, fallback to StandardFont:', e);
    }
  }

  if (!embeddedFont) {
    embeddedFont = await doc.embedFont('Helvetica-Bold' as any);
  }

  const totalPages = doc.getPageCount();
  const pagesToWatermark = parsePageScope(watermark.scope, watermark.customPages, totalPages);
  const color = hexToRgb(watermark.color || '#94a3b8');
  const opacity = Math.max(0.02, Math.min(1, watermark.opacity || 0.18));
  const fontSize = watermark.fontSize || 48;
  const text = watermark.text || 'DRAFT';

  const textWidth = embeddedFont.widthOfTextAtSize(text, fontSize);
  const textHeight = embeddedFont.heightAtSize(fontSize);

  for (let i = 0; i < totalPages; i++) {
    const pageNumber = i + 1;
    if (!pagesToWatermark.has(pageNumber)) continue;

    const page = doc.getPage(i);
    const { width, height } = page.getSize();

    if (watermark.pattern === 'horizontal') {
      // Centered horizontal
      const x = (width - textWidth) / 2;
      const y = (height - textHeight) / 2;
      page.drawText(text, {
        x,
        y,
        size: fontSize,
        font: embeddedFont,
        color,
        opacity,
      });
    } else if (watermark.pattern === 'grid') {
      // Repeated grid / tiled matrix
      const angle = watermark.angle ?? -30;
      const rad = (angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const stepX = Math.max(160, textWidth * 1.4);
      const stepY = Math.max(120, fontSize * 3.5);

      for (let y = -height * 0.2; y < height * 1.3; y += stepY) {
        const offsetRow = ((Math.floor(y / stepY) % 2) * stepX) / 2;
        for (let x = -width * 0.2; x < width * 1.3; x += stepX) {
          page.drawText(text, {
            x: x + offsetRow,
            y,
            size: fontSize * 0.65,
            font: embeddedFont,
            color,
            opacity: opacity * 0.85,
            rotate: degrees(angle),
          });
        }
      }
    } else {
      // Default: diagonal centered
      const angle = watermark.angle ?? -45;
      const rad = (angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      // Rotate around the center of the text
      const cx = width / 2;
      const cy = height / 2;

      const halfW = textWidth / 2;
      const halfH = textHeight / 2;

      // Calculate position so center of text is at (cx, cy)
      const x = cx - (halfW * cos - halfH * sin);
      const y = cy - (halfW * sin + halfH * cos);

      page.drawText(text, {
        x,
        y,
        size: fontSize,
        font: embeddedFont,
        color,
        opacity,
        rotate: degrees(angle),
      });
    }
  }

  return await doc.save();
}
