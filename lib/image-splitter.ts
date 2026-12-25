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
}: {
  image: Size;
  print: Size;
  paper: Size;
  mode: SplitMode;
  manual: { rows: number; columns: number };
}): SplitGrid | null {
  if (!(print.width > 0 && print.height > 0)) return null;
  const columns = mode === 'manual' ? manual.columns : sheetsNeeded(print.width, paper.width);
  const rows = mode === 'manual' ? manual.rows : sheetsNeeded(print.height, paper.height);
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) return null;
  if (columns * rows > MAX_PIECES) return null;

  // Manual mode divides evenly; automatic mode fills whole sheets and leaves the rest at the edges.
  const cell = mode === 'manual' ? { width: print.width / columns, height: print.height / rows } : paper;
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
  return { mode, columns, rows, paper, print, pieces };
}

// A manually sized piece can be bigger than a sheet, so it's tiled across several pages.
function pdfPages(grid: SplitGrid) {
  return grid.pieces.flatMap((piece) => {
    if (grid.mode === 'auto') return [{ size: piece.size, source: piece.source }];
    const columns = sheetsNeeded(piece.size.width, grid.paper.width);
    const rows = sheetsNeeded(piece.size.height, grid.paper.height);
    return Array.from({ length: columns * rows }, (_, index) => {
      const x = (index % columns) * grid.paper.width;
      const y = Math.floor(index / columns) * grid.paper.height;
      const width = Math.min(grid.paper.width, piece.size.width - x);
      const height = Math.min(grid.paper.height, piece.size.height - y);
      return {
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

async function cropImage(image: HTMLImageElement, source: Rect, type: 'image/png' | 'image/jpeg') {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width));
  canvas.height = Math.max(1, Math.round(source.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This image is too large for your browser to process.');
  if (type === 'image/jpeg') {
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error('This image is too large for your browser to process.');
  return blob;
}

export async function exportPngZip(
  image: HTMLImageElement,
  grid: SplitGrid,
  name: string,
  onProgress: (percent: number) => void,
) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const folder = zip.folder(name)!;
  for (const [index, piece] of grid.pieces.entries()) {
    folder.file(`${name}_r${piece.row + 1}c${piece.column + 1}.png`, await cropImage(image, piece.source, 'image/png'));
    onProgress(Math.round(((index + 1) / grid.pieces.length) * 100));
  }
  return zip.generateAsync({ type: 'blob' });
}

export async function exportPdf(
  image: HTMLImageElement,
  grid: SplitGrid,
  onProgress: (percent: number) => void,
) {
  const { PDFDocument } = await import('pdf-lib');
  const document = await PDFDocument.create();
  const pages = pdfPages(grid);
  const sheet = { width: grid.paper.width * POINTS_PER_MM, height: grid.paper.height * POINTS_PER_MM };
  for (const [index, { size, source }] of pages.entries()) {
    const jpg = await document.embedJpg(await (await cropImage(image, source, 'image/jpeg')).arrayBuffer());
    const width = size.width * POINTS_PER_MM;
    const height = size.height * POINTS_PER_MM;
    // Pieces smaller than the sheet are centred on it, as in the original app.
    document.addPage([sheet.width, sheet.height]).drawImage(jpg, {
      x: (sheet.width - width) / 2,
      y: (sheet.height - height) / 2,
      width,
      height,
    });
    onProgress(Math.round(((index + 1) / pages.length) * 100));
  }
  return new Blob([(await document.save()) as BlobPart], { type: 'application/pdf' });
}
