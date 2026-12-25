import { PDFDocument } from 'pdf-lib';
import { EncryptedPdfError, loadEditablePdf } from './pdf-load';

// With a fallback title, the first file's title, author and keywords are kept.
export async function mergePdfDocuments(
  items: { name: string; bytes: ArrayBuffer }[],
  keepInfoWithTitle?: string,
): Promise<Uint8Array> {
  if (items.length === 0) {
    throw new Error('Choose at least 1 PDF file to merge');
  }

  const mergedDoc = await PDFDocument.create();

  for (const [index, item] of items.entries()) {
    try {
      const srcDoc = await loadEditablePdf(item.bytes, item.name);
      if (index === 0 && keepInfoWithTitle !== undefined) {
        mergedDoc.setTitle(srcDoc.getTitle() || keepInfoWithTitle);
        const author = srcDoc.getAuthor();
        if (author) mergedDoc.setAuthor(author);
        const subject = srcDoc.getSubject();
        if (subject) mergedDoc.setSubject(subject);
        const keywords = srcDoc.getKeywords();
        if (keywords) mergedDoc.setKeywords(keywords.split(/[ ,]+/).filter(Boolean));
      }
      const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      for (const page of copiedPages) {
        mergedDoc.addPage(page);
      }
    } catch (err) {
      if (err instanceof EncryptedPdfError) throw err;
      console.error(`Error merging file "${item.name}":`, err);
      throw new Error(`Couldn’t open or merge "${item.name}". Please check the file.`);
    }
  }

  return await mergedDoc.save();
}
