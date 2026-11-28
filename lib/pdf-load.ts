import { PDFDocument } from 'pdf-lib';

// pdf-lib can open an encrypted file but cannot decrypt it, so anything saved
// from it comes out with blank pages. Stop before that happens.
export async function loadEditablePdf(bytes: ArrayBuffer, fileName?: string): Promise<PDFDocument> {
  const doc = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: true });
  if (doc.isEncrypted) {
    const target = fileName ? `ไฟล์ "${fileName}" ` : 'ไฟล์นี้';
    throw new EncryptedPdfError(`${target}ถูกเข้ารหัสไว้ กรุณาปลดการป้องกันของไฟล์ก่อนแล้วลองอีกครั้ง`);
  }
  return doc;
}

export class EncryptedPdfError extends Error {}
