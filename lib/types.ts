export type NumberFormatType = 'arabic' | 'thai' | 'roman_lower' | 'roman_upper' | 'letter';

export type NumberingMode = 'continuous' | 'custom_start';

export interface FontItem {
  id: string;
  name: string;
  family: string;
  url: string;
}

export interface PageRangeRule {
  id: string;
  title: string;
  startPage: number;
  endPage: number;

  // Page numbering for this range
  pageNumberingMode: NumberingMode;
  customStartNumber: number;
  numberFormat: NumberFormatType;

  // Header slots
  headerLeft: string;
  headerCenter: string;
  headerRight: string;

  // Slots across the middle of the page
  middleLeft?: string;
  middleCenter?: string;
  middleRight?: string;

  // Footer slots
  footerLeft: string;
  footerCenter: string;
  footerRight: string;
}

export interface TextStyleSettings {
  fontId: string;
  fontSize: number;
  textColor: string;      // #rrggbb
  skipFirstPage: boolean; // e.g. skip cover
}

export type AppMode = 'numbering' | 'merge' | 'split' | 'compress' | 'compressdoc' | 'watermark' | 'pdf2jpg' | 'qrcode' | 'splitimage';

export type CompressionLevel = 'basic' | 'medium' | 'small';

export type WatermarkPattern = 'diagonal' | 'horizontal' | 'grid';
export type WatermarkScope = 'all' | 'even' | 'odd' | 'custom';

export interface WatermarkSettings {
  text: string;
  pattern: WatermarkPattern;
  fontSize: number;
  opacity: number;        // 0.05 to 1.0 (default 0.18)
  color: string;          // e.g. '#94a3b8' or '#dc2626'
  fontId: string;
  scope: WatermarkScope;
  customPages: string;    // e.g. "1-5, 8"
}
