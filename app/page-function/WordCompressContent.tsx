'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { AppMode, CompressionLevel } from '@/lib/types';
import { compressDocx } from '@/lib/docx-compressor';
import { takePendingFiles } from '@/lib/pending-files';
import { isDocx, isLegacyDoc, LEGACY_DOC_MESSAGE, WORD_ACCEPT } from '@/lib/word-files';
import { DeleteIcon, DocFileIcon, FolderFileIcon } from '../page/FileIcons';
import { downloadBlob, formatBytes } from '@/lib/download';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { DropdownField } from './fields';
import styles from '../page/page.module.css';

export function WordCompressContent({
  tool,
  otherTools,
}: {
  tool: { title: string; description: string };
  otherTools: { mode: AppMode; title: string }[];
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<CompressionLevel>('medium');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  const selectFiles = (incoming: File[]) => {
    if (!incoming.length || isProcessing) return;
    const next = incoming.find(isDocx);
    if (!next) {
      setError(incoming.some(isLegacyDoc) ? LEGACY_DOC_MESSAGE : 'Choose a Word (.docx) file.');
      return;
    }
    setFile(next);
    setError('');
    setResult('');
  };

  useWindowFileDrop(selectFiles);

  // Load a file that was dropped on the home page.
  useEffect(() => {
    const [pending] = takePendingFiles();
    if (pending && isDocx(pending)) queueMicrotask(() => setFile(pending));
  }, []);

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    selectFiles(Array.from(event.dataTransfer.files));
  };

  const handleCompress = async () => {
    if (!file || isProcessing) return;
    setError('');
    setResult('');
    setProgress(0);
    setIsProcessing(true);
    try {
      const output = await compressDocx({
        docxBytes: await file.arrayBuffer(),
        level,
        onProgress: setProgress,
      });
      if (output.size >= file.size) {
        setResult('This file is already as small as we can make it, so nothing was downloaded.');
        return;
      }
      downloadBlob(output, `${file.name.replace(/\.docx$/i, '')}_compressed.docx`);
      const saved = Math.round((1 - output.size / file.size) * 100);
      setResult(
        `Reduced from ${formatBytes(file.size)} to ${formatBytes(output.size)} (${saved < 1 ? 'less than 1' : saved}% smaller).`,
      );
    } catch (cause) {
      console.error('Failed to compress Word file:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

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
        accept={WORD_ACCEPT}
        onChange={(event) => {
          selectFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
        aria-label="Choose a Word file"
      />

      {!file ? (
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
          <div className={styles.dropZone}>
            <span className={styles.dropIcon} aria-hidden="true">
              <DocFileIcon size={26} />
            </span>
            <button type="button" className={styles.chooseFilesButton} onClick={() => fileInput.current?.click()}>
              <FolderFileIcon size={18} />
              Choose Word file
            </button>
            <p className={styles.dropHint}>or drag and drop a .docx file here</p>
          </div>
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
        </section>
      ) : (
        <section className={styles.uploadedWorkspace} aria-label="Manage Word file">
          <div className={styles.uploadedFilesPanel}>
            <div className={styles.homeFileRow}>
              <span className={styles.dropIcon} aria-hidden="true">
                <DocFileIcon size={24} />
              </span>
              <div className={styles.homeFileText}>
                <p className={styles.homeFileName} title={file.name}>{file.name}</p>
                <p className={styles.homeFileMeta}>{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                className={styles.clearAction}
                disabled={isProcessing}
                onClick={() => {
                  setFile(null);
                  setError('');
                  setResult('');
                }}
                aria-label="Remove file"
              >
                <DeleteIcon size={16} />
              </button>
            </div>
            <p className={styles.settingsHelp} role="status">{result}</p>
            {error && <p className={styles.uploadError} role="alert">{error}</p>}
          </div>

          <aside className={styles.settingsPanel} aria-label={`${tool.title} settings`}>
            <div className={styles.settingsPanelInner}>
              <h2 className={styles.settingsTitle}>{tool.title} settings</h2>
              <div className={styles.modeSettings}>
                <DropdownField
                  label="Compression level"
                  value={level}
                  onChange={(value) => {
                    setLevel(value as CompressionLevel);
                    setResult('');
                  }}
                  options={[
                    { value: 'medium', label: 'Balanced · Recommended' },
                    { value: 'basic', label: 'High quality' },
                    { value: 'small', label: 'Smallest file' },
                  ]}
                />
                <p className={styles.settingsHelp}>
                  Only JPG and PNG images are resized or recompressed. Text and formatting stay as they are.
                </p>
              </div>
            </div>
            <button type="button" className={styles.processButton} disabled={isProcessing} onClick={() => void handleCompress()}>
              {isProcessing
                ? <LoaderCircle size={17} className={styles.loadingIcon} aria-hidden="true" />
                : <DocFileIcon size={17} />}
              {isProcessing ? `Processing ${progress ? `${progress}%` : ''}`.trim() : tool.title}
            </button>
            <p className={styles.processNote}>Processed on your device · Nothing is uploaded</p>
          </aside>
        </section>
      )}

      {!file && (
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
  );
}
