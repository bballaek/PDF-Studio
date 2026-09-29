export type NumberFormatType = 'arabic' | 'thai' | 'roman_lower' | 'roman_upper' | 'letter';

export type NumberingMode = 'continuous' | 'restart' | 'custom_start' | 'none';

export type FontSource = 'preset' | 'local_file' | 'local_system';

export interface FontItem {
  id: string;
  name: string;
  family: string;
  source: FontSource;
  url?: string;
  buffer?: ArrayBuffer;
  style?: string;
}

export interface PageRangeRule {
  id: string;
  title: string;
  enabled: boolean;
  startPage: number;
  endPage: number;
  
  // Page numbering settings for this range
  pageNumberingMode: NumberingMode;
  customStartNumber: number;
  numberFormat: NumberFormatType;
  
  // Header slots
  headerLeft: string;
  headerCenter: string;
  headerRight: string;
  
  // Footer slots
  footerLeft: string;
  footerCenter: string;
  footerRight: string;
  
  // Custom styling overrides for this rule (optional)
  overrideStyles?: boolean;
  fontSize?: number;
  textColor?: string;
  fontId?: string;
  headerBgColor?: string;
  footerBgColor?: string;
  headerBgEnabled?: boolean;
  footerBgEnabled?: boolean;
}

export interface PositionSettings {
  topMargin: number;      // pt from top edge
  bottomMargin: number;   // pt from bottom edge
  leftMargin: number;     // pt from left edge
  rightMargin: number;    // pt from right edge
  headerYOffset: number;  // fine tuning
  footerYOffset: number;  // fine tuning
  showDividers: boolean;  // horizontal rule lines
  dividerColor: string;
  dividerWidth: number;
  
  // Background Colors for Header
  headerBgEnabled: boolean;
  headerBgColor: string;
  headerBgHeight: number;
  headerBgOpacity: number;
  headerBgFullWidth: boolean;
  
  // Background Colors for Footer
  footerBgEnabled: boolean;
  footerBgColor: string;
  footerBgHeight: number;
  footerBgOpacity: number;
  footerBgFullWidth: boolean;
}

export interface GlobalStyleSettings {
  fontId: string;
  fontSize: number;       // default 12pt
  textColor: string;      // default #1e293b
  opacity: number;        // 0 to 1
  bold: boolean;
  skipFirstPage: boolean; // e.g. skip cover
  excludedPages: string;  // comma separated, e.g. "1, 3"
}

export interface PdfMetadata {
  name: string;
  size: number;
  pageCount: number;
  pageSizes: { width: number; height: number }[];
}

export type AppMode = 'numbering' | 'merge' | 'split' | 'compress' | 'watermark' | 'pdf2jpg';

export type CompressionLevel = 'basic' | 'medium' | 'small';

export interface MergePdfItem {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: ArrayBuffer;
}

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
  angle: number;          // in degrees, e.g. -45
}
