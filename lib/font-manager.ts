import { FontItem } from './types';

export const PRESET_FONTS: FontItem[] = [
  {
    id: 'sarabun',
    name: 'TH Sarabun',
    family: 'Sarabun',
    source: 'preset',
    url: '/fonts/Sarabun-Regular.ttf',
  },
  {
    id: 'prompt',
    name: 'Prompt (Standard / Formal)',
    family: 'Prompt',
    source: 'preset',
    url: '/fonts/Prompt-Regular.ttf',
  },
  {
    id: 'kanit',
    name: 'Kanit (Modern rounded)',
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
