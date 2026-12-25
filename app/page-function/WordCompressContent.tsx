'use client';

import { useEffect, useRef, useState } from 'react';
import type { CompressionLevel } from '@/lib/types';
import { compressDocx } from '@/lib/docx-compressor';
import { takePendingFiles } from '@/lib/pending-files';
import { isDocx, isLegacyDoc, LEGACY_DOC_MESSAGE, WORD_ACCEPT } from '@/lib/word-files';
import { DocFileIcon } from '../page/FileIcons';
import { downloadBlob, formatBytes } from '@/lib/download';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, type EditorProps } from './editorParts';
import { DropdownField } from './fields';
import styles from '../page/page.module.css';

export function WordCompressContent({ tool, otherTools }: EditorProps) {
  const removeDialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState<CompressionLevel>('medium');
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

  const close = () => {
    setFile(null);
    setError('');
    setResult('');
  };

  return (
    <>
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
        <UploadScreen
          tool={tool}
          otherTools={otherTools}
          kind="Word"
          error={error}
          onChoose={() => fileInput.current?.click()}
          onFiles={selectFiles}
        />
      ) : (
        <EditorShell
          back={<BackButton disabled={isProcessing} onClick={() => removeDialog.current?.showModal()} />}
          heading={file.name}
          meta={formatBytes(file.size)}
          canvas={
            <div className={styles.editorCenter}>
              <span className={styles.dropIcon} aria-hidden="true">
                <DocFileIcon size={26} />
              </span>
              <p>Word files have no page preview</p>
            </div>
          }
          drawerTitle="Compression settings"
          summary={formatBytes(file.size)}
          notice={error || result}
          isError={Boolean(error)}
          actions={
            <>
              <ProcessButton busy={isProcessing} progress={progress} icon={<DocFileIcon size={17} />} onClick={() => void handleCompress()}>
                {tool.title}
              </ProcessButton>
              <p className={styles.processNote}>Processed on your device · Nothing is uploaded</p>
            </>
          }
        >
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
          <div className={styles.splitPresets}>
            <button type="button" className={styles.smallButton} disabled={isProcessing} onClick={() => fileInput.current?.click()}>
              Change file
            </button>
          </div>
        </EditorShell>
      )}

      <ConfirmDialog dialogRef={removeDialog} onConfirm={close} />
    </>
  );
}
