'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import type { AppMode } from '@/lib/types';
import { IMAGE_ACCEPT, isImage } from '@/lib/image-files';
import {
  computeGrid,
  countPdfPages,
  exportPdf,
  exportPngZip,
  formatLength,
  MAX_PIECES,
  PAPER_SIZES,
  paperSizeMm,
  toMm,
  type Orientation,
  type PaperName,
  type SizeUnit,
  type SplitMode,
} from '@/lib/image-splitter';
import { takePendingFiles } from '@/lib/pending-files';
import { DeleteIcon, FolderFileIcon, JpgFileIcon, PngFileIcon } from '../page/FileIcons';
import { downloadBlob, formatBytes } from '@/lib/download';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { DropdownField } from './fields';
import styles from '../page/page.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

type LoadedImage = { element: HTMLImageElement; url: string; file: File };

export function ImageSplitterContent({
  tool,
  otherTools,
}: {
  tool: { title: string; description: string };
  otherTools: { mode: AppMode; title: string }[];
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);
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

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    selectFiles(Array.from(event.dataTransfer.files));
  };

  const dotsPerInch = Number(dpi) > 0 ? Number(dpi) : 300;
  const grid = image
    ? computeGrid({
        image: { width: image.element.naturalWidth, height: image.element.naturalHeight },
        print: { width: toMm(Number(width), unit, dotsPerInch), height: toMm(Number(height), unit, dotsPerInch) },
        paper: paperSizeMm(paperName, orientation),
        mode,
        manual: { rows: Number(rows), columns: Number(columns) },
      })
    : null;

  // How far the chosen size is from the image's own proportions.
  const stretch = grid && image
    ? Math.abs(grid.print.width / grid.print.height / (image.element.naturalWidth / image.element.naturalHeight) - 1)
    : 0;
  const partialCount = grid?.pieces.filter((piece) => piece.isPartial).length ?? 0;

  const handleExport = async (kind: 'png' | 'pdf') => {
    if (!image || !grid || exporting) return;
    setError('');
    setDownloaded('');
    setProgress(0);
    setExporting(kind);
    const name = image.file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'image';
    try {
      const fileName = `${name}_split.${kind === 'png' ? 'zip' : 'pdf'}`;
      const output = kind === 'png'
        ? await exportPngZip(image.element, grid, name, setProgress)
        : await exportPdf(image.element, grid, setProgress);
      downloadBlob(output, fileName);
      setDownloaded(fileName);
    } catch (cause) {
      console.error('Failed to split image:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t export the pieces. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  const TypeIcon = image?.file.type === 'image/png' ? PngFileIcon : JpgFileIcon;

  return (
    <div className={styles.functionContent}>
      <header className={styles.functionHeading}>
        <h1 className={styles.functionTitle}>{tool.title}</h1>
        <p className={styles.functionDescription}>{tool.description}</p>
      </header>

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
        <section
          className={`${styles.filePanel} ${isDragging ? styles.filePanelDragging : ''}`}
          aria-label="File upload area"
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
          }}
          onDrop={handleDrop}
        >
          <div className={styles.dropZone}>
            <span className={styles.dropIcon} aria-hidden="true">
              <JpgFileIcon size={26} />
            </span>
            <button type="button" className={styles.chooseFilesButton} onClick={() => fileInput.current?.click()}>
              <FolderFileIcon size={18} />
              Choose image
            </button>
            <p className={styles.dropHint}>or drag and drop a PNG, JPG or WebP here</p>
          </div>
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
        </section>
      ) : (
        <div className={styles.uploadedWorkspace}>
          <section className={`${styles.uploadedFilesPanel} ${styles.splitPreviewPanel}`} aria-label="Preview">
            <div className={styles.homeFileRow}>
              <span className={styles.dropIcon} aria-hidden="true"><TypeIcon size={24} /></span>
              <div className={styles.homeFileText}>
                <p className={styles.homeFileName} title={image.file.name}>{image.file.name}</p>
                <p className={styles.homeFileMeta}>
                  {image.element.naturalWidth} × {image.element.naturalHeight} px · {formatBytes(image.file.size)}
                </p>
              </div>
              <button type="button" className={styles.homeChangeButton} disabled={Boolean(exporting)} onClick={() => fileInput.current?.click()}>
                Change image
              </button>
              <button type="button" className={styles.clearAction} disabled={Boolean(exporting)} aria-label="Remove image" onClick={() => { setImage(null); setError(''); }}>
                <DeleteIcon size={16} />
              </button>
            </div>

            <div
              className={styles.splitPreview}
              style={{ aspectRatio: grid ? `${grid.print.width} / ${grid.print.height}` : undefined }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a local blob URL */}
              <img src={image.url} alt={`Preview of ${image.file.name}`} />
              {grid?.pieces.map((piece) => (
                <span
                  key={piece.number}
                  className={`${styles.splitPiece} ${piece.isPartial ? styles.splitPiecePartial : ''}`}
                  style={{
                    left: `${(piece.source.x / image.element.naturalWidth) * 100}%`,
                    top: `${(piece.source.y / image.element.naturalHeight) * 100}%`,
                    width: `${(piece.source.width / image.element.naturalWidth) * 100}%`,
                    height: `${(piece.source.height / image.element.naturalHeight) * 100}%`,
                  }}
                  aria-hidden="true"
                >
                  {grid.pieces.length <= 100 && <b>{piece.number}</b>}
                </span>
              ))}
            </div>

            <p className={styles.settingsHelp} role="status">
              {grid
                ? [
                    plural(grid.pieces.length, 'piece'),
                    `${plural(grid.columns, 'column')} × ${plural(grid.rows, 'row')}`,
                    `first piece ${formatLength(grid.pieces[0].size.width)} × ${formatLength(grid.pieces[0].size.height)}`,
                    `PDF ${plural(countPdfPages(grid), 'page')}`,
                    partialCount === 1 ? '1 edge piece doesn’t fill a sheet' : partialCount ? `${partialCount} edge pieces don’t fill a sheet` : '',
                  ].filter(Boolean).join(' · ')
                : `Enter a size, rows and columns above zero, up to ${MAX_PIECES} pieces.`}
            </p>
            {stretch > 0.01 && (
              <p className={styles.settingsHelp}>
                This size doesn’t match the image’s proportions, so the picture will be stretched.
              </p>
            )}
          </section>

          <aside className={styles.settingsPanel} aria-label={`${tool.title} settings`}>
            <div className={styles.settingsPanelInner} onChange={() => setDownloaded('')} onClick={() => setDownloaded('')}>
              <h2 className={styles.settingsTitle}>{tool.title} settings</h2>
              <div className={styles.modeSettings}>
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
                  <button type="button" className={styles.homeChangeButton} onClick={() => { setUnit('m'); setWidth('2'); setHeight('1'); }}>2 × 1 m</button>
                  <button type="button" className={styles.homeChangeButton} onClick={() => { setUnit('px'); setWidth(String(image.element.naturalWidth)); setHeight(String(image.element.naturalHeight)); }}>Use image size</button>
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
            </div>
            {error && <p className={styles.uploadError} role="alert">{error}</p>}
            <p className={styles.settingsHelp} role="status">{downloaded && `Downloaded ${downloaded}`}</p>
            <button type="button" className={styles.processButton} disabled={!grid || Boolean(exporting)} onClick={() => void handleExport('pdf')}>
              {exporting === 'pdf' ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
              {exporting === 'pdf' ? `Creating PDF ${progress}%` : 'Download PDF'}
            </button>
            <button type="button" className={`${styles.qrSecondaryDownload} ${styles.splitSecondary}`} disabled={!grid || Boolean(exporting)} onClick={() => void handleExport('png')}>
              {exporting === 'png' ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
              {exporting === 'png' ? `Creating ZIP ${progress}%` : 'Download PNG (ZIP)'}
            </button>
            <p className={styles.processNote}>Processed on your device · Print the PDF at 100% (actual size)</p>
          </aside>
        </div>
      )}

      {!image && (
        <nav className={styles.otherTools} aria-label="Other tools">
          <span>Other tools:</span>
          {otherTools.map(({ mode: otherMode, title }) => (
            <Link href={{ pathname: '/page-function', query: { mode: otherMode } }} key={otherMode}>
              {title}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
