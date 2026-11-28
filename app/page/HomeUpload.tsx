"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { setPendingFiles } from "@/lib/pending-files";
import { IMAGE_ACCEPT, isImage } from "@/lib/image-files";
import { isDocx, isLegacyDoc, LEGACY_DOC_MESSAGE, WORD_ACCEPT } from "@/lib/word-files";
import { DocFileIcon, FolderFileIcon, JpgFileIcon, PdfFileIcon, PngFileIcon } from "./FileIcons";
import type { Tool } from "./ToolCatalog";
import styles from "./page.module.css";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function HomeUpload({ tools }: { tools: Tool[] }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const hasFiles = files.length > 0;
  const isWord = hasFiles && isDocx(files[0]);
  const isPicture = hasFiles && isImage(files[0]);
  // Each file type has its own tools, and only merging accepts several PDFs.
  const availableTools = tools.filter((tool) => {
    if (isWord) return tool.mode === "compressdoc";
    if (isPicture) return tool.mode === "splitimage";
    if (files.length > 1) return tool.mode === "merge";
    return tool.mode !== "compressdoc" && tool.mode !== "splitimage";
  });
  const FileTypeIcon = isWord
    ? DocFileIcon
    : isPicture
      ? files[0].name.toLowerCase().endsWith(".png") ? PngFileIcon : JpgFileIcon
      : PdfFileIcon;

  useEffect(() => {
    if (hasFiles) changeButton.current?.focus({ preventScroll: true });
  }, [hasFiles]);

  const selectFiles = (incoming: File[]) => {
    if (!incoming.length) return;
    const pdfs = incoming.filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
    );
    const others = incoming.filter((file) => isDocx(file) || isImage(file));
    if (pdfs.length && !others.length) {
      setError("");
      setFiles(pdfs);
    } else if (others.length === 1 && !pdfs.length) {
      setError("");
      setFiles(others);
    } else if (others.length) {
      setError("Add one Word or image file on its own. Only PDFs can be added together.");
    } else {
      setError(
        incoming.some(isLegacyDoc)
          ? LEGACY_DOC_MESSAGE
          : "Only PDF, Word (.docx), PNG, JPG and WebP files are supported",
      );
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setIsDragging(false);
    selectFiles(Array.from(event.dataTransfer.files));
  };

  const totalSize = files.reduce((total, file) => total + file.size, 0);
  const fileName = files.length > 1 ? `${files.length} PDF files` : files[0]?.name;

  return (
    <section
      className={`${styles.filePanel} ${styles.homeUpload} ${isDragging ? styles.filePanelDragging : ""}`}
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
        accept={`application/pdf,.pdf,${WORD_ACCEPT},${IMAGE_ACCEPT}`}
        multiple
        onChange={(event) => {
          selectFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
        aria-label="Choose files"
        tabIndex={-1}
      />

      {!hasFiles ? (
        <div className={styles.dropZone}>
          {/* The kinds of file the drop zone takes, fanned with PDF in front. */}
          <span className={styles.iconStack} aria-hidden="true">
            <DocFileIcon size={34} />
            <PdfFileIcon size={46} />
            <JpgFileIcon size={34} />
          </span>
          <h2 className={styles.homeDropTitle}>Drop a file, then choose what to do</h2>
          <p className={styles.dropHint}>
            Drop a PDF, Word (.docx) or image file, or several PDFs to merge them.
          </p>
          <button
            type="button"
            className={styles.chooseFilesButton}
            onClick={() => fileInput.current?.click()}
          >
            <FolderFileIcon size={18} />
            Choose file
          </button>
        </div>
      ) : (
        <div className={styles.homeResult}>
          <div className={styles.homeFileRow}>
            <span className={styles.dropIcon} aria-hidden="true">
              <FileTypeIcon size={24} />
            </span>
            <div className={styles.homeFileText} role="status">
              <p className={styles.homeFileName} title={files.map((file) => file.name).join(", ")}>
                {fileName}
              </p>
              <p className={styles.homeFileMeta}>
                {formatBytes(totalSize)} · {availableTools.length} {availableTools.length === 1 ? "tool" : "tools"} available
              </p>
            </div>
            <button
              ref={changeButton}
              type="button"
              className={styles.homeChangeButton}
              onClick={() => fileInput.current?.click()}
            >
              Change file
            </button>
          </div>

          <ul className={styles.homeToolList}>
            {availableTools.map(({ mode, title, description, icon: Icon }) => (
              <li key={mode}>
                <Link
                  className={styles.homeToolLink}
                  href={{ pathname: "/page-function", query: { mode } }}
                  onClick={(event) => {
                    // A new tab can't receive in-memory files.
                    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                    setPendingFiles(files);
                  }}
                >
                  <span className={`${styles.iconBox} ${styles.homeToolIcon}`} aria-hidden="true">
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <span className={styles.homeToolText}>
                    <span className={styles.homeToolTitle}>{title}</span>
                    <span className={styles.homeToolDescription}>{description}</span>
                  </span>
                  <ArrowRight className={styles.homeToolArrow} size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className={`${styles.fileNote} ${styles.homeNote}`}>
        <Lock size={14} aria-hidden="true" />
        Your files stay on your device. Nothing is uploaded.
      </p>
      {error && <p className={styles.uploadError} role="alert">{error}</p>}
    </section>
  );
}
