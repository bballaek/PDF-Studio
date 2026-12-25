'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode, type RefObject } from 'react';
import { ArrowLeft, Download, LoaderCircle } from 'lucide-react';
import type { AppMode } from '@/lib/types';
import { getPdfJs } from '@/lib/pdfjs-worker';
import { takePendingFiles } from '@/lib/pending-files';
import { FolderFileIcon } from '../page/FileIcons';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { ToolArt } from '../page/HeroArt';
import styles from '../page/page.module.css';

export type EditorProps = {
  tool: { mode: AppMode; title: string; description: string };
  otherTools: { mode: AppMode; title: string }[];
};

// What a full-screen tool shows before a file is chosen.
export function UploadScreen({ tool, otherTools, isLoading = false, error, onChoose, onFiles, kind = 'PDF', multiple = false }: EditorProps & {
  isLoading?: boolean;
  kind?: 'PDF' | 'Word' | 'image';
  multiple?: boolean;
  error: string;
  onChoose: () => void;
  onFiles: (files: File[]) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const choose = kind === 'image' ? 'Choose image' : `Choose ${kind} file${multiple ? 's' : ''}`;
  const dropped = kind === 'image' ? 'a PNG, JPG or WebP' : kind === 'Word' ? 'a .docx file' : multiple ? 'PDFs' : 'a PDF';
  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    onFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <div
      className={`${styles.uploadScreen} ${isDragging ? styles.uploadScreenDragging : ''}`}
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
      <Link href="/page" className={`${styles.roundButton} ${styles.uploadBack}`} aria-label="Back to home" title="Back to home">
        <ArrowLeft size={18} aria-hidden="true" />
      </Link>

      <div className={styles.uploadCenter}>
        <ToolArt mode={tool.mode} />
        <header className={styles.functionHeading}>
          <h1 className={styles.functionTitle}>{tool.title}</h1>
          <p className={styles.functionDescription}>{tool.description}</p>
        </header>
        <button type="button" className={styles.chooseFilesButton} disabled={isLoading} onClick={onChoose}>
          {isLoading ? <LoaderCircle size={18} className={styles.loadingIcon} /> : <FolderFileIcon size={18} />}
          {isLoading ? 'Loading file...' : choose}
        </button>
        <p className={styles.dropHint}>or drag and drop {dropped} anywhere</p>
        {error && <p className={styles.uploadError} role="alert">{error}</p>}
      </div>

      <nav className={`${styles.otherTools} ${styles.uploadTools}`} aria-label="Other tools">
        {otherTools.map(({ mode, title }) => (
          <Link href={{ pathname: '/page-function', query: { mode } }} key={mode}>{title}</Link>
        ))}
      </nav>
    </div>
  );
}

// Asks before something is taken off the screen. The original file is never touched.
export function ConfirmDialog({
  dialogRef,
  title = 'Close this file?',
  message = 'The original stays on your device.',
  confirmLabel = 'Close file',
  onConfirm,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title?: string;
  message?: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  const id = useId();

  return (
    <dialog ref={dialogRef} className={`${styles.deleteModal} ${styles.nativeDialog}`} aria-labelledby={id}>
      <form method="dialog">
        <div className={styles.deleteModalMessage}>
          <h2 id={id}>{title}</h2>
          <p>{message}</p>
        </div>
        <div className={styles.deleteModalActions}>
          <button className={styles.deleteCancelButton} autoFocus>Cancel</button>
          <button className={styles.deleteConfirmButton} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}

// The full-screen layout: the work on the left, its settings and action in a drawer.
export function EditorShell({
  back,
  heading,
  meta,
  canvas,
  footer,
  drawerTitle,
  summary,
  children,
  notice,
  isError,
  actions,
}: {
  back: ReactNode;
  heading: string;
  meta?: string;
  canvas: ReactNode;
  footer?: ReactNode;
  drawerTitle: string;
  summary?: string;
  /** The settings. */
  children: ReactNode;
  notice?: string;
  isError?: boolean;
  actions: ReactNode;
}) {
  return (
    <div className={styles.editor}>
      <div className={styles.editorMain}>
        <header className={styles.editorHeader}>
          <div className={styles.editorIdentity}>
            {back}
            <div>
              <h1 title={heading}>{heading}</h1>
              {meta && <p aria-live="polite">{meta}</p>}
            </div>
          </div>
        </header>
        <div className={styles.editorCanvas}>{canvas}</div>
        <footer className={styles.editorFooter}>{footer}</footer>
      </div>

      <aside className={styles.drawer} aria-label={drawerTitle}>
        <header>
          <h2 className={styles.settingsTitle}>{drawerTitle}</h2>
          {summary && <p className={styles.settingsSummary}>{summary}</p>}
        </header>
        <div className={`${styles.modeSettings} ${styles.drawerBody}`}>{children}</div>
        <div className={styles.drawerFooter}>
          <p className={`${styles.editorNotice} ${isError ? styles.editorError : ''}`} role="status">{notice}</p>
          {actions}
        </div>
      </aside>
    </div>
  );
}

export function BackButton({ label = 'Close file', disabled, onClick }: { label?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={styles.roundButton} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <ArrowLeft size={18} aria-hidden="true" />
    </button>
  );
}

export function ProcessButton({ busy, progress, disabled, icon, onClick, children }: {
  busy: boolean;
  progress?: number;
  disabled?: boolean;
  icon?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={styles.processButton} disabled={disabled || busy} onClick={onClick}>
      {busy ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" /> : icon ?? <Download size={17} aria-hidden="true" />}
      {busy ? `Processing ${progress ? `${progress}%` : ''}`.trim() : children}
    </button>
  );
}

export type LoadedPdf = { name: string; size: number; bytes: ArrayBuffer; totalPages: number };

// Holds the one PDF a tool works on: choosing, dropping and checking it.
export function usePdfFile(onOpen: () => void, busy: boolean) {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const selectFiles = async (incoming: File[]) => {
    if (!incoming.length || isLoading || busy) return;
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
      setPdf({ name: file.name, size: file.size, bytes, totalPages });
      onOpen();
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

  const close = () => {
    setPdf(null);
    setError('');
  };

  return { pdf, isLoading, error, setError, selectFiles, close };
}
