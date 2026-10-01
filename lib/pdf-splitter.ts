import { PDFDocument, degrees } from 'pdf-lib';
import JSZip from 'jszip';

export interface SplitResult {
  zipBlob?: Blob;
  singleBlob?: Blob;
  fileName: string;
}

export async function splitPdfAllPages(
  pdfBytes: ArrayBuffer,
  baseName: string,
  rotationsMap?: Map<number, number> // pageNum (1-indexed) -> rotation angle
): Promise<Blob> {
  const srcDoc = await PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const zip = new JSZip();

  const cleanName = baseName.replace(/\.pdf$/i, '');

  for (let i = 0; i < totalPages; i++) {
    const pageNum = i + 1;
    const singleDoc = await PDFDocument.create();
    const [copiedPage] = await singleDoc.copyPages(srcDoc, [i]);

    if (rotationsMap && rotationsMap.has(pageNum)) {
      const rot = rotationsMap.get(pageNum) || 0;
      if (rot) {
        const currentRot = copiedPage.getRotation().angle;
        copiedPage.setRotation(degrees((currentRot + rot) % 360));
      }
    }

    singleDoc.addPage(copiedPage);

    const singleBytes = await singleDoc.save();
    const padNum = String(pageNum).padStart(String(totalPages).length, '0');
    zip.file(`${cleanName}_page_${padNum}.pdf`, singleBytes);
  }

  return await zip.generateAsync({ type: 'blob' });
}

export async function extractSelectedPages(
  pdfBytes: ArrayBuffer,
  pagesToExtract: number[], // 1-indexed
  asSeparateFiles: boolean,
  baseName: string,
  rotationsMap?: Map<number, number>
): Promise<{ blob: Blob; isZip: boolean; downloadName: string }> {
  const srcDoc = await PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const cleanName = baseName.replace(/\.pdf$/i, '');

  // Filter valid pages
  const validPages = Array.from(new Set(pagesToExtract))
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  if (validPages.length === 0) {
    throw new Error('กรุณาเลือกหน้าที่ต้องการแยกอย่างน้อย 1 หน้า');
  }

  if (asSeparateFiles) {
    const zip = new JSZip();
    for (const pageNum of validPages) {
      const singleDoc = await PDFDocument.create();
      const [copiedPage] = await singleDoc.copyPages(srcDoc, [pageNum - 1]);

      if (rotationsMap && rotationsMap.has(pageNum)) {
        const rot = rotationsMap.get(pageNum) || 0;
        if (rot) {
          const currentRot = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRot + rot) % 360));
        }
      }

      singleDoc.addPage(copiedPage);
      const singleBytes = await singleDoc.save();
      const padNum = String(pageNum).padStart(String(totalPages).length, '0');
      zip.file(`${cleanName}_page_${padNum}.pdf`, singleBytes);
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      isZip: true,
      downloadName: `${cleanName}_split_pages.zip`,
    };
  } else {
    // Merge selected into single PDF
    const extractedDoc = await PDFDocument.create();
    for (const pageNum of validPages) {
      const [copiedPage] = await extractedDoc.copyPages(srcDoc, [pageNum - 1]);
      if (rotationsMap && rotationsMap.has(pageNum)) {
        const rot = rotationsMap.get(pageNum) || 0;
        if (rot) {
          const currentRot = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRot + rot) % 360));
        }
      }
      extractedDoc.addPage(copiedPage);
    }
    const extractedBytes = await extractedDoc.save();
    const blob = new Blob([extractedBytes as unknown as BlobPart], { type: 'application/pdf' });
    return {
      blob,
      isZip: false,
      downloadName: `${cleanName}_extracted.pdf`,
    };
  }
}

export async function splitByRanges(
  pdfBytes: ArrayBuffer,
  rangesStr: string, // e.g. "1-5, 6-10, 11-20"
  baseName: string,
  rotationsMap?: Map<number, number>
): Promise<Blob> {
  const srcDoc = await PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  const cleanName = baseName.replace(/\.pdf$/i, '');
  const zip = new JSZip();

  const parts = rangesStr.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new Error('กรุณาระบุช่วงหน้าที่ต้องการแยก เช่น 1-5, 6-10');
  }

  let index = 1;
  for (const part of parts) {
    let start = 1;
    let end = 1;

    if (part.includes('-')) {
      const [s, e] = part.split('-').map(Number);
      start = Math.max(1, isNaN(s) ? 1 : s);
      end = Math.min(totalPages, isNaN(e) ? totalPages : e);
    } else {
      const n = Number(part);
      start = Math.max(1, isNaN(n) ? 1 : n);
      end = start;
    }

    if (start > end || start > totalPages) continue;

    const rangeDoc = await PDFDocument.create();
    for (let p = start; p <= end; p++) {
      const [copiedPage] = await rangeDoc.copyPages(srcDoc, [p - 1]);
      if (rotationsMap && rotationsMap.has(p)) {
        const rot = rotationsMap.get(p) || 0;
        if (rot) {
          const currentRot = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRot + rot) % 360));
        }
      }
      rangeDoc.addPage(copiedPage);
    }

    const rangeBytes = await rangeDoc.save();
    zip.file(`${cleanName}_part_${index}_(pages_${start}-${end}).pdf`, rangeBytes);
    index++;
  }

  return await zip.generateAsync({ type: 'blob' });
}
