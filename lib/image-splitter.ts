// Ported from https://github.com/bballaek/splitter. All physical sizes are in mm.

export const PAPER_SIZES = {
  A3: { width: 297, height: 420 },
  A4: { width: 210, height: 297 },
  A5: { width: 148, height: 210 },
  A6: { width: 105, height: 148 },
} as const;

export type PaperName = keyof typeof PAPER_SIZES;
export type Orientation = 'portrait' | 'landscape';
export type SplitMode = 'auto' | 'manual';
export type SizeUnit = 'm' | 'cm' | 'mm' | 'px';

const UNIT_TO_MM = { mm: 1, cm: 10, m: 1000 } as const;
const MM_PER_INCH = 25.4;
const POINTS_PER_MM = 72 / MM_PER_INCH;
const TOLERANCE_MM = 0.01;
export const MAX_PIECES = 400;
// Numbered sheets keep a blank strip under the picture for the number; the row
// below is laid over it. The number stays clear of a printer's own margins.
export const NUMBER_STRIP = 10;
const LABEL = { right: 6, bottom: 4.5, size: 3.5 };

type Size = { width: number; height: number };
type Rect = { x: number; y: number; width: number; height: number };

export type Piece = {
  row: number;
  column: number;
  number: number;
  size: Size;
  isPartial: boolean;
  /** Area of the source image, in image pixels. */
  source: Rect;
};

export type SplitGrid = {
  mode: SplitMode;
  columns: number;
  rows: number;
  paper: Size;
  /** Height kept blank at the bottom of every sheet, for its number. */
  strip: number;
  print: Size;
  pieces: Piece[];
};

export function toMm(value: number, unit: SizeUnit, dpi: number) {
  return unit === 'px' ? (value / dpi) * MM_PER_INCH : value * UNIT_TO_MM[unit];
}

export function formatLength(mm: number) {
  if (mm >= 1000) return `${(mm / 1000).toFixed(2)} m`;
  if (mm >= 10) return `${(mm / 10).toFixed(1)} cm`;
  return `${mm.toFixed(1)} mm`;
}

export function paperSizeMm(name: PaperName, orientation: Orientation): Size {
  const { width, height } = PAPER_SIZES[name];
  return orientation === 'landscape' ? { width: height, height: width } : { width, height };
}

// The small allowance stops rounding noise from adding an empty row or column.
const sheetsNeeded = (length: number, sheet: number) =>
  Math.max(1, Math.ceil((length - TOLERANCE_MM) / sheet));

export function computeGrid({
  image,
  print,
  paper,
  mode,
  manual,
  strip = 0,
}: {
  image: Size;
  print: Size;
  paper: Size;
  mode: SplitMode;
  manual: { rows: number; columns: number };
  strip?: number;
}): SplitGrid | null {
  if (!(print.width > 0 && print.height > 0)) return null;
  const area = printArea({ paper, strip });
  const columns = mode === 'manual' ? manual.columns : sheetsNeeded(print.width, area.width);
  const rows = mode === 'manual' ? manual.rows : sheetsNeeded(print.height, area.height);
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) return null;
  if (columns * rows > MAX_PIECES) return null;

  // Manual mode divides evenly; automatic mode fills whole sheets and leaves the rest at the edges.
  const cell = mode === 'manual' ? { width: print.width / columns, height: print.height / rows } : area;
  const pixelsPerMmX = image.width / print.width;
  const pixelsPerMmY = image.height / print.height;

  const pieces: Piece[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column * cell.width;
      const y = row * cell.height;
      const width = Math.min(cell.width, print.width - x);
      const height = Math.min(cell.height, print.height - y);
      pieces.push({
        row,
        column,
        number: row * columns + column + 1,
        size: { width, height },
        isPartial: width < cell.width - TOLERANCE_MM || height < cell.height - TOLERANCE_MM,
        source: {
          x: x * pixelsPerMmX,
          y: y * pixelsPerMmY,
          width: width * pixelsPerMmX,
          height: height * pixelsPerMmY,
        },
      });
    }
  }
  return { mode, columns, rows, paper, strip, print, pieces };
}

/** The part of a sheet the picture can use. */
export const printArea = ({ paper, strip }: { paper: Size; strip: number }): Size =>
  ({ width: paper.width, height: paper.height - strip });

// A manually sized piece can be bigger than a sheet, so it's tiled across several pages.
function pdfPages(grid: SplitGrid) {
  const area = printArea(grid);
  return grid.pieces.flatMap((piece) => {
    if (grid.mode === 'auto') return [{ label: `${piece.number}`, size: piece.size, source: piece.source }];
    const columns = sheetsNeeded(piece.size.width, area.width);
    const rows = sheetsNeeded(piece.size.height, area.height);
    return Array.from({ length: columns * rows }, (_, index) => {
      const x = (index % columns) * area.width;
      const y = Math.floor(index / columns) * area.height;
      const width = Math.min(area.width, piece.size.width - x);
      const height = Math.min(area.height, piece.size.height - y);
      return {
        label: columns * rows > 1 ? `${piece.number}-${index + 1}` : `${piece.number}`,
        size: { width, height },
        source: {
          x: piece.source.x + (x / piece.size.width) * piece.source.width,
          y: piece.source.y + (y / piece.size.height) * piece.source.height,
          width: (width / piece.size.width) * piece.source.width,
          height: (height / piece.size.height) * piece.source.height,
        },
      };
    });
  });
}

export const countPdfPages = (grid: SplitGrid) => pdfPages(grid).length;

async function cropImage(
  image: HTMLImageElement,
  source: Rect,
  type: 'image/png' | 'image/jpeg',
  /** Written in a white strip added under the crop; `scale` is pixels per printed mm. */
  label?: { text: string; scale: number },
) {
  const canvas = document.createElement('canvas');
  const height = Math.max(1, Math.round(source.height));
  canvas.width = Math.max(1, Math.round(source.width));
  canvas.height = height + (label ? Math.round(NUMBER_STRIP * label.scale) : 0);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This image is too large for your browser to process.');
  if (type === 'image/jpeg' || label) {
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, canvas.width, height);
  if (label) {
    context.font = `${LABEL.size * label.scale}px sans-serif`;
    context.fillStyle = 'black';
    context.textAlign = 'right';
    context.fillText(label.text, canvas.width - LABEL.right * label.scale, canvas.height - LABEL.bottom * label.scale);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error('This image is too large for your browser to process.');
  return blob;
}

export async function exportPngZip(
  image: HTMLImageElement,
  grid: SplitGrid,
  name: string,
  onProgress: (percent: number) => void,
  numbered = false,
) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const folder = zip.folder(name)!;
  for (const [index, piece] of grid.pieces.entries()) {
    const label = numbered ? { text: `${piece.number}`, scale: piece.source.width / piece.size.width } : undefined;
    folder.file(`${name}_r${piece.row + 1}c${piece.column + 1}.png`, await cropImage(image, piece.source, 'image/png', label));
    onProgress(Math.round(((index + 1) / grid.pieces.length) * 100));
  }
  return zip.generateAsync({ type: 'blob' });
}

export async function exportPdf(
  image: HTMLImageElement,
  grid: SplitGrid,
  onProgress: (percent: number) => void,
  numbered = false,
) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const document = await PDFDocument.create();
  const font = numbered ? await document.embedFont(StandardFonts.Helvetica) : null;
  const pages = pdfPages(grid);
  const sheet = { width: grid.paper.width * POINTS_PER_MM, height: grid.paper.height * POINTS_PER_MM };
  for (const [index, { label, size, source }] of pages.entries()) {
    const jpg = await document.embedJpg(await (await cropImage(image, source, 'image/jpeg')).arrayBuffer());
    const width = size.width * POINTS_PER_MM;
    const height = size.height * POINTS_PER_MM;
    // A piece smaller than the sheet sits in its top-left corner, so its edges
    // line up with the sheets to the left and above. PDF counts y from the bottom.
    const page = document.addPage([sheet.width, sheet.height]);
    page.drawImage(jpg, { x: 0, y: sheet.height - height, width, height });
    if (font) {
      const textSize = LABEL.size * POINTS_PER_MM;
      const x = sheet.width - LABEL.right * POINTS_PER_MM - font.widthOfTextAtSize(label, textSize);
      page.drawText(label, { x, y: LABEL.bottom * POINTS_PER_MM, size: textSize, font, color: rgb(0, 0, 0) });
    }
    onProgress(Math.round(((index + 1) / pages.length) * 100));
  }
  return new Blob([(await document.save()) as BlobPart], { type: 'application/pdf' });
}
