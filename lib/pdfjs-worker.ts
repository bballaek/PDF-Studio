'use client';

let pdfjs: typeof import('pdfjs-dist') | null = null;

export async function getPdfJs(): Promise<typeof import('pdfjs-dist')> {
  if (pdfjs) return pdfjs;

  const pdfjsModule = await import('pdfjs-dist');
  
  // Configure worker
  if (typeof window !== 'undefined' && pdfjsModule.GlobalWorkerOptions) {
    pdfjsModule.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsModule.version}/build/pdf.worker.min.mjs`;
  }

  pdfjs = pdfjsModule;
  return pdfjs;
}
