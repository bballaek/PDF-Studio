import { PDFDocument } from 'pdf-lib';

// pdf-lib can open an encrypted file but cannot decrypt it, so anything saved
// from it comes out with blank pages. Stop before that happens.
export async function loadEditablePdf(bytes: ArrayBuffer, fileName?: string): Promise<PDFDocument> {
  const doc = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: true });
  if (doc.isEncrypted) {
    const target = fileName ? `“${fileName}”` : 'This file';
    throw new EncryptedPdfError(`${target} is encrypted. Remove its protection, then try again.`);
  }
  return doc;
}

export class EncryptedPdfError extends Error {}
