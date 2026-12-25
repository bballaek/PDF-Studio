import { rgb, RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { PageRangeRule, TextStyleSettings, FontItem } from './types';
import { getFontArrayBuffer } from './font-manager';
import { baseline, layoutPageText, MARGIN_X } from './number-layout';
import { loadEditablePdf } from './pdf-load';
import { visualPage } from './pdf-visual-page';

export function hexToRgb(hex: string): RGB {
  const [r, g, b] = [1, 3, 5].map((start) => (parseInt(hex.slice(start, start + 2), 16) || 0) / 255);
  return rgb(r, g, b);
}

export interface ProcessPdfOptions {
  pdfBytes: ArrayBuffer;
  rules: PageRangeRule[];
  styles: TextStyleSettings;
  fontsMap: Map<string, FontItem>;
}

export async function processPdfDocument({ pdfBytes, rules, styles, fontsMap }: ProcessPdfOptions): Promise<Uint8Array> {
  const pdfDoc = await loadEditablePdf(pdfBytes);
  pdfDoc.registerFontkit(fontkit);

  const fontItem = fontsMap.get(styles.fontId);
  if (!fontItem) throw new Error(`Font with ID ${styles.fontId} not found`);
  const font = await pdfDoc.embedFont(await getFontArrayBuffer(fontItem), { subset: false });

  const size = styles.fontSize;
  const color = hexToRgb(styles.textColor);
  const pages = pdfDoc.getPages();

  for (const [index, texts] of layoutPageText(rules, styles.skipFirstPage, pages.length).entries()) {
    if (!texts.length) continue;
    const page = visualPage(pages[index]);
    const { width, height } = page.getSize();
    for (const { text, align, row } of texts) {
      const free = width - MARGIN_X * 2 - font.widthOfTextAtSize(text, size);
      page.drawText(text, { x: MARGIN_X + free * align, y: baseline(row, height, size), size, font, color });
    }
  }

  return await pdfDoc.save();
}
