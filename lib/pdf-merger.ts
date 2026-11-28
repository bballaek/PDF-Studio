import { PDFDocument } from 'pdf-lib';
import { MergePdfItem } from './types';

export async function mergePdfDocuments(items: MergePdfItem[]): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Choose at least 1 PDF file to merge');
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
      throw new Error(`Couldn’t open or merge "${item.name}". Please check the file.`);
    }
  }

  return await mergedDoc.save();
}
