import { degrees } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { WatermarkSettings, FontItem } from './types';
import { getFontArrayBuffer } from './font-manager';
import { hexToRgb } from './pdf-processor';
import { loadEditablePdf } from './pdf-load';
import { visualPage } from './pdf-visual-page';
import { layoutWatermark, pagesInScope } from './watermark-layout';

export interface ApplyWatermarkOptions {
  pdfBytes: ArrayBuffer;
  watermark: WatermarkSettings;
  fontsMap: Map<string, FontItem>;
}

export async function applyWatermarkToPdf({
  pdfBytes,
  watermark,
  fontsMap,
}: ApplyWatermarkOptions): Promise<Uint8Array> {
  const doc = await loadEditablePdf(pdfBytes);
  doc.registerFontkit(fontkit);

  const targetFont = fontsMap.get(watermark.fontId);
  if (!targetFont) throw new Error(`Font with ID ${watermark.fontId} not found`);
  const embeddedFont = await doc.embedFont(await getFontArrayBuffer(targetFont), { subset: false });

  const totalPages = doc.getPageCount();
  const pagesToWatermark = pagesInScope(watermark, totalPages);
  const color = hexToRgb(watermark.color);
  const opacity = Math.max(0.02, Math.min(1, watermark.opacity || 0.18));
  const fontSize = watermark.fontSize || 48;
  const { text } = watermark;

  const textWidth = embeddedFont.widthOfTextAtSize(text, fontSize);
  const textHeight = embeddedFont.heightAtSize(fontSize);

  for (let i = 0; i < totalPages; i++) {
    const pageNumber = i + 1;
    if (!pagesToWatermark.has(pageNumber)) continue;

    const page = visualPage(doc.getPage(i));
    const { width, height } = page.getSize();

    const layout = { pattern: watermark.pattern, fontSize, opacity };
    for (const mark of layoutWatermark(layout, { width, height }, textWidth, textHeight)) {
      page.drawText(text, {
        x: mark.x,
        y: mark.y,
        size: mark.size,
        font: embeddedFont,
        color,
        opacity: mark.opacity,
        rotate: degrees(mark.angle),
      });
    }
  }

  return await doc.save();
}
