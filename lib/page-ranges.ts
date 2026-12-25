/** Reads "1-3, 5" into [[1, 3], [5, 5]]. Throws with a message meant for the user. */
export function parsePageRanges(input: string, totalPages: number): [number, number][] {
  const parts = input.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Enter a page range, such as 1-3, 5');

  return parts.map((part) => {
    if (!/^\d+(?:\s*-\s*\d+)?$/.test(part)) throw new Error(`Page range “${part}” isn’t valid`);
    const [start, end = start] = part.split('-').map(Number);
    if (start < 1 || end < start || end > totalPages) {
      throw new Error(`Page range “${part}” must be between 1 and ${totalPages}`);
    }
    return [start, end];
  });
}

export function pagesBetween(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/** Reads "3, 7", the pages to split after, into the pages that start a new file. */
export function parseSplitPoints(input: string, totalPages: number) {
  if (totalPages < 2) throw new Error('A 1-page file can’t be split');
  const parts = input.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Enter the pages to split after, such as 3, 7');

  return parts.map((part) => {
    const page = /^\d+$/.test(part) ? Number(part) : 0;
    if (page < 1 || page >= totalPages) {
      throw new Error(`“${part}” isn’t valid. Enter page numbers from 1 to ${totalPages - 1}`);
    }
    return page + 1;
  });
}

/** Cuts the document before each of the given pages. */
export function partsStartingAt(pages: number[], totalPages: number): [number, number][] {
  const starts = Array.from(new Set([1, ...pages]))
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);
  return starts.map((start, index) => [start, (starts[index + 1] ?? totalPages + 1) - 1]);
}

/** Writes [1, 2, 3, 6] as "1-3, 6". */
export function formatPageList(pages: number[]) {
  const runs: [number, number][] = [];
  for (const page of [...pages].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1];
    if (last && page === last[1] + 1) last[1] = page;
    else runs.push([page, page]);
  }
  return runs.map(([start, end]) => (start === end ? `${start}` : `${start}-${end}`)).join(', ');
}

export function partFileName(pdfName: string, start: number, end: number) {
  const pages = start === end ? `page-${start}` : `pages-${start}-${end}`;
  return `${pdfName.replace(/\.pdf$/i, '')}-${pages}.pdf`;
}
