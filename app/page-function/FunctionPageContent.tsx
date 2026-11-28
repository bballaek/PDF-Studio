'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import {
  Check,
  ChevronDown,
  FilePlus2,
  FileText,
  GripVertical,
  LoaderCircle,
} from 'lucide-react';
import type { AppMode } from '@/lib/types';
import type { CompressionLevel, GlobalStyleSettings, MergePdfItem, NumberFormatType, PageRangeRule, PositionSettings, WatermarkSettings } from '@/lib/types';
import { getPdfJs } from '@/lib/pdfjs-worker';
import { PRESET_FONTS } from '@/lib/font-manager';
import { processPdfDocument } from '@/lib/pdf-processor';
import { mergePdfDocuments } from '@/lib/pdf-merger';
import { extractSelectedPages, splitByRanges, splitPdfAllPages } from '@/lib/pdf-splitter';
import { compressPdfDocument } from '@/lib/pdf-compressor';
import { applyWatermarkToPdf } from '@/lib/pdf-watermark';
import { takePendingFiles } from '@/lib/pending-files';
import { DeleteIcon, FolderFileIcon, PdfFileIcon } from '../page/FileIcons';
import styles from '../page/page.module.css';

type ToolInfo = {
  mode: AppMode;
  title: string;
  description: string;
  introduction: string;
  benefits: string[];
};

type OtherTool = Pick<ToolInfo, 'mode' | 'title'>;

type UploadedPdf = {
  id: string;
  name: string;
  size: number;
  pages: number | null;
  preview: string | null;
  previewWidth: number | null;
  previewHeight: number | null;
  bytes: ArrayBuffer;
};

type DeleteRequest = { type: 'all' } | { type: 'single'; file: UploadedPdf };

type ToolSettings = Record<string, string | boolean>;

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function inspectPdf(file: File, index: number, bytes: ArrayBuffer): Promise<UploadedPdf> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
  const doc = await loadingTask.promise;

  try {
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 0.8 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;

    return {
      id: `${file.name}-${file.lastModified}-${index}`,
      name: file.name,
      size: file.size,
      pages: doc.numPages,
      preview: canvas.toDataURL('image/jpeg', 0.82),
      previewWidth: canvas.width,
      previewHeight: canvas.height,
      bytes,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function parsePageRanges(input: string, totalPages: number): number[][] {
  const parts = input.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) throw new Error('Enter a page range, such as 1-3, 5');

  const ranges = parts.map((part) => {
    if (!/^\d+(?:\s*-\s*\d+)?$/.test(part)) throw new Error(`Page range “${part}” isn’t valid`);
    const [rawStart, rawEnd] = part.split('-').map((value) => Number(value.trim()));
    const start = rawStart;
    const end = rawEnd ?? rawStart;
    if (start < 1 || end < start || end > totalPages) {
      throw new Error(`Page range “${part}” must be between 1 and ${totalPages}`);
    }
    return [start, end];
  });

  return ranges;
}

export function FunctionPageContent({
  tool,
  otherTools,
}: {
  tool: ToolInfo;
  otherTools: OtherTool[];
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseFileButton = useRef<HTMLButtonElement>(null);
  const clearAllButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const dialogCancelButton = useRef<HTMLButtonElement>(null);
  const dialogReturnFocus = useRef<HTMLButtonElement | null>(null);
  const [files, setFiles] = useState<UploadedPdf[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedFileId, setDraggedFileId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [keepMetadata, setKeepMetadata] = useState(true);
  const [compressPdf, setCompressPdf] = useState(false);
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [settings, setSettings] = useState<ToolSettings>({
    numberPosition: 'bottom-center',
    numberFormat: 'arabic',
    numberRange: '',
    numberStart: '1',
    numberFont: 'sarabun',
    numberFontSize: '12',
    numberColor: '#1e293b',
    numberBold: false,
    skipFirstPage: false,
    headerText: '',
    footerText: '',
    splitMethod: 'range',
    splitRange: '',
    splitSeparateFiles: false,
    splitRotation: '0',
    compressionLevel: 'medium',
    watermarkText: 'SAMPLE',
    watermarkOpacity: '30',
    watermarkPattern: 'diagonal',
    watermarkScope: 'all',
    watermarkPages: '',
    watermarkColor: '#94a3b8',
    watermarkFontSize: '48',
    watermarkFont: 'sarabun',
    imageFormat: 'jpg',
    imageResolution: '150',
    imagePages: '',
    imageQuality: '92',
  });

  useEffect(() => {
    if (deleteRequest) dialogCancelButton.current?.focus();
  }, [deleteRequest]);

  const addFiles = async (incomingFiles: File[]) => {
    const pdfs = incomingFiles.filter(
      (file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
    );
    if (!pdfs.length) {
      setError('Choose a PDF file to see a preview');
      return;
    }

    setError('');
    setIsLoading(true);
    const loaded: UploadedPdf[] = [];

    for (const [index, file] of pdfs.entries()) {
      const id = `${file.name}-${file.lastModified}-${index + files.length}`;
      let bytes: ArrayBuffer;
      try {
        bytes = await file.arrayBuffer();
      } catch (cause) {
        console.error(`Could not read PDF ${file.name}:`, cause);
        setError(`Couldn’t read ${file.name}`);
        continue;
      }

      let pages: number | null = null;
      let preview: string | null = null;
      let previewWidth: number | null = null;
      let previewHeight: number | null = null;
      try {
        const document = await PDFDocument.load(bytes.slice(0), { ignoreEncryption: true });
        pages = document.getPageCount();
      } catch (cause) {
        console.warn(`Could not inspect PDF structure for ${file.name}:`, cause);
      }
      try {
        const inspected = await inspectPdf(file, index + files.length, bytes);
        pages ??= inspected.pages;
        preview = inspected.preview;
        previewWidth = inspected.previewWidth;
        previewHeight = inspected.previewHeight;
      } catch (cause) {
        console.warn(`Could not render PDF preview for ${file.name}:`, cause);
      }
      loaded.push({ id, name: file.name, size: file.size, pages, preview, previewWidth, previewHeight, bytes });
    }

    setFiles((current) => (tool.mode === 'merge' ? [...current, ...loaded] : loaded));
    setIsLoading(false);
  };

  // Load files that were dropped on the home page.
  const addFilesRef = useRef(addFiles);
  useEffect(() => {
    const pending = takePendingFiles();
    if (!pending.length) return;
    const incoming = tool.mode === 'merge' ? pending : pending.slice(0, 1);
    queueMicrotask(() => void addFilesRef.current(incoming));
  }, [tool.mode]);

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  };

  const cancelDelete = () => {
    setDeleteRequest(null);
    window.requestAnimationFrame(() => dialogReturnFocus.current?.focus());
  };

  const confirmDelete = () => {
    if (!deleteRequest) return;

    if (deleteRequest.type === 'all') {
      clearFiles();
      setDeleteRequest(null);
      window.requestAnimationFrame(() => chooseFileButton.current?.focus());
      return;
    }

    setFiles((current) => current.filter((file) => file.id !== deleteRequest.file.id));
    setDeleteRequest(null);
    window.requestAnimationFrame(() => {
      if (files.length === 1) chooseFileButton.current?.focus();
      else clearAllButton.current?.focus();
    });
  };

  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelDelete();
      return;
    }

    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const reorderFiles = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setFiles((current) => {
      const sourceIndex = current.findIndex((file) => file.id === sourceId);
      const targetIndex = current.findIndex((file) => file.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const next = [...current];
      const [movedFile] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, movedFile);
      return next;
    });
  };

  const moveFileByKeyboard = (id: string, direction: -1 | 1) => {
    setFiles((current) => {
      const sourceIndex = current.findIndex((file) => file.id === id);
      const targetIndex = sourceIndex + direction;
      if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      [next[sourceIndex], next[targetIndex]] = [next[targetIndex], next[sourceIndex]];
      return next;
    });
  };

  const clearFiles = () => {
    setFiles([]);
    setError('');
    setProgress(0);
  };

  const updateSetting = (key: string, value: string | boolean) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const handleProcess = async () => {
    if (!files.length || isLoading || isProcessing) return;
    setError('');
    setIsProcessing(true);
    setProgress(0);

    try {
      const primaryFile = files[0];
      const totalPages = primaryFile.pages ?? (await PDFDocument.load(primaryFile.bytes.slice(0), { ignoreEncryption: true })).getPageCount();
      const baseName = primaryFile.name.replace(/\.pdf$/i, '') || 'document';

      if (tool.mode === 'merge') {
        if (files.length < 2) throw new Error('Add at least 2 PDFs to merge');
        const items: MergePdfItem[] = await Promise.all(files.map(async (file) => {
          const document = await PDFDocument.load(file.bytes.slice(0), { ignoreEncryption: true });
          return {
            id: file.id,
            name: file.name,
            size: file.size,
            pageCount: document.getPageCount(),
            bytes: file.bytes,
          };
        }));
        const mergedBytes = await mergePdfDocuments(items);
        const mergedDoc = await PDFDocument.load(mergedBytes);
        if (keepMetadata) {
          const sourceDoc = await PDFDocument.load(primaryFile.bytes.slice(0), { ignoreEncryption: true });
          mergedDoc.setTitle(sourceDoc.getTitle() || baseName);
          if (sourceDoc.getAuthor()) mergedDoc.setAuthor(sourceDoc.getAuthor()!);
          if (sourceDoc.getSubject()) mergedDoc.setSubject(sourceDoc.getSubject()!);
          const keywords = sourceDoc.getKeywords();
          if (keywords) mergedDoc.setKeywords(keywords.split(/[ ,]+/).filter(Boolean));
        }
        let output = await mergedDoc.save({ useObjectStreams: true });
        if (compressPdf) {
          const compressed = await compressPdfDocument({
            pdfBytes: output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength) as ArrayBuffer,
            level: 'medium',
            onProgress: setProgress,
          });
          // Re-rendering pages can make text documents bigger; keep whichever is smaller.
          if (compressed.compressedBytes.byteLength < output.byteLength) output = compressed.compressedBytes;
        }
        downloadBlob(new Blob([output as BlobPart], { type: 'application/pdf' }), `${baseName}_merged.pdf`);
      } else if (tool.mode === 'numbering') {
        const ranges = String(settings.numberRange ?? '').trim()
          ? parsePageRanges(String(settings.numberRange), totalPages)
          : [[1, totalPages]];
        const format = String(settings.numberFormat) as NumberFormatType;
        const atTop = String(settings.numberPosition).startsWith('top');
        const alignRight = String(settings.numberPosition).endsWith('right');
        const alignLeft = String(settings.numberPosition).endsWith('left');
        const numberSlot = `${atTop ? 'header' : 'footer'}${alignRight ? 'Right' : alignLeft ? 'Left' : 'Center'}` as
          | 'headerRight' | 'headerCenter' | 'headerLeft' | 'footerRight' | 'footerCenter' | 'footerLeft';
        const startNumber = Math.max(1, Number(settings.numberStart) || 1);
        const headerText = String(settings.headerText).trim();
        const footerText = String(settings.footerText).trim();
        const rules: PageRangeRule[] = ranges.map(([startPage, endPage], index) => ({
          id: `range-${index}`,
          title: `Pages ${startPage}-${endPage}`,
          enabled: true,
          startPage,
          endPage,
          pageNumberingMode: startNumber === 1 ? 'continuous' : 'custom_start',
          customStartNumber: startNumber,
          numberFormat: format,
          headerLeft: numberSlot === 'headerLeft' ? '{page}' : '',
          headerCenter: [headerText, numberSlot === 'headerCenter' ? '{page}' : ''].filter(Boolean).join(' '),
          headerRight: numberSlot === 'headerRight' ? '{page}' : '',
          footerLeft: numberSlot === 'footerLeft' ? '{page}' : '',
          footerCenter: [numberSlot === 'footerCenter' ? '{page}' : '', footerText].filter(Boolean).join(' '),
          footerRight: numberSlot === 'footerRight' ? '{page}' : '',
        }));
        const positions: PositionSettings = {
          topMargin: 35, bottomMargin: 35, leftMargin: 45, rightMargin: 45,
          headerYOffset: 0, footerYOffset: 0, showDividers: false, dividerColor: '#cbd5e1', dividerWidth: 0.75,
          headerBgEnabled: false, headerBgColor: '#f1f5f9', headerBgHeight: 45, headerBgOpacity: 1, headerBgFullWidth: true,
          footerBgEnabled: false, footerBgColor: '#f1f5f9', footerBgHeight: 45, footerBgOpacity: 1, footerBgFullWidth: true,
        };
        const styles: GlobalStyleSettings = {
          fontId: String(settings.numberFont),
          fontSize: Number(settings.numberFontSize) || 12,
          textColor: String(settings.numberColor),
          opacity: 1,
          bold: settings.numberBold === true,
          skipFirstPage: settings.skipFirstPage === true,
          excludedPages: '',
        };
        const output = await processPdfDocument({
          pdfBytes: primaryFile.bytes,
          rules,
          positions,
          styles,
          fontsMap: new Map(PRESET_FONTS.map((font) => [font.id, font])),
        });
        downloadBlob(new Blob([output as BlobPart], { type: 'application/pdf' }), `${baseName}_numbered.pdf`);
      } else if (tool.mode === 'split') {
        const method = String(settings.splitMethod);
        const rotation = Number(settings.splitRotation) || 0;
        const rotations = new Map(Array.from({ length: totalPages }, (_, index) => [index + 1, rotation]));
        let output: Blob;
        if (method === 'all') {
          output = await splitPdfAllPages(primaryFile.bytes, primaryFile.name, rotations);
        } else {
          const pages = parsePageRanges(String(settings.splitRange), totalPages);
          if (method === 'range') {
            output = await splitByRanges(primaryFile.bytes, String(settings.splitRange), primaryFile.name, rotations);
          } else {
            const selected = pages.flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, index) => start + index));
            const result = await extractSelectedPages(
              primaryFile.bytes,
              selected,
              settings.splitSeparateFiles === true,
              primaryFile.name,
              rotations,
            );
            output = result.blob;
            downloadBlob(output, result.downloadName);
            return;
          }
        }
        downloadBlob(output, `${baseName}_split_pages.zip`);
      } else if (tool.mode === 'compress') {
        const levelMap: Record<string, CompressionLevel> = { quality: 'basic', medium: 'medium', small: 'small' };
        const result = await compressPdfDocument({
          pdfBytes: primaryFile.bytes,
          level: levelMap[String(settings.compressionLevel)] ?? 'medium',
          onProgress: setProgress,
        });
        if (result.compressedSize >= result.originalSize) {
          throw new Error(`Compressing didn’t make this file smaller (${formatBytes(result.originalSize)} to ${formatBytes(result.compressedSize)}), so nothing was downloaded. Keep using the original.`);
        }
        downloadBlob(new Blob([result.compressedBytes as BlobPart], { type: 'application/pdf' }), `${baseName}_compressed.pdf`);
      } else if (tool.mode === 'watermark') {
        const watermark: WatermarkSettings = {
          text: String(settings.watermarkText).trim(),
          pattern: String(settings.watermarkPattern) as WatermarkSettings['pattern'],
          fontSize: Number(settings.watermarkFontSize) || 48,
          opacity: Number(settings.watermarkOpacity) / 100,
          color: String(settings.watermarkColor),
          fontId: String(settings.watermarkFont),
          scope: String(settings.watermarkScope) as WatermarkSettings['scope'],
          customPages: String(settings.watermarkPages),
          angle: -45,
        };
        if (!watermark.text) throw new Error('Enter watermark text before you start');
        if (watermark.scope === 'custom') parsePageRanges(watermark.customPages, totalPages);
        const output = await applyWatermarkToPdf({
          pdfBytes: primaryFile.bytes,
          watermark,
          fontsMap: new Map(PRESET_FONTS.map((font) => [font.id, font])),
        });
        downloadBlob(new Blob([output as BlobPart], { type: 'application/pdf' }), `${baseName}_watermarked.pdf`);
      } else if (tool.mode === 'pdf2jpg') {
        const pdfjs = await getPdfJs();
        const document = await pdfjs.getDocument({ data: new Uint8Array(primaryFile.bytes.slice(0)) }).promise;
        const zip = new JSZip();
        const format = String(settings.imageFormat) === 'png' ? 'png' : 'jpeg';
        const extension = format === 'png' ? 'png' : 'jpg';
        const scale = Number(settings.imageResolution) / 72;
        const imagePages = String(settings.imagePages).trim()
          ? parsePageRanges(String(settings.imagePages), document.numPages).flatMap(([start, end]) => Array.from({ length: end - start + 1 }, (_, index) => start + index))
          : Array.from({ length: document.numPages }, (_, index) => index + 1);
        for (const [pageIndex, pageNumber] of imagePages.entries()) {
          const page = await document.getPage(pageNumber);
          const viewport = page.getViewport({ scale });
          const canvas = window.document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          const quality = Math.min(1, Math.max(0.1, Number(settings.imageQuality) / 100));
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, `image/${format}`, quality));
          if (!blob) throw new Error(`Couldn’t convert page ${pageNumber}`);
          zip.file(`${baseName}_page_${String(pageNumber).padStart(String(document.numPages).length, '0')}.${extension}`, blob);
          setProgress(Math.round(((pageIndex + 1) / imagePages.length) * 100));
        }
        const output = await zip.generateAsync({ type: 'blob' });
        downloadBlob(output, `${baseName}_images.zip`);
      }
    } catch (cause) {
      console.error(`Failed to process ${tool.mode} PDF:`, cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const totalPages = files.reduce((total, file) => total + (file.pages ?? 0), 0);
  const unknownPageCount = files.filter((file) => file.pages === null).length;
  const totalSize = files.reduce((total, file) => total + file.size, 0);
  const isMerge = tool.mode === 'merge';
  const pageSummary = unknownPageCount
    ? `${plural(totalPages, 'page')} · page count unknown for ${plural(unknownPageCount, 'file')}`
    : plural(totalPages, 'page');
  const fileSummary = `${plural(files.length, 'file')} · ${pageSummary} · ${formatBytes(totalSize)}`;
  const canProcess = files.length > 0
    && files.every((file) => file.bytes.byteLength > 0)
    && !isLoading
    && !isProcessing
    && (tool.mode !== 'merge' || files.length > 1)
    && (tool.mode !== 'watermark' || (Boolean(String(settings.watermarkText).trim())
      && (settings.watermarkScope !== 'custom' || Boolean(String(settings.watermarkPages).trim()))))
    && (tool.mode !== 'split' || settings.splitMethod === 'all' || Boolean(String(settings.splitRange).trim()));

  return (
    <div className={styles.functionContent}>
      <div inert={deleteRequest !== null}>
      <header className={styles.functionHeading}>
        <h1 className={styles.functionTitle}>{tool.title}</h1>
        <p className={styles.functionDescription}>{tool.description}</p>
      </header>

      {!files.length ? (
        <section
          className={`${styles.filePanel} ${isDragging ? styles.filePanelDragging : ''}`}
          aria-label="File upload area"
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsDragging(false);
            }
          }}
          onDrop={handleDrop}
        >
          <input
            ref={fileInput}
            className={styles.uploadInput}
            type="file"
            accept="application/pdf,.pdf"
            multiple={isMerge}
            onChange={handleFileInput}
            aria-label="Choose PDF files"
          />
          <div className={styles.dropZone}>
            <span className={styles.dropIcon} aria-hidden="true">
              {isLoading ? <LoaderCircle size={24} className={styles.loadingIcon} /> : <PdfFileIcon size={26} />}
            </span>
            <button
              ref={chooseFileButton}
              type="button"
              className={styles.chooseFilesButton}
              disabled={isLoading}
              onClick={() => fileInput.current?.click()}
            >
              <FolderFileIcon size={18} />
              {isLoading ? 'Loading files...' : 'Choose PDF file'}
            </button>
            <p className={styles.dropHint}>or drag and drop a PDF here</p>
          </div>
          <p className={styles.fileNote}>Up to 100 MB per file</p>
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
        </section>
      ) : (
        <section className={styles.uploadedWorkspace} aria-label="Manage PDF files">
          <div className={styles.uploadedFilesPanel}>
            <div className={styles.uploadedPanelHeader}>
              <div className={styles.uploadedPanelHeading}>
                <h2 className={styles.uploadedPanelTitle}>
                  {isMerge ? 'Files to merge' : 'PDF file'} <span>({files.length})</span>
                </h2>
              </div>
              <div className={styles.uploadedPanelActions}>
                <button
                  type="button"
                  className={styles.secondaryAction}
                  onClick={() => fileInput.current?.click()}
                  disabled={isLoading}
                  aria-label="Add files"
                >
                  <FilePlus2 size={16} aria-hidden="true" />
                  <span className={styles.actionTooltip} aria-hidden="true">Add files</span>
                </button>
                <button
                  ref={clearAllButton}
                  type="button"
                  className={styles.clearAction}
                  onClick={(event) => {
                    dialogReturnFocus.current = event.currentTarget;
                    setDeleteRequest({ type: 'all' });
                  }}
                  aria-label="Clear all"
                >
                  <DeleteIcon size={16} />
                  <span className={styles.actionTooltip} aria-hidden="true">Clear all</span>
                </button>
              </div>
            </div>

            <input
              ref={fileInput}
              className={styles.uploadInput}
              type="file"
              accept="application/pdf,.pdf"
              multiple={isMerge}
              onChange={handleFileInput}
              aria-label="Add PDF files"
            />

            <div className={styles.uploadedFileGrid}>
              {files.map((file, index) => (
                <article
                  className={`${styles.uploadedFileCard} ${draggedFileId === file.id ? styles.uploadedFileCardDragging : ''} ${dropTargetId === file.id ? styles.uploadedFileCardDropTarget : ''}`}
                  key={file.id}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropTargetId(file.id);
                  }}
                  onDragLeave={() => setDropTargetId((current) => current === file.id ? null : current)}
                  onDrop={(event) => {
                    event.preventDefault();
                    const sourceId = event.dataTransfer.getData('text/plain') || draggedFileId;
                    if (sourceId) reorderFiles(sourceId, file.id);
                    setDraggedFileId(null);
                    setDropTargetId(null);
                  }}
                >
                  <button
                    type="button"
                    className={styles.dragHandle}
                    draggable
                    aria-label={`Drag to reorder ${file.name}, or use the up and down arrow keys`}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowUp') {
                        event.preventDefault();
                        moveFileByKeyboard(file.id, -1);
                      } else if (event.key === 'ArrowDown') {
                        event.preventDefault();
                        moveFileByKeyboard(file.id, 1);
                      }
                    }}
                    onDragStart={(event) => {
                      setDraggedFileId(file.id);
                      setDropTargetId(null);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', file.id);
                    }}
                    onDragEnd={() => {
                      setDraggedFileId(null);
                      setDropTargetId(null);
                    }}
                  >
                    <GripVertical size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.removeFileButton}
                    onClick={(event) => {
                      dialogReturnFocus.current = event.currentTarget;
                      setDeleteRequest({ type: 'single', file });
                    }}
                    aria-label={`Remove ${file.name}`}
                  >
                    <DeleteIcon size={16} />
                  </button>
                  <div className={styles.pdfPreviewFrame}>
                    {file.preview ? (
                      <Image
                        src={file.preview}
                        alt={`First page of ${file.name}`}
                        width={file.previewWidth ?? 1}
                        height={file.previewHeight ?? 1}
                        sizes="(max-width: 760px) 100vw, 15rem"
                        unoptimized
                      />
                    ) : (
                      <div className={styles.pdfPreviewUnavailable}>
                        <PdfFileIcon size={28} />
                        <span>No preview</span>
                      </div>
                    )}
                  </div>
                  <div className={styles.uploadedFileInfo}>
                    <span className={styles.fileOrder} aria-label={`Position ${index + 1}`}>
                      {index + 1}
                    </span>
                    <div className={styles.uploadedFileText}>
                      <p className={styles.uploadedFileName} title={file.name}>{file.name}</p>
                      <p className={styles.uploadedFileMeta}>
                        {formatBytes(file.size)} · {file.pages === null ? 'Page count unavailable' : plural(file.pages, 'page')}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
              {isLoading && (
                <div className={styles.loadingFileCard} role="status">
                  <LoaderCircle size={20} className={styles.loadingIcon} />
                  Creating preview...
                </div>
              )}
            </div>
            {error && <p className={styles.uploadError} role="alert">{error}</p>}
          </div>

          <aside className={styles.settingsPanel} aria-label={`${tool.title} settings`}>
            <div className={styles.settingsPanelInner}>
              <h2 className={styles.settingsTitle}>{tool.title} settings</h2>
              <p className={styles.settingsSummary}>{fileSummary}</p>

              {isMerge ? (
                <div className={styles.settingsOptions}>
                  <label className={styles.settingsToggle}>
                    <input
                      type="checkbox"
                      checked={compressPdf}
                      onChange={(event) => setCompressPdf(event.target.checked)}
                    />
                    <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
                    <span className={styles.settingsOptionCopy}>
                      <strong>Compress PDF</strong>
                      <small>Reduce file size while keeping image quality</small>
                    </span>
                  </label>
                  <label className={styles.settingsToggle}>
                    <input
                      type="checkbox"
                      checked={keepMetadata}
                      onChange={(event) => setKeepMetadata(event.target.checked)}
                    />
                    <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
                    <span className={styles.settingsOptionCopy}>
                      <strong>Keep document info</strong>
                      <small>Use the title, author, and keywords from the first file</small>
                    </span>
                  </label>
                </div>
              ) : (
                <ModeSettings mode={tool.mode} settings={settings} onChange={updateSetting} />
              )}

            </div>
            <button type="button" className={styles.processButton} disabled={!canProcess} onClick={() => void handleProcess()}>
              {isProcessing ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" /> : <FileText size={17} aria-hidden="true" />}
              {isProcessing
                ? `Processing ${progress ? `${progress}%` : ''}`.trim()
                : isMerge ? `Merge ${plural(files.length, 'file')}` : tool.title}
            </button>
          </aside>
        </section>
      )}

      {!files.length && (
        <section className={styles.functionDetails}>
          <p className={styles.functionIntroduction}>{tool.introduction}</p>
          <ul className={styles.benefitList}>
            {tool.benefits.map((benefit) => (
              <li key={benefit}>
                <span className={styles.benefitIcon} aria-hidden="true">
                  <span className={styles.benefitCheck}><Check size={11} strokeWidth={2.5} /></span>
                </span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!files.length && (
        <nav className={styles.otherTools} aria-label="Other tools">
          <span>Other tools:</span>
          {otherTools.map(({ mode, title }) => (
            <Link href={{ pathname: '/page-function', query: { mode } }} key={mode}>
              {title}
            </Link>
          ))}
        </nav>
      )}
      </div>

      {deleteRequest && (
        <div
          className={styles.deleteModalBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) cancelDelete();
          }}
        >
          <div
            ref={dialog}
            className={styles.deleteModal}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            aria-describedby="delete-modal-description"
            onKeyDown={handleDialogKeyDown}
          >
            <div className={styles.deleteModalMessage}>
              <h2 id="delete-modal-title">
                {deleteRequest.type === 'all'
                  ? `Remove all ${plural(files.length, 'PDF')}?`
                  : 'Remove this file from the list?'}
              </h2>
              <p id="delete-modal-description">
                {deleteRequest.type === 'all'
                  ? 'You’ll need to add them again. The files stay on your device, so nothing is lost.'
                  : `“${deleteRequest.file.name}” will be removed from the list. The original stays on your device.`}
              </p>
            </div>
            <div className={styles.deleteModalActions}>
              <button
                ref={dialogCancelButton}
                type="button"
                className={styles.deleteCancelButton}
                onClick={cancelDelete}
              >
                Cancel
              </button>
              <button type="button" className={styles.deleteConfirmButton} onClick={confirmDelete}>
                {deleteRequest.type === 'all' ? 'Remove all' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ModeSettings({
  mode,
  settings,
  onChange,
}: {
  mode: AppMode;
  settings: ToolSettings;
  onChange: (key: string, value: string | boolean) => void;
}) {
  if (mode === 'numbering') {
    return (
      <div className={`${styles.modeSettings} ${styles.groupedSettings}`}>
        <fieldset className={styles.settingsGroup}>
          <legend>Page numbers</legend>
          <DropdownField
            label="Page number position"
            value={String(settings.numberPosition)}
            onChange={(value) => onChange('numberPosition', value)}
            options={[
              { value: 'bottom-center', label: 'Bottom center' },
              { value: 'bottom-left', label: 'Bottom left' },
              { value: 'bottom-right', label: 'Bottom right' },
              { value: 'top-center', label: 'Top center' },
              { value: 'top-left', label: 'Top left' },
              { value: 'top-right', label: 'Top right' },
            ]}
          />
          <div className={styles.settingsPair}>
            <DropdownField
              label="Format"
              value={String(settings.numberFormat)}
              onChange={(value) => onChange('numberFormat', value)}
              options={[
                { value: 'arabic', label: '1, 2, 3…' },
                { value: 'thai', label: '๑, ๒, ๓…' },
                { value: 'roman_lower', label: 'i, ii, iii…' },
                { value: 'roman_upper', label: 'I, II, III…' },
                { value: 'letter', label: 'A, B, C…' },
              ]}
            />
            <label className={styles.settingField}>Start at<input type="number" min="1" value={String(settings.numberStart)} onChange={(event) => onChange('numberStart', event.target.value)} /></label>
          </div>
          <label className={styles.settingField}>Page range<input type="text" placeholder="Blank for all, or 1-5, 8" value={String(settings.numberRange)} onChange={(event) => onChange('numberRange', event.target.value)} /></label>
          <label className={styles.settingsToggle}>
            <input type="checkbox" checked={settings.skipFirstPage === true} onChange={(event) => onChange('skipFirstPage', event.target.checked)} />
            <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
            <span className={styles.settingsOptionCopy}><strong>Skip first page</strong></span>
          </label>
        </fieldset>
        <fieldset className={styles.settingsGroup}>
          <legend>Text style</legend>
          <div className={styles.settingsPair}>
            <DropdownField
              label="Font"
              value={String(settings.numberFont)}
              onChange={(value) => onChange('numberFont', value)}
              options={[
                { value: 'sarabun', label: 'Sarabun' },
                { value: 'prompt', label: 'Prompt' },
                { value: 'kanit', label: 'Kanit' },
              ]}
            />
            <label className={styles.settingField}>Size<input type="number" min="6" max="72" value={String(settings.numberFontSize)} onChange={(event) => onChange('numberFontSize', event.target.value)} /></label>
          </div>
          <ColorField label="Text color" value={String(settings.numberColor)} onChange={(value) => onChange('numberColor', value)} />
        </fieldset>
        <fieldset className={styles.settingsGroup}>
          <legend>Header and footer</legend>
          <label className={styles.settingField}>Header<input type="text" placeholder="e.g. Course materials" value={String(settings.headerText)} onChange={(event) => onChange('headerText', event.target.value)} /></label>
          <label className={styles.settingField}>Footer<input type="text" placeholder="Use {page} for page number" value={String(settings.footerText)} onChange={(event) => onChange('footerText', event.target.value)} /></label>
        </fieldset>
      </div>
    );
  }

  if (mode === 'split') {
    return (
      <div className={styles.modeSettings}>
        <DropdownField
          label="Split method"
          value={String(settings.splitMethod)}
          onChange={(value) => onChange('splitMethod', value)}
          options={[
            { value: 'range', label: 'By page ranges' },
            { value: 'all', label: 'Every page' },
            { value: 'select', label: 'Select pages' },
          ]}
        />
        {settings.splitMethod !== 'all' && (
          <label className={styles.settingField}>Page range<input type="text" placeholder="e.g. 1-3, 4-8" value={String(settings.splitRange)} onChange={(event) => onChange('splitRange', event.target.value)} /></label>
        )}
        {settings.splitMethod === 'select' && (
          <label className={styles.settingsToggle}>
            <input type="checkbox" checked={settings.splitSeparateFiles === true} onChange={(event) => onChange('splitSeparateFiles', event.target.checked)} />
            <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
            <span className={styles.settingsOptionCopy}><strong>One file per page</strong></span>
          </label>
        )}
        <DropdownField
          label="Rotate pages"
          value={String(settings.splitRotation)}
          onChange={(value) => onChange('splitRotation', value)}
          options={[
            { value: '0', label: 'No rotation' },
            { value: '90', label: '90° clockwise' },
            { value: '180', label: '180°' },
            { value: '270', label: '90° counterclockwise' },
          ]}
        />
      </div>
    );
  }

  if (mode === 'compress') {
    return (
      <div className={styles.modeSettings}>
        <DropdownField
          label="Compression level"
          value={String(settings.compressionLevel)}
          onChange={(value) => onChange('compressionLevel', value)}
          options={[
            { value: 'medium', label: 'Balanced · Recommended' },
            { value: 'quality', label: 'High quality' },
            { value: 'small', label: 'Smallest file' },
          ]}
        />
        <p className={styles.settingsHelp}>Choose the balance between file size and sharpness</p>
      </div>
    );
  }

  if (mode === 'watermark') {
    return (
      <div className={styles.modeSettings}>
        <label className={styles.settingField}>Watermark text<input type="text" value={String(settings.watermarkText)} onChange={(event) => onChange('watermarkText', event.target.value)} /></label>
        <label className={styles.settingField}>Opacity<input type="range" min="10" max="100" value={String(settings.watermarkOpacity)} onChange={(event) => onChange('watermarkOpacity', event.target.value)} /></label>
        <DropdownField
          label="Position"
          value={String(settings.watermarkPattern)}
          onChange={(value) => onChange('watermarkPattern', value)}
          options={[
            { value: 'diagonal', label: 'Diagonal' },
            { value: 'horizontal', label: 'Center' },
            { value: 'grid', label: 'Tiled' },
          ]}
        />
        <DropdownField
          label="Pages to watermark"
          value={String(settings.watermarkScope)}
          onChange={(value) => onChange('watermarkScope', value)}
          options={[
            { value: 'all', label: 'All pages' },
            { value: 'odd', label: 'Odd pages' },
            { value: 'even', label: 'Even pages' },
            { value: 'custom', label: 'Custom range' },
          ]}
        />
        {settings.watermarkScope === 'custom' && (
          <label className={styles.settingField}>Page range<input type="text" placeholder="e.g. 1-5, 8" value={String(settings.watermarkPages)} onChange={(event) => onChange('watermarkPages', event.target.value)} /></label>
        )}
        <label className={styles.settingField}>Watermark size<input type="number" min="8" max="180" value={String(settings.watermarkFontSize)} onChange={(event) => onChange('watermarkFontSize', event.target.value)} /></label>
        <ColorField label="Watermark color" value={String(settings.watermarkColor)} onChange={(value) => onChange('watermarkColor', value)} />
        <DropdownField
          label="Watermark font"
          value={String(settings.watermarkFont)}
          onChange={(value) => onChange('watermarkFont', value)}
          options={[
            { value: 'sarabun', label: 'Sarabun' },
            { value: 'prompt', label: 'Prompt' },
            { value: 'kanit', label: 'Kanit' },
          ]}
        />
      </div>
    );
  }

  if (mode === 'pdf2jpg') {
    return (
      <div className={styles.modeSettings}>
        <DropdownField
          label="File format"
          value={String(settings.imageFormat)}
          onChange={(value) => onChange('imageFormat', value)}
          options={[{ value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }]}
        />
        <DropdownField
          label="Resolution"
          value={String(settings.imageResolution)}
          onChange={(value) => onChange('imageResolution', value)}
          options={[
            { value: '150', label: 'Standard · 150 DPI' },
            { value: '300', label: 'Sharp · 300 DPI' },
            { value: '72', label: 'Small file · 72 DPI' },
          ]}
        />
        <label className={styles.settingField}>Pages to convert<input type="text" placeholder="Blank for all, or 1-3, 5" value={String(settings.imagePages)} onChange={(event) => onChange('imagePages', event.target.value)} /></label>
        {settings.imageFormat === 'jpg' && (
          <label className={styles.settingField}>JPG quality<input type="range" min="40" max="100" value={String(settings.imageQuality)} onChange={(event) => onChange('imageQuality', event.target.value)} /></label>
        )}
      </div>
    );
  }

  return null;
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.settingField}>
      {label}
      <span className={styles.colorControl}>
        <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
        <span className={styles.colorValue} aria-hidden="true">{value.toUpperCase()}</span>
      </span>
    </label>
  );
}

type DropdownChoice = { value: string; label: string };

export function DropdownField({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: DropdownChoice[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    const currentIndex = items.indexOf(event.currentTarget);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % items.length;
    if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + items.length) % items.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = items.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex]?.focus();
    }
  };

  const chooseOption = (option: DropdownChoice) => {
    onChange(option.value);
    setIsOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <div className={`${styles.settingField} ${styles.dropdownField}`} ref={rootRef}>
      <span className={styles.settingFieldLabel} id={`${id}-label`}>{label}</span>
      <button
        ref={triggerRef}
        type="button"
        className={styles.dropdownTrigger}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={`${id}-menu`}
        onClick={() => setIsOpen((current) => !current)}
        onKeyDown={(event) => {
          if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <span id={`${id}-value`}>{selectedOption.label}</span>
        <ChevronDown size={16} aria-hidden="true" className={isOpen ? styles.dropdownChevronOpen : ''} />
      </button>
      {isOpen && (
        <div ref={menuRef} id={`${id}-menu`} className={styles.dropdownMenu} role="menu" aria-labelledby={`${id}-label`}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              className={styles.dropdownOption}
              onClick={() => chooseOption(option)}
              onKeyDown={handleMenuKeyDown}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={16} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
