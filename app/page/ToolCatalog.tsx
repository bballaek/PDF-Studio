"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  FileText,
  Grid2x2,
  Files,
  Layers,
  QrCode,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { AppMode } from "@/lib/types";
import { DocFileIcon, JpgFileIcon } from "./FileIcons";
import { HeroArt } from "./HeroArt";
import { HomeUpload } from "./HomeUpload";
import styles from "./page.module.css";

export type Tool = {
  mode: AppMode;
  title: string;
  description: string;
  icon: LucideIcon | typeof JpgFileIcon;
};

const tools: Tool[] = [
  {
    mode: "numbering",
    title: "Add Page Numbers",
    description: "Add page numbers, headers, and footers to your PDF.",
    icon: FileText,
  },
  {
    mode: "merge",
    title: "Merge PDF",
    description: "Combine multiple PDFs into a single file.",
    icon: Layers,
  },
  {
    mode: "split",
    title: "Split PDF",
    description: "Extract the pages or page ranges you need.",
    icon: ArrowLeftRight,
  },
  {
    mode: "splitimage",
    title: "Image Splitter",
    description: "Cut an image into printable sheets for a large poster.",
    icon: Grid2x2,
  },
  {
    mode: "compress",
    title: "Compress PDF",
    description: "Reduce file size for easier storage and sharing.",
    icon: SlidersHorizontal,
  },
  {
    mode: "compressdoc",
    title: "Compress Word",
    description: "Shrink a .docx file by compressing its images.",
    icon: DocFileIcon,
  },
  {
    mode: "watermark",
    title: "Add Watermark",
    description: "Add text or a watermark to your document.",
    icon: Files,
  },
  {
    mode: "pdf2jpg",
    title: "PDF to JPG",
    description: "Convert each PDF page into a JPG image.",
    icon: JpgFileIcon,
  },
  {
    mode: "qrcode",
    title: "QR Code Generator",
    description: "Make a QR code for a link, Wi-Fi or contact card.",
    icon: QrCode,
  },
];

const toolHref = (mode: AppMode) => ({ pathname: "/page-function", query: { mode } });

export function ToolCatalog() {
  return (
    <main className={`${styles.page} ${styles.homePage}`}>
      <div className={styles.homeContent}>
        <h1 className={styles.heroTitle}>Fix up your files, right here.</h1>

        {/* QR codes are made from text, so no dropped file leads there. */}
        <HomeUpload tools={tools.filter((tool) => tool.mode !== "qrcode")}>
          <HeroArt />
          <nav aria-label="Tools">
            <ul className={styles.moreTools}>
              {tools.map(({ mode, title, icon: Icon }) => (
                <li key={mode}>
                  <Link className={styles.moreTool} href={toolHref(mode)}>
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </HomeUpload>
      </div>
    </main>
  );
}
