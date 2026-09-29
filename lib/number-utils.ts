import { NumberFormatType } from './types';

const THAI_DIGITS = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];

export function toThaiNumeral(num: number): string {
  return String(num)
    .split('')
    .map((ch) => {
      const digit = parseInt(ch, 10);
      return isNaN(digit) ? ch : THAI_DIGITS[digit];
    })
    .join('');
}

export function toRomanNumeral(num: number, lowercase = false): string {
  if (num <= 0) return String(num);
  const romanMap: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];

  let res = '';
  let n = num;
  for (const [value, symbol] of romanMap) {
    while (n >= value) {
      res += symbol;
      n -= value;
    }
  }
  return lowercase ? res.toLowerCase() : res;
}

export function toLetterNumeral(num: number): string {
  let result = '';
  let n = num;
  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

export function formatPageNumber(num: number, format: NumberFormatType): string {
  switch (format) {
    case 'thai':
      return toThaiNumeral(num);
    case 'roman_lower':
      return toRomanNumeral(num, true);
    case 'roman_upper':
      return toRomanNumeral(num, false);
    case 'letter':
      return toLetterNumeral(num);
    case 'arabic':
    default:
      return String(num);
  }
}

export interface ReplacementContext {
  pageNumber: number;        // Formatted or computed page number for this rule
  totalPages: number;        // Total pages in whole document
  actualPage: number;        // 1-based raw page index (e.g. 1, 2, 3...)
  sectionPage: number;       // 1-based page index in this current section
  sectionTotal: number;      // Total pages in this section
  sectionTitle: string;
  format: NumberFormatType;
}

/**
 * Replaces tokens in Header/Footer templates:
 * {page} -> Formatted page number
 * {raw_page} -> 1, 2, 3...
 * {total} -> Total pages
 * {thai_page} -> ๑, ๒, ๓...
 * {thai_total} -> Thai total pages
 * {roman} -> I, II, III...
 * {section_page} -> 1, 2, 3 in section
 * {section_total} -> Total pages in section
 * {title} -> Section rule title
 */
export function renderTemplateText(template: string, ctx: ReplacementContext): string {
  if (!template) return '';

  const formattedPage = formatPageNumber(ctx.pageNumber, ctx.format);
  const formattedTotal = ctx.format === 'thai' ? toThaiNumeral(ctx.totalPages) : String(ctx.totalPages);
  const formattedSectionPage = formatPageNumber(ctx.sectionPage, ctx.format);
  const formattedSectionTotal = ctx.format === 'thai' ? toThaiNumeral(ctx.sectionTotal) : String(ctx.sectionTotal);

  return template
    .replace(/{page}/gi, formattedPage)
    .replace(/{raw_page}/gi, String(ctx.actualPage))
    .replace(/{total}/gi, formattedTotal)
    .replace(/{raw_total}/gi, String(ctx.totalPages))
    .replace(/{thai_page}/gi, toThaiNumeral(ctx.pageNumber))
    .replace(/{thai_total}/gi, toThaiNumeral(ctx.totalPages))
    .replace(/{roman}/gi, toRomanNumeral(ctx.pageNumber, false))
    .replace(/{roman_lower}/gi, toRomanNumeral(ctx.pageNumber, true))
    .replace(/{section_page}/gi, formattedSectionPage)
    .replace(/{section_total}/gi, formattedSectionTotal)
    .replace(/{title}/gi, ctx.sectionTitle);
}
