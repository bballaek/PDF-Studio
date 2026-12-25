"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { formatBytes } from "@/lib/download";
import { setPendingFiles } from "@/lib/pending-files";
import { useWindowFileDrop } from "../useWindowFileDrop";
import { IMAGE_ACCEPT, isImage } from "@/lib/image-files";
import { isDocx, isLegacyDoc, LEGACY_DOC_MESSAGE, WORD_ACCEPT } from "@/lib/word-files";
import { DocFileIcon, FolderFileIcon, JpgFileIcon, PdfFileIcon, PngFileIcon } from "./FileIcons";
import type { Tool } from "./ToolCatalog";
import styles from "./page.module.css";

export function HomeUpload({ tools, children }: {
  tools: Tool[];
  /** Every tool, shown until a file narrows the choice. */
  children: ReactNode;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const [files, setFiles] = useState<File[]>([]);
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

  useWindowFileDrop(selectFiles);

  const privacy = (
    <p className={`${styles.fileNote} ${styles.homeNote}`}>
      <Lock size={14} aria-hidden="true" />
      Your files stay on your device.
    </p>
  );

  const totalSize = files.reduce((total, file) => total + file.size, 0);
  const fileName = files.length > 1 ? `${files.length} PDF files` : files[0]?.name;

  return (
    <section aria-label="Choose a file">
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
        <>
          {/* A file can be dropped anywhere on the page. */}
          <div className={styles.homeOpen}>
            <button type="button" className={`${styles.chooseFilesButton} ${styles.heroButton}`} onClick={() => fileInput.current?.click()}>
              <FolderFileIcon size={20} />
              Open a file
            </button>
          </div>
          {privacy}
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
          {children}
        </>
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

      {hasFiles && error && <p className={styles.uploadError} role="alert">{error}</p>}
      {hasFiles && privacy}
    </section>
  );
}
