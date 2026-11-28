import { PDFDocument, rgb, RGB, PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { PageRangeRule, PositionSettings, GlobalStyleSettings, FontItem } from './types';
import { getFontArrayBuffer } from './font-manager';
import { renderTemplateText, ReplacementContext } from './number-utils';
import { loadEditablePdf } from './pdf-load';
import { visualPage } from './pdf-visual-page';

export function hexToRgb(hex: string): RGB {
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    const r = parseInt(cleanHex[0] + cleanHex[0], 16) / 255;
    const g = parseInt(cleanHex[1] + cleanHex[1], 16) / 255;
    const b = parseInt(cleanHex[2] + cleanHex[2], 16) / 255;
    return rgb(r, g, b);
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

export interface ProcessPdfOptions {
  pdfBytes: ArrayBuffer;
  rules: PageRangeRule[];
  positions: PositionSettings;
  styles: GlobalStyleSettings;
  fontsMap: Map<string, FontItem>;
}

export interface ComputedPageData {
  actualPage: number;
  matchedRule: PageRangeRule | null;
  rulePageNumber: number;
  sectionPage: number;
  sectionTotal: number;
  isExcluded: boolean;
  headerLeft: string;
  headerCenter: string;
  headerRight: string;
  footerLeft: string;
  footerCenter: string;
  footerRight: string;
}

export function computeAllPagesData(
  totalPages: number,
  rules: PageRangeRule[],
  styles: GlobalStyleSettings
): ComputedPageData[] {
  const excludedSet = new Set<number>();

  if (styles.skipFirstPage && totalPages > 0) {
    excludedSet.add(1);
  }

  if (styles.excludedPages) {
    const parts = styles.excludedPages.split(',');
    for (const p of parts) {
      const trimmed = p.trim();
      if (trimmed.includes('-')) {
        const [start, end] = trimmed.split('-').map(Number);
        if (!isNaN(start) && !isNaN(end)) {
          for (let i = start; i <= end; i++) excludedSet.add(i);
        }
      } else {
        const num = parseInt(trimmed, 10);
        if (!isNaN(num)) excludedSet.add(num);
      }
    }
  }

  const ruleCounts = new Map<string, number>();
  for (let p = 1; p <= totalPages; p++) {
    const rule = rules.find((r) => r.enabled && p >= r.startPage && p <= r.endPage);
    if (rule) {
      ruleCounts.set(rule.id, (ruleCounts.get(rule.id) || 0) + 1);
    }
  }

  const ruleCurrentCount = new Map<string, number>();
  let globalRunningPageNumber = 1;

  const result: ComputedPageData[] = [];

  for (let actualPage = 1; actualPage <= totalPages; actualPage++) {
    const isExcluded = excludedSet.has(actualPage);
    const matchedRule = rules.find((r) => r.enabled && actualPage >= r.startPage && actualPage <= r.endPage) || null;

    let rulePageNumber = actualPage;
    let sectionPage = 1;
    const sectionTotal = matchedRule ? (ruleCounts.get(matchedRule.id) || 1) : 1;

    if (matchedRule) {
      const countSoFar = (ruleCurrentCount.get(matchedRule.id) || 0) + 1;
      ruleCurrentCount.set(matchedRule.id, countSoFar);
      sectionPage = countSoFar;

      if (matchedRule.pageNumberingMode === 'restart') {
        rulePageNumber = countSoFar;
      } else if (matchedRule.pageNumberingMode === 'custom_start') {
        rulePageNumber = (matchedRule.customStartNumber || 1) + countSoFar - 1;
      } else if (matchedRule.pageNumberingMode === 'none') {
        rulePageNumber = 0;
      } else {
        rulePageNumber = globalRunningPageNumber;
      }
    } else {
      rulePageNumber = globalRunningPageNumber;
    }

    if (!isExcluded) {
      globalRunningPageNumber++;
    }

    const ctx: ReplacementContext = {
      pageNumber: rulePageNumber,
      totalPages,
      actualPage,
      sectionPage,
      sectionTotal,
      sectionTitle: matchedRule?.title || '',
      format: matchedRule?.numberFormat || 'arabic',
    };

    const headerLeft = isExcluded ? '' : renderTemplateText(matchedRule?.headerLeft || '', ctx);
    const headerCenter = isExcluded ? '' : renderTemplateText(matchedRule?.headerCenter || '', ctx);
    const headerRight = isExcluded ? '' : renderTemplateText(matchedRule?.headerRight || '', ctx);

    const footerLeft = isExcluded ? '' : renderTemplateText(matchedRule?.footerLeft || '', ctx);
    const footerCenter = isExcluded ? '' : renderTemplateText(matchedRule?.footerCenter || '', ctx);
    const footerRight = isExcluded ? '' : renderTemplateText(matchedRule?.footerRight || '', ctx);

    result.push({
      actualPage,
      matchedRule,
      rulePageNumber,
      sectionPage,
      sectionTotal,
      isExcluded,
      headerLeft,
      headerCenter,
      headerRight,
      footerLeft,
      footerCenter,
      footerRight,
    });
  }

  return result;
}

export async function processPdfDocument(options: ProcessPdfOptions): Promise<Uint8Array> {
  const { pdfBytes, rules, positions, styles, fontsMap } = options;

  const pdfDoc = await loadEditablePdf(pdfBytes);
  pdfDoc.registerFontkit(fontkit);

  const embeddedFonts = new Map<string, PDFFont>();

  async function getOrEmbedFont(fontId: string): Promise<PDFFont> {
    if (embeddedFonts.has(fontId)) {
      return embeddedFonts.get(fontId)!;
    }

    const fontItem = fontsMap.get(fontId) || Array.from(fontsMap.values())[0];
    if (!fontItem) {
      throw new Error(`Font with ID ${fontId} not found`);
    }

    const buffer = await getFontArrayBuffer(fontItem);
    const embedded = await pdfDoc.embedFont(buffer, { subset: false });
    embeddedFonts.set(fontId, embedded);
    return embedded;
  }

  const defaultFont = await getOrEmbedFont(styles.fontId);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const pageComputedList = computeAllPagesData(totalPages, rules, styles);

  const defaultTextColor = hexToRgb(styles.textColor);
  const dividerColorRgb = hexToRgb(positions.dividerColor || '#cbd5e1');

  for (let i = 0; i < totalPages; i++) {
    const page = visualPage(pages[i]);
    const data = pageComputedList[i];

    if (data.isExcluded) {
      continue;
    }

    const { width, height } = page.getSize();
    const rule = data.matchedRule;

    const fontSize = rule?.overrideStyles && rule.fontSize ? rule.fontSize : styles.fontSize;
    const fontColor = rule?.overrideStyles && rule.textColor ? hexToRgb(rule.textColor) : defaultTextColor;
    
    let fontToUse = defaultFont;
    if (rule?.overrideStyles && rule.fontId && rule.fontId !== styles.fontId) {
      fontToUse = await getOrEmbedFont(rule.fontId);
    }

    const leftBoundary = positions.leftMargin;
    const rightBoundary = width - positions.rightMargin;
    const contentWidth = rightBoundary - leftBoundary;

    const headerY = height - positions.topMargin + positions.headerYOffset;
    const footerY = positions.bottomMargin + positions.footerYOffset;

    // --- 1. Draw Header Background Rectangle ---
    const headerBgEnabled = rule?.headerBgEnabled ?? positions.headerBgEnabled;
    if (headerBgEnabled) {
      const headerBgColor = rule?.headerBgColor || positions.headerBgColor || '#f1f5f9';
      const headerBgHeight = positions.headerBgHeight || 45;
      const headerBgOpacity = positions.headerBgOpacity ?? 1;

      if (positions.headerBgFullWidth) {
        page.drawRectangle({
          x: 0,
          y: height - headerBgHeight,
          width: width,
          height: headerBgHeight,
          color: hexToRgb(headerBgColor),
          opacity: headerBgOpacity,
        });
      } else {
        page.drawRectangle({
          x: leftBoundary - 10,
          y: headerY - 8,
          width: contentWidth + 20,
          height: fontSize + 16,
          color: hexToRgb(headerBgColor),
          opacity: headerBgOpacity,
        });
      }
    }

    // --- 2. Draw Footer Background Rectangle ---
    const footerBgEnabled = rule?.footerBgEnabled ?? positions.footerBgEnabled;
    if (footerBgEnabled) {
      const footerBgColor = rule?.footerBgColor || positions.footerBgColor || '#f1f5f9';
      const footerBgHeight = positions.footerBgHeight || 45;
      const footerBgOpacity = positions.footerBgOpacity ?? 1;

      if (positions.footerBgFullWidth) {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: width,
          height: footerBgHeight,
          color: hexToRgb(footerBgColor),
          opacity: footerBgOpacity,
        });
      } else {
        page.drawRectangle({
          x: leftBoundary - 10,
          y: footerY - 8,
          width: contentWidth + 20,
          height: fontSize + 16,
          color: hexToRgb(footerBgColor),
          opacity: footerBgOpacity,
        });
      }
    }

    // --- 3. Draw Header Text ---
    if (data.headerLeft) {
      page.drawText(data.headerLeft, {
        x: leftBoundary,
        y: headerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    if (data.headerCenter) {
      const textWidth = fontToUse.widthOfTextAtSize(data.headerCenter, fontSize);
      const centerX = leftBoundary + (contentWidth - textWidth) / 2;
      page.drawText(data.headerCenter, {
        x: centerX,
        y: headerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    if (data.headerRight) {
      const textWidth = fontToUse.widthOfTextAtSize(data.headerRight, fontSize);
      const rightX = rightBoundary - textWidth;
      page.drawText(data.headerRight, {
        x: rightX,
        y: headerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    // --- 4. Draw Header Divider Line ---
    if (positions.showDividers && (data.headerLeft || data.headerCenter || data.headerRight)) {
      page.drawLine({
        start: { x: leftBoundary, y: headerY - 6 },
        end: { x: rightBoundary, y: headerY - 6 },
        thickness: positions.dividerWidth || 0.75,
        color: dividerColorRgb,
        opacity: styles.opacity * 0.8,
      });
    }

    // --- 5. Draw Footer Text ---
    if (data.footerLeft) {
      page.drawText(data.footerLeft, {
        x: leftBoundary,
        y: footerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    if (data.footerCenter) {
      const textWidth = fontToUse.widthOfTextAtSize(data.footerCenter, fontSize);
      const centerX = leftBoundary + (contentWidth - textWidth) / 2;
      page.drawText(data.footerCenter, {
        x: centerX,
        y: footerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    if (data.footerRight) {
      const textWidth = fontToUse.widthOfTextAtSize(data.footerRight, fontSize);
      const rightX = rightBoundary - textWidth;
      page.drawText(data.footerRight, {
        x: rightX,
        y: footerY,
        size: fontSize,
        font: fontToUse,
        color: fontColor,
        opacity: styles.opacity,
      });
    }

    // --- 6. Draw Footer Divider Line ---
    if (positions.showDividers && (data.footerLeft || data.footerCenter || data.footerRight)) {
      page.drawLine({
        start: { x: leftBoundary, y: footerY + fontSize + 4 },
        end: { x: rightBoundary, y: footerY + fontSize + 4 },
        thickness: positions.dividerWidth || 0.75,
        color: dividerColorRgb,
        opacity: styles.opacity * 0.8,
      });
    }
  }

  return await pdfDoc.save();
}
