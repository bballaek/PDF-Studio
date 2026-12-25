import type { WatermarkSettings } from './types';
import { pagesBetween, parsePageRanges } from './page-ranges';

export const ANGLE = -45;

export function pagesInScope({ scope, customPages }: Pick<WatermarkSettings, 'scope' | 'customPages'>, totalPages: number) {
  if (scope === 'custom') {
    return new Set(parsePageRanges(customPages, totalPages).flatMap(([start, end]) => pagesBetween(start, end)));
  }
  const pages = pagesBetween(1, totalPages);
  if (scope === 'odd') return new Set(pages.filter((page) => page % 2 === 1));
  if (scope === 'even') return new Set(pages.filter((page) => page % 2 === 0));
  return new Set(pages);
}

/** Where the text starts (from the page's bottom left), shared by the exported file and its preview. */
export function layoutWatermark(
  { pattern, fontSize, opacity }: Pick<WatermarkSettings, 'pattern' | 'fontSize' | 'opacity'>,
  { width, height }: { width: number; height: number },
  textWidth: number,
  textHeight: number,
) {
  if (pattern === 'horizontal') {
    return [{ x: (width - textWidth) / 2, y: (height - textHeight) / 2, size: fontSize, opacity, angle: 0 }];
  }

  if (pattern === 'grid') {
    const stepX = Math.max(160, textWidth * 1.4);
    const stepY = Math.max(120, fontSize * 3.5);
    const marks = [];
    for (let y = -height * 0.2; y < height * 1.3; y += stepY) {
      const offsetRow = ((Math.floor(y / stepY) % 2) * stepX) / 2;
      for (let x = -width * 0.2; x < width * 1.3; x += stepX) {
        marks.push({ x: x + offsetRow, y, size: fontSize * 0.65, opacity: opacity * 0.85, angle: ANGLE });
      }
    }
    return marks;
  }

  // Diagonal: turned about the middle of the text, which sits in the middle of the page.
  const rad = (ANGLE * Math.PI) / 180;
  const [cos, sin, halfW, halfH] = [Math.cos(rad), Math.sin(rad), textWidth / 2, textHeight / 2];
  return [{
    x: width / 2 - (halfW * cos - halfH * sin),
    y: height / 2 - (halfW * sin + halfH * cos),
    size: fontSize,
    opacity,
    angle: ANGLE,
  }];
}
