import { getPdfJs } from './pdfjs-worker';

/** The page numbers that the top-level bookmarks point to. */
export async function getBookmarkPages(pdfBytes: ArrayBuffer): Promise<number[]> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) });
  try {
    const document = await loadingTask.promise;
    const pages: number[] = [];
    for (const item of (await document.getOutline()) ?? []) {
      // A destination is either named or given directly; its first entry is the page.
      const destination = typeof item.dest === 'string' ? await document.getDestination(item.dest) : item.dest;
      const target = destination?.[0];
      if (typeof target === 'number') pages.push(target + 1);
      else if (target) pages.push((await document.getPageIndex(target)) + 1);
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
}
