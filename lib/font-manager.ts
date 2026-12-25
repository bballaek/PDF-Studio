import { FontItem } from './types';

export const PRESET_FONTS: FontItem[] = [
  {
    id: 'sarabun',
    name: 'TH Sarabun',
    family: 'Sarabun',
    url: '/fonts/Sarabun-Regular.ttf',
  },
  {
    id: 'prompt',
    name: 'Prompt (Standard / Formal)',
    family: 'Prompt',
    url: '/fonts/Prompt-Regular.ttf',
  },
  {
    id: 'kanit',
    name: 'Kanit (Modern rounded)',
    family: 'Kanit',
    url: '/fonts/Kanit-Regular.ttf',
  },
];

// In-memory cache for downloaded fonts
const fontBufferCache = new Map<string, ArrayBuffer>();

export async function getFontArrayBuffer(font: FontItem): Promise<ArrayBuffer> {
  if (fontBufferCache.has(font.id)) {
    return fontBufferCache.get(font.id)!.slice(0);
  }

  const response = await fetch(font.url);
  if (!response.ok) {
    throw new Error(`Failed to load font from ${font.url}: ${response.statusText}`);
  }
  const buffer = await response.arrayBuffer();
  fontBufferCache.set(font.id, buffer);
  return buffer.slice(0);
}
