import { PDFDocument, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import { loadEditablePdf } from './pdf-load';
import { pagesBetween, partFileName } from './page-ranges';

// Page numbers start at 1. `rotation` is added to whatever each page already has.
async function copyPages(source: PDFDocument, pages: number[], rotation: number) {
  const output = await PDFDocument.create();
  for (const page of await output.copyPages(source, pages.map((number) => number - 1))) {
    if (rotation) page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
    output.addPage(page);
  }
  return output.save();
}

/** One PDF of the chosen pages, or with `asSeparateFiles` a ZIP of one PDF per page. */
export async function extractSelectedPages(
  pdfBytes: ArrayBuffer,
  pagesToExtract: number[],
  asSeparateFiles: boolean,
  baseName: string,
  rotation = 0,
): Promise<{ blob: Blob; downloadName: string }> {
  const source = await loadEditablePdf(pdfBytes);
  const totalPages = source.getPageCount();
  const cleanName = baseName.replace(/\.pdf$/i, '');
  const pages = Array.from(new Set(pagesToExtract))
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  if (!pages.length) throw new Error('Select at least 1 page to split');

  if (!asSeparateFiles) {
    const bytes = await copyPages(source, pages, rotation);
    return {
      blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }),
      downloadName: `${cleanName}_extracted.pdf`,
    };
  }

  const zip = new JSZip();
  for (const page of pages) {
    const number = String(page).padStart(String(totalPages).length, '0');
    zip.file(`${cleanName}_page_${number}.pdf`, await copyPages(source, [page], rotation));
  }
  return { blob: await zip.generateAsync({ type: 'blob' }), downloadName: `${cleanName}_split_pages.zip` };
}

type Part = { start: number; end: number; bytes: Uint8Array };

async function zipParts(parts: Part[], baseName: string) {
  const zip = new JSZip();
  for (const { start, end, bytes } of parts) zip.file(partFileName(baseName, start, end), bytes);
  return zip.generateAsync({ type: 'blob' });
}

/** A ZIP with one PDF for each [first page, last page] pair. */
export async function splitIntoParts(
  pdfBytes: ArrayBuffer,
  ranges: [number, number][],
  baseName: string,
  rotation = 0,
): Promise<Blob> {
  const source = await loadEditablePdf(pdfBytes);
  const parts: Part[] = [];
  for (const [start, end] of ranges) {
    parts.push({ start, end, bytes: await copyPages(source, pagesBetween(start, end), rotation) });
  }
  return zipParts(parts, baseName);
}

/** A ZIP of consecutive parts, each as many pages as fit in `maxBytes`. */
export async function splitBySize(
  pdfBytes: ArrayBuffer,
  maxBytes: number,
  baseName: string,
  rotation = 0,
): Promise<Blob> {
  const source = await loadEditablePdf(pdfBytes);
  const totalPages = source.getPageCount();
  const parts: Part[] = [];

  // Pages share fonts and images, so a part's size is only known once it's saved.
  for (let start = 1; start <= totalPages;) {
    const build = (end: number) => copyPages(source, pagesBetween(start, end), rotation);
    let end = start;
    let bytes = await build(end);
    if (bytes.byteLength > maxBytes) {
      throw new Error(`Page ${start} alone is over the size limit. Raise the limit or compress the PDF first.`);
    }

    // Grow in doubling steps, then halve the gap to the first size that didn't fit.
    let tooFar = totalPages + 1;
    let step = 1;
    while (tooFar - end > 1) {
      const next = tooFar > totalPages ? Math.min(totalPages, end + step) : Math.floor((end + tooFar) / 2);
      const candidate = await build(next);
      if (candidate.byteLength > maxBytes) {
        tooFar = next;
      } else {
        end = next;
        bytes = candidate;
        step *= 2;
      }
    }

    parts.push({ start, end, bytes });
    start = end + 1;
  }

  return zipParts(parts, baseName);
}
