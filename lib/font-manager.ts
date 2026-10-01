import { FontItem } from './types';

export const PRESET_FONTS: FontItem[] = [
  {
    id: 'sarabun',
    name: 'TH Sarabun (สารบรรณ)',
    family: 'Sarabun',
    source: 'preset',
    url: '/fonts/Sarabun-Regular.ttf',
  },
  {
    id: 'prompt',
    name: 'Prompt (พร้อมต์ - มาตรฐาน/ทางการ)',
    family: 'Prompt',
    source: 'preset',
    url: '/fonts/Prompt-Regular.ttf',
  },
  {
    id: 'kanit',
    name: 'Kanit (คณิต - โมเดิร์นหัวมน)',
    family: 'Kanit',
    source: 'preset',
    url: '/fonts/Kanit-Regular.ttf',
  },
];

// In-memory cache for downloaded/uploaded font ArrayBuffers
const fontBufferCache = new Map<string, ArrayBuffer>();

export async function getFontArrayBuffer(font: FontItem): Promise<ArrayBuffer> {
  if (font.buffer) {
    return font.buffer.slice(0);
  }

  if (fontBufferCache.has(font.id)) {
    return fontBufferCache.get(font.id)!.slice(0);
  }

  if (font.url) {
    const response = await fetch(font.url);
    if (!response.ok) {
      throw new Error(`Failed to load font from ${font.url}: ${response.statusText}`);
    }
    const buffer = await response.arrayBuffer();
    fontBufferCache.set(font.id, buffer);
    return buffer.slice(0);
  }

  throw new Error(`No buffer or URL available for font: ${font.name}`);
}

export function registerCustomFontBuffer(id: string, buffer: ArrayBuffer, family: string, name: string): FontItem {
  fontBufferCache.set(id, buffer.slice(0));

  // Register font in the browser document so canvas / UI can render preview with it!
  try {
    const fontFace = new FontFace(family, buffer.slice(0));
    fontFace.load().then((loadedFace) => {
      document.fonts.add(loadedFace);
    }).catch(err => console.warn('Could not add FontFace to document:', err));
  } catch (e) {
    console.warn('FontFace API not supported or failed:', e);
  }

  return {
    id,
    name,
    family,
    source: 'local_file',
    buffer: buffer.slice(0),
  };
}

/**
 * Checks if browser supports the Local Font Access API (window.queryLocalFonts)
 */
export function isLocalFontsApiSupported(): boolean {
  return typeof window !== 'undefined' && 'queryLocalFonts' in window;
}

export interface LocalSystemFontInfo {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  dataPromise?: () => Promise<ArrayBuffer>;
}

/**
 * Queries local fonts installed on the user's computer (Mac/Windows/Linux)
 */
export async function queryUserLocalFonts(): Promise<LocalSystemFontInfo[]> {
  if (!isLocalFontsApiSupported()) {
    throw new Error('Local Font Access API is not supported in this browser.');
  }

  try {
    // @ts-expect-error - queryLocalFonts is an experimental browser API
    const fonts = await window.queryLocalFonts();
    const seen = new Set<string>();
    const results: LocalSystemFontInfo[] = [];

    for (const font of fonts) {
      if (!seen.has(font.fullName)) {
        seen.add(font.fullName);
        results.push({
          family: font.family,
          fullName: font.fullName,
          postscriptName: font.postscriptName,
          style: font.style,
          dataPromise: async () => {
            const blob = await font.blob();
            return blob.arrayBuffer();
          }
        });
      }
    }

    return results.sort((a, b) => a.fullName.localeCompare(b.fullName));
  } catch (err) {
    console.error('Error querying local fonts:', err);
    throw err;
  }
}
