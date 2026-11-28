'use client';

let pdfjs: typeof import('pdfjs-dist') | null = null;

export async function getPdfJs(): Promise<typeof import('pdfjs-dist')> {
  if (pdfjs) return pdfjs;

  const pdfjsModule = await import('pdfjs-dist');
  
  // Configure worker
  if (typeof window !== 'undefined' && pdfjsModule.GlobalWorkerOptions) {
    // Bundled with the app, so previews work offline and no third party runs code on a user's file.
    pdfjsModule.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
  }

  pdfjs = pdfjsModule;
  return pdfjs;
}
