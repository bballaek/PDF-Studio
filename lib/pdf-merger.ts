import { PDFDocument, degrees } from 'pdf-lib';
import { MergePdfItem } from './types';

export interface MergePageItem {
  id: string;
  fileId: string;
  fileName: string;
  fileColor: string; // e.g. Tailwind classes for soft badge
  pageIndex: number; // 0-indexed in source file
  displayPageNumber?: number; // 1-indexed in source file
  dataUrl?: string; // rendered preview
  rotation: number; // 0, 90, 180, 270
}

export async function mergePdfPages(
  pages: MergePageItem[],
  fileBuffers: Map<string, ArrayBuffer>
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('กรุณาเลือกหรือเพิ่มหน้า PDF อย่างน้อย 1 หน้าเพื่อรวม');
  }

  const mergedDoc = await PDFDocument.create();
  const loadedDocs = new Map<string, PDFDocument>();

  for (const p of pages) {
    let srcDoc = loadedDocs.get(p.fileId);
    if (!srcDoc) {
      const buffer = fileBuffers.get(p.fileId);
      if (!buffer) throw new Error(`ไม่พบข้อมูลไฟล์สำหรับ "${p.fileName}"`);
      srcDoc = await PDFDocument.load(buffer.slice(0), { ignoreEncryption: true });
      loadedDocs.set(p.fileId, srcDoc);
    }

    const [copiedPage] = await mergedDoc.copyPages(srcDoc, [p.pageIndex]);
    if (p.rotation) {
      const currentRotation = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((currentRotation + p.rotation) % 360));
    }
    mergedDoc.addPage(copiedPage);
  }

  return await mergedDoc.save();
}

export async function mergePdfDocuments(items: MergePdfItem[]): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('กรุณาเลือกไฟล์ PDF อย่างน้อย 1 ไฟล์เพื่อรวม');
  }

  const mergedDoc = await PDFDocument.create();

  for (const item of items) {
    try {
      const srcDoc = await PDFDocument.load(item.bytes.slice(0), { ignoreEncryption: true });
      const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      for (const page of copiedPages) {
        mergedDoc.addPage(page);
      }
    } catch (err) {
      console.error(`Error merging file "${item.name}":`, err);
      throw new Error(`ไม่สามารถเปิดหรือรวมไฟล์ "${item.name}" ได้ กรุณาตรวจสอบไฟล์`);
    }
  }

  return await mergedDoc.save();
}
