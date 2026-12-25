import type { PageRangeRule } from './types';
import { renderTemplateText } from './number-utils';

// Distance in points from the page edges to the header and footer text.
export const MARGIN_X = 45;
export const MARGIN_Y = 35;

export type Row = 'top' | 'middle' | 'bottom';

/** Height of the text's baseline above the bottom edge of the page. */
export function baseline(row: Row, pageHeight: number, fontSize: number) {
  if (row === 'top') return pageHeight - MARGIN_Y;
  // Half the height of the digits below the centre line.
  return row === 'middle' ? (pageHeight - fontSize * 0.7) / 2 : MARGIN_Y;
}

export interface PageText {
  text: string;
  /** How far along the free space the text starts: 0 left, 1 right. */
  align: 0 | 0.5 | 1;
  row: Row;
}

/** What gets written on each page, shared by the exported file and its preview. */
export function layoutPageText(rules: PageRangeRule[], skipFirstPage: boolean, totalPages: number): PageText[][] {
  // Ranges can overlap; each page belongs to the first one that covers it.
  const owners = Array.from({ length: totalPages }, (_, index) => rules.find((rule) => index + 1 >= rule.startPage && index + 1 <= rule.endPage));
  const sectionPages = new Map<PageRangeRule, number>();
  // Counts across every range, not counting a skipped cover.
  let runningNumber = 1;

  return owners.map((rule, index) => {
    const actualPage = index + 1;
    // A skipped cover still counts towards its range.
    const sectionPage = rule ? (sectionPages.get(rule) ?? 0) + 1 : 0;
    if (rule) sectionPages.set(rule, sectionPage);

    if (skipFirstPage && actualPage === 1) return [];
    const pageNumber = runningNumber++;
    if (!rule) return [];

    const context = {
      pageNumber: rule.pageNumberingMode === 'custom_start' ? rule.customStartNumber + sectionPage - 1 : pageNumber,
      totalPages,
      actualPage,
      sectionPage,
      sectionTotal: owners.filter((owner) => owner === rule).length,
      sectionTitle: rule.title,
      format: rule.numberFormat,
    };

    const slots: [string | undefined, PageText['align'], Row][] = [
      [rule.headerLeft, 0, 'top'],
      [rule.headerCenter, 0.5, 'top'],
      [rule.headerRight, 1, 'top'],
      [rule.middleLeft, 0, 'middle'],
      [rule.middleCenter, 0.5, 'middle'],
      [rule.middleRight, 1, 'middle'],
      [rule.footerLeft, 0, 'bottom'],
      [rule.footerCenter, 0.5, 'bottom'],
      [rule.footerRight, 1, 'bottom'],
    ];
    return slots.flatMap(([template, align, row]) => {
      const text = renderTemplateText(template ?? '', context);
      return text ? [{ text, align, row }] : [];
    });
  });
}
