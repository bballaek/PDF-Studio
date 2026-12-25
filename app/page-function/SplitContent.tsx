'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Check, Scissors } from 'lucide-react';
import { downloadBlob, formatBytes } from '@/lib/download';
import {
  formatPageList,
  pagesBetween,
  parsePageRanges,
  parseSplitPoints,
  partFileName,
  partsStartingAt,
} from '@/lib/page-ranges';
import { getBookmarkPages } from '@/lib/pdf-bookmarks';
import { getPdfJs } from '@/lib/pdfjs-worker';
import { takePendingFiles } from '@/lib/pending-files';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, type EditorProps } from './editorParts';
import { DropdownField, SegmentedField } from './fields';
import { usePageViewer } from './pageViewer';
import styles from '../page/page.module.css';

type LoadedPdf = {
  name: string;
  size: number;
  bytes: ArrayBuffer;
  totalPages: number;
  bookmarks: number[];
};

type Mode = 'split' | 'extract' | 'size';
type SplitAt = 'custom' | 'every' | 'bookmarks';
const SIZE_PRESETS = [5, 10, 20, 25];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

// Runs a parser and keeps its message instead of throwing while someone types.
function attempt(read: () => number[]): { pages: number[]; problem: string } {
  try {
    return { pages: read(), problem: '' };
  } catch (cause) {
    return { pages: [], problem: cause instanceof Error ? cause.message : 'That isn’t valid' };
  }
}

export function SplitContent({ tool, otherTools }: EditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [downloaded, setDownloaded] = useState('');
  const [mode, setMode] = useState<Mode>('split');
  const [splitAt, setSplitAt] = useState<SplitAt>('custom');
  const [splitAfter, setSplitAfter] = useState('');
  const [every, setEvery] = useState('1');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [picked, setPicked] = useState('');
  // Where a Shift-click run starts.
  const [lastPicked, setLastPicked] = useState(0);
  const [separate, setSeparate] = useState(false);
  const [maxMb, setMaxMb] = useState('10');
  const [rotation, setRotation] = useState('0');

  const viewer = usePageViewer(pdf?.bytes, pdf?.totalPages ?? 0, rotation);
  const { current, setCurrent, showGrid, setShowGrid } = viewer;

  const selectFiles = async (incoming: File[]) => {
    if (!incoming.length || isLoading || isProcessing) return;
    const file = incoming.find((item) => item.type === 'application/pdf' || item.name.toLowerCase().endsWith('.pdf'));
    if (!file) {
      setError('Choose a PDF file to see a preview');
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      const bytes = await file.arrayBuffer();
      const pdfjs = await getPdfJs();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
      const totalPages = (await loadingTask.promise).numPages;
      await loadingTask.destroy();
      // Bookmarks are optional, so a broken outline doesn't block the file.
      const bookmarks = await getBookmarkPages(bytes).catch(() => []);

      setPdf({ name: file.name, size: file.size, bytes, totalPages, bookmarks });
      setSplitAfter('');
      setSkipped([]);
      setPicked('');
      setDownloaded('');
      setLastPicked(0);
    } catch (cause) {
      console.warn(`Could not open ${file.name}:`, cause);
      setError(`Couldn’t open ${file.name}. It may be damaged or password-protected.`);
    } finally {
      setIsLoading(false);
    }
  };

  useWindowFileDrop((files) => void selectFiles(files));

  // Load a file that was dropped on the home page.
  const selectFilesRef = useRef(selectFiles);
  useEffect(() => {
    const pending = takePendingFiles();
    if (pending.length) queueMicrotask(() => void selectFilesRef.current(pending));
  }, []);

  const totalPages = pdf?.totalPages ?? 0;

  // The pages that start a new file, according to the chosen method.
  const starts = attempt(() => {
    if (!pdf) return [];
    if (splitAt === 'bookmarks') return pdf.bookmarks;
    if (splitAt === 'every') {
      const count = Number(every);
      if (!Number.isInteger(count) || count < 1) throw new Error('Enter a whole number of pages, 1 or more');
      return pagesBetween(1, totalPages).filter((page) => (page - 1) % count === 0);
    }
    return splitAfter.trim() ? parseSplitPoints(splitAfter, totalPages) : [];
  });
  const parts = partsStartingAt(starts.pages, totalPages);
  const keptParts = parts.filter(([start, end]) => !skipped.includes(`${start}-${end}`));

  const selection = attempt(() =>
    picked.trim() ? parsePageRanges(picked, totalPages).flatMap(([start, end]) => pagesBetween(start, end)) : [],
  );
  const selected = new Set(selection.pages);

  const limit = Number(maxMb);
  const alreadySmall = Boolean(pdf) && limit > 0 && pdf!.size <= limit * 1024 * 1024;

  const update = <T,>(set: (value: T) => void, value: T) => {
    set(value);
    setError('');
    setDownloaded('');
  };

  // Adds or removes the cut after a page.
  const toggleCut = (page: number) => {
    const cuts = new Set(starts.pages.map((start) => start - 1));
    if (!cuts.delete(page)) cuts.add(page);
    update(setSplitAfter, Array.from(cuts).sort((a, b) => a - b).join(', '));
  };

  const pick = (page: number, event: MouseEvent) => {
    const next = new Set(selected);
    if (event.shiftKey && lastPicked) {
      for (const other of pagesBetween(Math.min(lastPicked, page), Math.max(lastPicked, page))) next.add(other);
    } else if (!next.delete(page)) {
      next.add(page);
    }
    setLastPicked(page);
    update(setPicked, formatPageList(Array.from(next)));
  };

  const pickWhere = (matches: (page: number) => boolean) =>
    update(setPicked, formatPageList(pagesBetween(1, totalPages).filter(matches)));

  const action = {
    split: {
      label: `Split into ${plural(keptParts.length, 'PDF')}`,
      blocked: starts.problem
        || (parts.length < 2
          ? splitAt === 'bookmarks' ? 'This PDF has no bookmarks to split at.' : 'Click the scissors between pages, or type page numbers.'
          : '')
        || (keptParts.length ? '' : 'Keep at least one part.'),
    },
    extract: {
      label: `Extract ${plural(selected.size, 'page')}`,
      blocked: selection.problem || (selected.size ? '' : 'Click the pages to extract, or type their numbers.'),
    },
    size: {
      label: limit > 0 ? `Split into parts under ${limit} MB` : 'Split by size',
      blocked: !(limit > 0)
        ? 'Enter a size above 0 MB.'
        : alreadySmall ? `This PDF is already under ${limit} MB.` : '',
    },
  }[mode];

  const handleSplit = async () => {
    if (!pdf || isProcessing || action.blocked) return;
    setError('');
    setDownloaded('');
    setIsProcessing(true);
    const save = (blob: Blob, fileName: string) => {
      downloadBlob(blob, fileName);
      setDownloaded(fileName);
    };

    try {
      const turn = Number(rotation);
      const zipName = `${pdf.name.replace(/\.pdf$/i, '')}_split.zip`;
      const { extractSelectedPages, splitBySize, splitIntoParts } = await import('@/lib/pdf-splitter');

      if (mode === 'extract') {
        const result = await extractSelectedPages(pdf.bytes, selection.pages, separate, pdf.name, turn);
        save(result.blob, result.downloadName);
      } else if (mode === 'size') {
        save(await splitBySize(pdf.bytes, limit * 1024 * 1024, pdf.name, turn), zipName);
      } else if (keptParts.length === 1) {
        // A single part doesn't need a ZIP around it.
        const [start, end] = keptParts[0];
        const result = await extractSelectedPages(pdf.bytes, pagesBetween(start, end), false, pdf.name, turn);
        save(result.blob, partFileName(pdf.name, start, end));
      } else {
        save(await splitIntoParts(pdf.bytes, keptParts, pdf.name, turn), zipName);
      }
    } catch (cause) {
      console.error('Failed to split PDF:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const pageGrid = (start: number, end: number) => (
    <ul className={styles.pageGrid}>
      {pagesBetween(start, end).map((page) => (
        <li key={page} className={styles.pageCard}>
          {mode === 'extract' ? (
            <button
              type="button"
              className={styles.pagePick}
              aria-pressed={selected.has(page)}
              aria-label={`Page ${page}`}
              onClick={(event) => pick(page, event)}
            >
              {viewer.picture(page)}
              <span className={styles.pageNumber}>
                <span className={styles.pageCheck} aria-hidden="true">{selected.has(page) && <Check size={11} strokeWidth={3} />}</span>
                {page}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className={styles.pagePick}
              aria-label={`Preview page ${page}`}
              onClick={() => {
                setCurrent(page);
                setShowGrid(false);
              }}
            >
              {viewer.picture(page)}
              <span className={styles.pageNumber}>{page}</span>
            </button>
          )}
          {mode === 'split' && splitAt === 'custom' && page < end && (
            <button
              type="button"
              className={styles.cutButton}
              aria-label={`Split after page ${page}`}
              title={`Split after page ${page}`}
              onClick={() => toggleCut(page)}
            >
              <Scissors size={14} aria-hidden="true" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  const chooser = (
    <input
      ref={fileInput}
      className={styles.uploadInput}
      type="file"
      accept="application/pdf,.pdf"
      aria-label="Choose a PDF file"
      onChange={(event) => {
        void selectFiles(Array.from(event.target.files ?? []));
        event.target.value = '';
      }}
    />
  );

  const isCustom = mode === 'split' && splitAt === 'custom';
  const partIndex = parts.findIndex(([start, end]) => current >= start && current <= end);
  const part = mode === 'split' && parts.length > 1 ? parts[partIndex] : undefined;
  const isKept = (page: number) => mode !== 'split' || keptParts.some(([start, end]) => page >= start && page <= end);
  const keepBox = ([start, end]: [number, number]) => {
    const key = `${start}-${end}`;
    return (
      <label className={styles.keepToggle}>
        <input
          type="checkbox"
          checked={!skipped.includes(key)}
          onChange={(event) => update(setSkipped, event.target.checked ? skipped.filter((item) => item !== key) : [...skipped, key])}
        />
        Keep
      </label>
    );
  };

  const pageView = (
    <div className={styles.pageView}>
      <div className={styles.pageCaption}>
        <span>
          {part
            ? `Part ${partIndex + 1} of ${parts.length} · ${part[0] === part[1] ? `page ${part[0]}` : `pages ${part[0]} to ${part[1]}`}`
            : `Page ${current}`}
        </span>
        {part && keepBox(part)}
      </div>

      {viewer.stage}

      <div className={styles.pageActions}>
        {isCustom && current < totalPages && (
          <button type="button" className={styles.smallButton} aria-pressed={starts.pages.includes(current + 1)} onClick={() => toggleCut(current)}>
            <Scissors size={15} aria-hidden="true" />
            {starts.pages.includes(current + 1) ? `Join with page ${current + 1}` : `Split after page ${current}`}
          </button>
        )}
        {mode === 'extract' && (
          <button type="button" className={styles.smallButton} aria-pressed={selected.has(current)} onClick={(event) => pick(current, event)}>
            {selected.has(current) && <Check size={15} aria-hidden="true" />}
            {selected.has(current) ? 'Selected' : `Select page ${current}`}
          </button>
        )}
      </div>
    </div>
  );

  const gridView = (
    <div className={styles.gridView}>
      {mode === 'split' && parts.length > 1 ? (
        <ol className={styles.partList}>
          {parts.map(([start, end], index) => {
            const title = start === end ? `Page ${start}` : `Pages ${start} to ${end}`;
            return (
              <li key={`${start}-${end}`}>
                <div className={styles.partHeader}>
                  <div className={styles.partTitle}>
                    <h3>{title}</h3>
                    <p>{plural(end - start + 1, 'page')}, saved as {partFileName(pdf?.name ?? '', start, end)}</p>
                  </div>
                  {isCustom && index > 0 && (
                    <button type="button" className={styles.smallButton} aria-label={`Join ${title} to the part before`} onClick={() => toggleCut(start - 1)}>
                      Join
                    </button>
                  )}
                  {keepBox([start, end])}
                </div>
                {pageGrid(start, end)}
              </li>
            );
          })}
        </ol>
      ) : (
        pageGrid(1, totalPages)
      )}
    </div>
  );

  const notice = error || action.blocked || (downloaded && `Downloaded ${downloaded}`) || (isLoading ? 'Loading file...' : '');

  return (
    <>
      {chooser}

      {!pdf ? (
        <UploadScreen
          tool={tool}
          otherTools={otherTools}
          isLoading={isLoading}
          error={error}
          onChoose={() => fileInput.current?.click()}
          onFiles={(files) => void selectFiles(files)}
        />
      ) : (
        <EditorShell
          back={<BackButton disabled={isProcessing} onClick={() => removeDialog.current?.showModal()} />}
          heading={pdf.name}
          meta={showGrid ? `${plural(totalPages, 'page')}, ${formatBytes(pdf.size)}` : `Page ${current} of ${totalPages}`}
          canvas={showGrid ? gridView : pageView}
          footer={
            <>
              {viewer.tools}
              {showGrid ? <div /> : viewer.pageStrip({
                dimmed: (page) => !isKept(page),
                checked: (page) => mode === 'extract' && selected.has(page),
                after: (page) => mode === 'split' && page < totalPages && (isCustom ? (
                  <button
                    type="button"
                    className={styles.stripCut}
                    aria-pressed={starts.pages.includes(page + 1)}
                    aria-label={`Split after page ${page}`}
                    title={`Split after page ${page}`}
                    onClick={() => toggleCut(page)}
                  >
                    <Scissors size={13} aria-hidden="true" />
                  </button>
                ) : (
                  starts.pages.includes(page + 1) && <span className={styles.stripBreak} aria-hidden="true" />
                )),
              })}
            </>
          }
          drawerTitle="Split settings"
          summary={`${plural(totalPages, 'page')}, ${formatBytes(pdf.size)}`}
          notice={notice}
          isError={Boolean(error)}
          actions={
            <ProcessButton busy={isProcessing} disabled={Boolean(action.blocked)} onClick={() => void handleSplit()}>
              {action.label}
            </ProcessButton>
          }
        >
              <SegmentedField
                label="Mode"
                value={mode}
                onChange={(value) => update(setMode, value as Mode)}
                options={[
                  { value: 'split', label: 'Split' },
                  { value: 'extract', label: 'Extract' },
                  { value: 'size', label: 'By size' },
                ]}
              />
              {mode === 'split' && (
                <>
                  <SegmentedField
                    label="Split at"
                    value={splitAt}
                    onChange={(value) => {
                      update(setSplitAt, value as SplitAt);
                      setSkipped([]);
                    }}
                    options={[
                      { value: 'custom', label: 'Custom' },
                      { value: 'every', label: 'Every' },
                      { value: 'bookmarks', label: 'Bookmarks' },
                    ]}
                  />
                  {splitAt === 'custom' && (
                    <label className={styles.settingField}>Split after pages<input type="text" inputMode="numeric" placeholder="3, 7" value={splitAfter} onChange={(event) => update(setSplitAfter, event.target.value)} /></label>
                  )}
                  {splitAt === 'every' && (
                    <label className={styles.settingField}>Pages per file<input type="number" min="1" step="1" value={every} onChange={(event) => update(setEvery, event.target.value)} /></label>
                  )}
                  <p className={styles.settingsHelp}>
                    {splitAt === 'custom' && 'Or use the scissors between pages.'}
                    {splitAt === 'every' && 'The last file takes whatever pages are left.'}
                    {splitAt === 'bookmarks' && 'A new file starts at each top-level bookmark.'}
                  </p>
                </>
              )}

              {mode === 'extract' && (
                <>
                  <label className={styles.settingField}>Pages to extract<input type="text" placeholder="1-3, 6" value={picked} onChange={(event) => update(setPicked, event.target.value)} /></label>
                  <p className={styles.settingsHelp}>Or click pages; Shift-click picks a run.</p>
                  <div className={styles.splitPresets}>
                    <button type="button" className={styles.smallButton} onClick={() => pickWhere(() => true)}>All</button>
                    <button type="button" className={styles.smallButton} onClick={() => pickWhere((page) => page % 2 === 1)}>Odd</button>
                    <button type="button" className={styles.smallButton} onClick={() => pickWhere((page) => page % 2 === 0)}>Even</button>
                    <button type="button" className={styles.smallButton} disabled={!picked} onClick={() => update(setPicked, '')}>None</button>
                  </div>
                  <SegmentedField
                    label="Save as"
                    value={separate ? 'each' : 'one'}
                    onChange={(value) => update(setSeparate, value === 'each')}
                    options={[
                      { value: 'one', label: 'One PDF' },
                      { value: 'each', label: 'Each page' },
                    ]}
                  />
                  <p className={styles.settingsHelp}>
                    {separate ? 'One PDF for every picked page, in a ZIP.' : 'The picked pages together, in page order.'}
                  </p>
                </>
              )}

              {mode === 'size' && (
                <>
                  <label className={styles.settingField}>Largest file size (MB)<input type="number" min="0.1" step="any" value={maxMb} onChange={(event) => update(setMaxMb, event.target.value)} /></label>
                  <p className={styles.settingsHelp}>Pages stay whole and in order. Nothing is compressed.</p>
                  <SegmentedField
                    label="Common sizes"
                    hideLabel
                    columns={2}
                    value={String(limit)}
                    onChange={(value) => update(setMaxMb, value)}
                    options={SIZE_PRESETS.map((size) => ({ value: String(size), label: `${size} MB` }))}
                  />
                </>
              )}

              <DropdownField
                label="Rotate pages"
                value={rotation}
                onChange={(value) => update(setRotation, value)}
                options={[
                  { value: '0', label: 'No rotation' },
                  { value: '90', label: '90° clockwise' },
                  { value: '180', label: '180°' },
                  { value: '270', label: '90° counterclockwise' },
                ]}
              />
              <div className={styles.splitPresets}>
                <button type="button" className={styles.smallButton} disabled={isLoading || isProcessing} onClick={() => fileInput.current?.click()}>
                  Change PDF
                </button>
              </div>
        </EditorShell>
      )}

      <ConfirmDialog
        dialogRef={removeDialog}
        onConfirm={() => {
          setPdf(null);
          setError('');
        }}
      />
    </>
  );
}
