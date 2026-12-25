'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { FilePlus2, FileText, GripVertical, LoaderCircle } from 'lucide-react';
import { downloadBlob, formatBytes } from '@/lib/download';
import { getPdfJs } from '@/lib/pdfjs-worker';
import { takePendingFiles } from '@/lib/pending-files';
import { DeleteIcon, PdfFileIcon } from '../page/FileIcons';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, type EditorProps } from './editorParts';
import styles from '../page/page.module.css';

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

let nextFileId = 0;

// Never throws: a file we can't read still gets a card, without a preview.
async function inspectPdf(file: File, bytes: ArrayBuffer): Promise<UploadedPdf> {
  const result: UploadedPdf = {
    id: `pdf-${nextFileId++}`,
    name: file.name,
    size: file.size,
    pages: null,
    preview: null,
    previewWidth: null,
    previewHeight: null,
    bytes,
  };

  try {
    const pdfjs = await getPdfJs();
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
    try {
      const doc = await loadingTask.promise;
      result.pages = doc.numPages;
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 0.8 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      result.preview = canvas.toDataURL('image/jpeg', 0.82);
      result.previewWidth = canvas.width;
      result.previewHeight = canvas.height;
    } finally {
      await loadingTask.destroy();
    }
  } catch (cause) {
    console.warn(`Could not render PDF preview for ${file.name}:`, cause);
  }

  return result;
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function MergeContent({ tool, otherTools }: EditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<UploadedPdf[]>([]);
  // The file the dialog asks about; null means all of them.
  const [removing, setRemoving] = useState<UploadedPdf | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [draggedFileId, setDraggedFileId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [keepMetadata, setKeepMetadata] = useState(true);
  const [compressPdf, setCompressPdf] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloaded, setDownloaded] = useState('');

  const addFiles = async (incomingFiles: File[]) => {
    if (!incomingFiles.length || isLoading || isProcessing) return;
    const pdfs = incomingFiles.filter(
      (file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
    );
    if (!pdfs.length) {
      setError('Choose a PDF file to see a preview');
      return;
    }

    setError('');
    setDownloaded('');
    setIsLoading(true);

    // Each card appears as soon as it's ready.
    for (const file of pdfs) {
      let bytes: ArrayBuffer;
      try {
        bytes = await file.arrayBuffer();
      } catch (cause) {
        console.error(`Could not read PDF ${file.name}:`, cause);
        setError(`Couldn’t read ${file.name}`);
        continue;
      }
      const loaded = await inspectPdf(file, bytes);
      setFiles((current) => [...current, loaded]);
    }

    setIsLoading(false);
  };

  useWindowFileDrop((dropped) => void addFiles(dropped));

  // Load files that were dropped on the home page.
  const addFilesRef = useRef(addFiles);
  useEffect(() => {
    const pending = takePendingFiles();
    if (pending.length) queueMicrotask(() => void addFilesRef.current(pending));
  }, []);

  const reorderFiles = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setDownloaded('');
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
    setDownloaded('');
    setFiles((current) => {
      const sourceIndex = current.findIndex((file) => file.id === id);
      const targetIndex = sourceIndex + direction;
      if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      [next[sourceIndex], next[targetIndex]] = [next[targetIndex], next[sourceIndex]];
      return next;
    });
  };

  const askToRemove = (file: UploadedPdf | null) => {
    setRemoving(file);
    removeDialog.current?.showModal();
  };

  const remove = () => {
    setFiles((current) => (removing ? current.filter((file) => file.id !== removing.id) : []));
    setError('');
    setDownloaded('');
  };

  const handleMerge = async () => {
    if (files.length < 2 || isLoading || isProcessing) return;
    setError('');
    setDownloaded('');
    setProgress(0);
    setIsProcessing(true);
    try {
      const baseName = files[0].name.replace(/\.pdf$/i, '') || 'document';
      const { mergePdfDocuments } = await import('@/lib/pdf-merger');
      let output = await mergePdfDocuments(files, keepMetadata ? baseName : undefined);
      if (compressPdf) {
        const { compressPdfDocument } = await import('@/lib/pdf-compressor');
        const compressed = await compressPdfDocument({
          pdfBytes: output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength) as ArrayBuffer,
          level: 'medium',
          onProgress: setProgress,
        });
        // Re-rendering pages can make text documents bigger; keep whichever is smaller.
        if (compressed.compressedBytes.byteLength < output.byteLength) output = compressed.compressedBytes;
      }
      const fileName = `${baseName}_merged.pdf`;
      downloadBlob(new Blob([output as BlobPart], { type: 'application/pdf' }), fileName);
      setDownloaded(fileName);
    } catch (cause) {
      console.error('Failed to merge PDFs:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const totalPages = files.reduce((total, file) => total + (file.pages ?? 0), 0);
  const unknownPageCount = files.filter((file) => file.pages === null).length;
  const totalSize = files.reduce((total, file) => total + file.size, 0);
  const pageSummary = unknownPageCount
    ? `${plural(totalPages, 'page')} · page count unknown for ${plural(unknownPageCount, 'file')}`
    : plural(totalPages, 'page');
  const fileSummary = `${plural(files.length, 'file')} · ${pageSummary} · ${formatBytes(totalSize)}`;
  const canMerge = files.length > 1 && files.every((file) => file.bytes.byteLength > 0) && !isLoading;

  return (
    <>
      <input
        ref={fileInput}
        className={styles.uploadInput}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        aria-label="Choose PDF files"
        onChange={(event) => {
          void addFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />

      {!files.length ? (
        <UploadScreen
          tool={tool}
          otherTools={otherTools}
          multiple
          isLoading={isLoading}
          error={error}
          onChoose={() => fileInput.current?.click()}
          onFiles={(dropped) => void addFiles(dropped)}
        />
      ) : (
        <EditorShell
          back={<BackButton label="Remove all files" disabled={isLoading || isProcessing} onClick={() => askToRemove(null)} />}
          heading="Files to merge"
          meta={fileSummary}
          canvas={
            <div className={styles.gridView}>
            <div className={styles.uploadedFileGrid}>
              {files.map((file, index) => (
                <article
                  className={`${styles.uploadedFileCard} ${draggedFileId === file.id ? styles.uploadedFileCardDragging : ''} ${dropTargetId === file.id ? styles.uploadedFileCardDropTarget : ''}`}
                  key={file.id}
                  onDragOver={(event) => {
                    if (event.dataTransfer.types.includes('Files')) return;
                    event.preventDefault();
                    setDropTargetId(file.id);
                  }}
                  onDragLeave={() => setDropTargetId((current) => current === file.id ? null : current)}
                  onDrop={(event) => {
                    if (event.dataTransfer.types.includes('Files')) return;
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
                    onClick={() => askToRemove(file)}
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
            </div>
          }
          drawerTitle="Merge settings"
          summary={fileSummary}
          notice={error || (files.length < 2 ? 'Add at least 2 PDFs to merge.' : '') || (downloaded && `Downloaded ${downloaded}`)}
          isError={Boolean(error)}
          actions={
            <ProcessButton busy={isProcessing} progress={progress} disabled={!canMerge} icon={<FileText size={17} aria-hidden="true" />} onClick={() => void handleMerge()}>
              Merge {plural(files.length, 'file')}
            </ProcessButton>
          }
        >
          <div className={styles.settingsOptions}>
            <label className={styles.settingsToggle}>
              <input
                type="checkbox"
                checked={compressPdf}
                onChange={(event) => {
                  setCompressPdf(event.target.checked);
                  setDownloaded('');
                }}
              />
              <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
              <span className={styles.settingsOptionCopy}>
                <strong>Compress PDF</strong>
                <small>Smaller file, but its text can no longer be selected</small>
              </span>
            </label>
            <label className={styles.settingsToggle}>
              <input
                type="checkbox"
                checked={keepMetadata}
                onChange={(event) => {
                  setKeepMetadata(event.target.checked);
                  setDownloaded('');
                }}
              />
              <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
              <span className={styles.settingsOptionCopy}>
                <strong>Keep document info</strong>
                <small>Use the title, author, and keywords from the first file</small>
              </span>
            </label>
          </div>
          <div className={styles.splitPresets}>
            <button type="button" className={styles.smallButton} disabled={isLoading || isProcessing} onClick={() => fileInput.current?.click()}>
              <FilePlus2 size={15} aria-hidden="true" />
              Add files
            </button>
          </div>
        </EditorShell>
      )}

      <ConfirmDialog
        dialogRef={removeDialog}
        title={removing ? 'Remove this file from the list?' : `Remove all ${plural(files.length, 'PDF')}?`}
        message={removing
          ? `“${removing.name}” will be removed from the list. The original stays on your device.`
          : 'You’ll need to add them again. The files stay on your device, so nothing is lost.'}
        confirmLabel={removing ? 'Remove' : 'Remove all'}
        onConfirm={remove}
      />
    </>
  );
}
