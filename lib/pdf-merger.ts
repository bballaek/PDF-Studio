import { PDFDocument } from 'pdf-lib';
import { MergePdfItem } from './types';
import { EncryptedPdfError, loadEditablePdf } from './pdf-load';

export async function mergePdfDocuments(items: MergePdfItem[]): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('กรุณาเลือกไฟล์ PDF อย่างน้อย 1 ไฟล์เพื่อรวม');
  }

  const mergedDoc = await PDFDocument.create();

  for (const item of items) {
    try {
      const srcDoc = await loadEditablePdf(item.bytes, item.name);
      const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      for (const page of copiedPages) {
        mergedDoc.addPage(page);
      }
    } catch (err) {
      if (err instanceof EncryptedPdfError) throw err;
      console.error(`Error merging file "${item.name}":`, err);
      throw new Error(`ไม่สามารถเปิดหรือรวมไฟล์ "${item.name}" ได้ กรุณาตรวจสอบไฟล์`);
    }
  }

  return await mergedDoc.save();
}
