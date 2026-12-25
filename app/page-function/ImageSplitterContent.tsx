'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { IMAGE_ACCEPT, isImage } from '@/lib/image-files';
import {
  computeGrid,
  countPdfPages,
  exportPdf,
  exportPngZip,
  formatLength,
  MAX_PIECES,
  NUMBER_STRIP,
  PAPER_SIZES,
  paperSizeMm,
  toMm,
  type Orientation,
  type PaperName,
  type SizeUnit,
  type SplitMode,
} from '@/lib/image-splitter';
import { takePendingFiles } from '@/lib/pending-files';
import { downloadBlob, formatBytes } from '@/lib/download';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, type EditorProps } from './editorParts';
import { DropdownField } from './fields';
import { useSheetViewer } from './SheetPreview';
import styles from '../page/page.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

type LoadedImage = { element: HTMLImageElement; url: string; file: File };

export function ImageSplitterContent({ tool, otherTools }: EditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [error, setError] = useState('');
  const [width, setWidth] = useState('2');
  const [height, setHeight] = useState('1');
  const [unit, setUnit] = useState<SizeUnit>('m');
  const [dpi, setDpi] = useState('300');
  const [mode, setMode] = useState<SplitMode>('auto');
  const [rows, setRows] = useState('2');
  const [columns, setColumns] = useState('2');
  const [paperName, setPaperName] = useState<PaperName>('A4');
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [progress, setProgress] = useState(0);
  const [downloaded, setDownloaded] = useState('');
  const [numbered, setNumbered] = useState(true);

  const selectFiles = (incoming: File[]) => {
    if (!incoming.length || exporting) return;
    const file = incoming.find(isImage);
    if (!file) {
      setError('Choose a PNG, JPG or WebP image.');
      return;
    }
    const url = URL.createObjectURL(file);
    const element = new window.Image();
    element.onload = () => {
      setImage({ element, url, file });
      setError('');
      setDownloaded('');
    };
    element.onerror = () => {
      URL.revokeObjectURL(url);
      setError(`Couldn’t read ${file.name}.`);
    };
    element.src = url;
  };

  useWindowFileDrop(selectFiles);

  // Release the previous preview when the image changes or the page closes.
  useEffect(() => {
    const url = image?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [image?.url]);

  // Load an image that was dropped on the home page.
  const selectFilesRef = useRef(selectFiles);
  useEffect(() => {
    const pending = takePendingFiles();
    if (pending.length) queueMicrotask(() => selectFilesRef.current(pending));
  }, []);

  const dotsPerInch = Number(dpi) > 0 ? Number(dpi) : 300;
  const grid = image
    ? computeGrid({
        image: { width: image.element.naturalWidth, height: image.element.naturalHeight },
        print: { width: toMm(Number(width), unit, dotsPerInch), height: toMm(Number(height), unit, dotsPerInch) },
        paper: paperSizeMm(paperName, orientation),
        mode,
        manual: { rows: Number(rows), columns: Number(columns) },
        strip: numbered ? NUMBER_STRIP : 0,
      })
    : null;

  // Sheets left out belong to one layout; another layout starts with all of them.
  const layout = grid && image
    ? [image.url, grid.mode, grid.columns, grid.rows, grid.print.width, grid.print.height, grid.paper.width, grid.paper.height, grid.strip].join('|')
    : '';
  const [leftOut, setLeftOut] = useState<{ layout: string; numbers: ReadonlySet<number> }>({ layout: '', numbers: new Set() });
  const excluded: ReadonlySet<number> = leftOut.layout === layout ? leftOut.numbers : new Set();
  const chosen = grid && { ...grid, pieces: grid.pieces.filter((piece) => !excluded.has(piece.number)) };
  const toggleSheet = (number: number) => {
    setLeftOut((previous) => {
      const numbers = new Set(previous.layout === layout ? previous.numbers : []);
      if (!numbers.delete(number)) numbers.add(number);
      return { layout, numbers };
    });
    setDownloaded('');
  };

  // How far the chosen size is from the image's own proportions.
  const stretch = grid && image
    ? Math.abs(grid.print.width / grid.print.height / (image.element.naturalWidth / image.element.naturalHeight) - 1)
    : 0;
  const partialCount = grid?.pieces.filter((piece) => piece.isPartial).length ?? 0;

  const summary = !grid ? '' : (grid.mode === 'auto'
    ? [
        plural(grid.pieces.length, 'sheet'),
        `${grid.columns} across × ${grid.rows} down`,
        `${paperName} ${orientation}`,
        partialCount ? `${plural(partialCount, 'sheet')} with white margins` : '',
      ]
    : [
        plural(grid.pieces.length, 'piece'),
        `${grid.columns} across × ${grid.rows} down`,
        `each ${formatLength(grid.pieces[0].size.width)} × ${formatLength(grid.pieces[0].size.height)}`,
        `PDF ${plural(countPdfPages(chosen!), 'page')}`,
      ]
  ).concat(excluded.size ? `${excluded.size} left out` : '').filter(Boolean).join(' · ');

  const viewer = useSheetViewer({
    url: image?.url ?? '',
    name: image?.file.name ?? '',
    image: { width: image?.element.naturalWidth ?? 1, height: image?.element.naturalHeight ?? 1 },
    grid,
    excluded,
    onToggle: toggleSheet,
    numbered,
  });

  const handleExport = async (kind: 'png' | 'pdf') => {
    if (!image || !chosen?.pieces.length || exporting) return;
    setError('');
    setDownloaded('');
    setProgress(0);
    setExporting(kind);
    const name = image.file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'image';
    try {
      const fileName = `${name}_split.${kind === 'png' ? 'zip' : 'pdf'}`;
      const output = kind === 'png'
        ? await exportPngZip(image.element, chosen, name, setProgress, numbered)
        : await exportPdf(image.element, chosen, setProgress, numbered);
      downloadBlob(output, fileName);
      setDownloaded(fileName);
    } catch (cause) {
      console.error('Failed to split image:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t export the pieces. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <input
        ref={fileInput}
        className={styles.uploadInput}
        type="file"
        accept={IMAGE_ACCEPT}
        aria-label="Choose an image"
        onChange={(event) => {
          selectFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />

      {!image ? (
        <UploadScreen
          tool={tool}
          otherTools={otherTools}
          kind="image"
          error={error}
          onChoose={() => fileInput.current?.click()}
          onFiles={selectFiles}
        />
      ) : (
        <EditorShell
          back={<BackButton disabled={Boolean(exporting)} onClick={() => removeDialog.current?.showModal()} />}
          heading={image.file.name}
          meta={viewer.sheet ? `Sheet ${viewer.sheet} of ${grid!.pieces.length}` : `${image.element.naturalWidth} × ${image.element.naturalHeight} px · ${formatBytes(image.file.size)}`}
          canvas={
            viewer.canvas ?? (
              <div className={styles.editorCenter}>
                <p>Enter a size, rows and columns above zero, up to {MAX_PIECES} pieces.</p>
              </div>
            )
          }
          footer={viewer.footer}
          drawerTitle="Split settings"
          summary={summary}
          notice={error || (downloaded ? `Downloaded ${downloaded}` : '') || (chosen && !chosen.pieces.length ? 'Put at least one sheet back to download.' : '') || (stretch > 0.01 ? 'This size doesn’t match the image’s proportions, so the picture will be stretched.' : '')}
          isError={Boolean(error)}
          actions={
            <>
              <ProcessButton busy={exporting === 'pdf'} progress={progress} disabled={!chosen?.pieces.length || Boolean(exporting)} onClick={() => void handleExport('pdf')}>
                Download PDF
              </ProcessButton>
              <button type="button" className={styles.qrSecondaryDownload} disabled={!chosen?.pieces.length || Boolean(exporting)} onClick={() => void handleExport('png')}>
                {exporting === 'png' ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                {exporting === 'png' ? `Creating ZIP ${progress}%` : 'Download PNG (ZIP)'}
              </button>
              <p className={styles.processNote}>Processed on your device · Print the PDF at 100% (actual size)</p>
            </>
          }
        >
          <div className={styles.modeSettings} onChange={() => setDownloaded('')} onClick={() => setDownloaded('')}>
            <div className={styles.qrPair}>
              <label className={styles.settingField}>Finished width<input type="number" min="0.01" step="any" value={width} onChange={(event) => setWidth(event.target.value)} /></label>
              <label className={styles.settingField}>Finished height<input type="number" min="0.01" step="any" value={height} onChange={(event) => setHeight(event.target.value)} /></label>
              <DropdownField
                label="Unit"
                value={unit}
                onChange={(value) => setUnit(value as SizeUnit)}
                options={[
                  { value: 'm', label: 'Meters' },
                  { value: 'cm', label: 'Centimeters' },
                  { value: 'mm', label: 'Millimeters' },
                  { value: 'px', label: 'Pixels' },
                ]}
              />
              {unit === 'px' && (
                <label className={styles.settingField}>DPI<input type="number" min="72" max="600" value={dpi} onChange={(event) => setDpi(event.target.value)} /></label>
              )}
            </div>
            <div className={styles.splitPresets}>
              <button type="button" className={styles.smallButton} onClick={() => { setUnit('m'); setWidth('2'); setHeight('1'); }}>2 × 1 m</button>
              <button type="button" className={styles.smallButton} onClick={() => { setUnit('px'); setWidth(String(image.element.naturalWidth)); setHeight(String(image.element.naturalHeight)); }}>Use image size</button>
            </div>

            <DropdownField
              label="Split method"
              value={mode}
              onChange={(value) => setMode(value as SplitMode)}
              options={[
                { value: 'auto', label: 'Fit to paper size' },
                { value: 'manual', label: 'Set rows and columns' },
              ]}
            />
            {mode === 'manual' && (
              <div className={styles.qrPair}>
                <label className={styles.settingField}>Rows<input type="number" min="1" step="1" value={rows} onChange={(event) => setRows(event.target.value)} /></label>
                <label className={styles.settingField}>Columns<input type="number" min="1" step="1" value={columns} onChange={(event) => setColumns(event.target.value)} /></label>
              </div>
            )}
            <div className={styles.qrPair}>
              <DropdownField
                label="Paper size"
                value={paperName}
                onChange={(value) => setPaperName(value as PaperName)}
                options={Object.entries(PAPER_SIZES).map(([name, size]) => ({ value: name, label: `${name} · ${size.width} × ${size.height} mm` }))}
              />
              <DropdownField
                label="Orientation"
                value={orientation}
                onChange={(value) => setOrientation(value as Orientation)}
                options={[
                  { value: 'portrait', label: 'Portrait' },
                  { value: 'landscape', label: 'Landscape' },
                ]}
              />
            </div>
          </div>
          <div className={styles.settingsOptions}>
            <label className={styles.settingsToggle}>
              <input
                type="checkbox"
                checked={numbered}
                onChange={(event) => {
                  setNumbered(event.target.checked);
                  setDownloaded('');
                }}
              />
              <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
              <span className={styles.settingsOptionCopy}>
                <strong>Sheet numbers</strong>
                <small>In a {NUMBER_STRIP} mm white strip under each picture. Lay the row below over it.</small>
              </span>
            </label>
          </div>
          <div className={styles.splitPresets}>
            <button type="button" className={styles.smallButton} disabled={Boolean(exporting)} onClick={() => fileInput.current?.click()}>
              Change image
            </button>
          </div>
        </EditorShell>
      )}

      <ConfirmDialog
        dialogRef={removeDialog}
        title="Close this image?"
        confirmLabel="Close image"
        onConfirm={() => {
          setImage(null);
          setError('');
          setDownloaded('');
        }}
      />
    </>
  );
}
