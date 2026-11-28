import { degrees, type PDFPage, type PDFPageDrawLineOptions, type PDFPageDrawRectangleOptions, type PDFPageDrawTextOptions } from 'pdf-lib';

// Scanned and phone-made PDFs often store pages sideways and set /Rotate so
// viewers turn them upright. pdf-lib draws on the stored page, so this wrapper
// takes coordinates as the reader sees the page and converts them.
export function visualPage(page: PDFPage) {
  const { width, height } = page.getSize();
  const rotation = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rotation === 90 || rotation === 270;

  const toPage = (x: number, y: number) => {
    if (rotation === 90) return { x: width - y, y: x };
    if (rotation === 180) return { x: width - x, y: height - y };
    if (rotation === 270) return { x: y, y: height - x };
    return { x, y };
  };
  const turned = (angle = 0) => degrees(angle + rotation);

  return {
    getSize: () => (sideways ? { width: height, height: width } : { width, height }),
    drawText(text: string, options: PDFPageDrawTextOptions & { x: number; y: number }) {
      const angle = options.rotate && 'angle' in options.rotate ? options.rotate.angle : 0;
      page.drawText(text, { ...options, ...toPage(options.x, options.y), rotate: turned(angle) });
    },
    drawRectangle(options: PDFPageDrawRectangleOptions & { x: number; y: number }) {
      page.drawRectangle({ ...options, ...toPage(options.x, options.y), rotate: turned() });
    },
    drawLine(options: PDFPageDrawLineOptions) {
      page.drawLine({ ...options, start: toPage(options.start.x, options.start.y), end: toPage(options.end.x, options.end.y) });
    },
  };
}
