"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Feather,
  FileText,
  Grid2x2,
  Files,
  Gift,
  Layers,
  QrCode,
  Search,
  Shield,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AppMode } from "@/lib/types";
import { DocFileIcon, JpgFileIcon } from "./FileIcons";
import { HomeUpload } from "./HomeUpload";
import styles from "./page.module.css";

type CategoryId = "all" | "pages" | "organize" | "edit" | "optimize" | "convert" | "create";

export type Tool = {
  mode: AppMode;
  title: string;
  description: string;
  icon: LucideIcon | typeof JpgFileIcon;
  category: Exclude<CategoryId, "all">;
};

const tools: Tool[] = [
  {
    mode: "numbering",
    title: "Add Page Numbers",
    description: "Add page numbers, headers, and footers to your PDF.",
    icon: FileText,
    category: "pages",
  },
  {
    mode: "merge",
    title: "Merge PDF",
    description: "Combine multiple PDFs into a single file.",
    icon: Layers,
    category: "organize",
  },
  {
    mode: "split",
    title: "Split PDF",
    description: "Extract the pages or page ranges you need.",
    icon: ArrowLeftRight,
    category: "organize",
  },
  {
    mode: "splitimage",
    title: "Image Splitter",
    description: "Cut an image into printable sheets for a large poster.",
    icon: Grid2x2,
    category: "organize",
  },
  {
    mode: "compress",
    title: "Compress PDF",
    description: "Reduce file size for easier storage and sharing.",
    icon: SlidersHorizontal,
    category: "optimize",
  },
  {
    mode: "compressdoc",
    title: "Compress Word",
    description: "Shrink a .docx file by compressing its images.",
    icon: DocFileIcon,
    category: "optimize",
  },
  {
    mode: "watermark",
    title: "Add Watermark",
    description: "Add text or a watermark to your document.",
    icon: Files,
    category: "edit",
  },
  {
    mode: "pdf2jpg",
    title: "PDF to JPG",
    description: "Convert each PDF page into a JPG image.",
    icon: JpgFileIcon,
    category: "convert",
  },
  {
    mode: "qrcode",
    title: "QR Code Generator",
    description: "Make a QR code for a link, Wi-Fi or contact card.",
    icon: QrCode,
    category: "create",
  },
];

const categories: { id: CategoryId; label: string }[] = [
  { id: "all", label: "All tools" },
  { id: "pages", label: "Page layout" },
  { id: "organize", label: "Merge & split" },
  { id: "edit", label: "Edit PDF" },
  { id: "optimize", label: "Compress" },
  { id: "convert", label: "Convert" },
  { id: "create", label: "Create" },
];

const highlights = [
  { title: "Free", description: "No sign-up and no watermarks.", icon: Gift },
  { title: "Private", description: "Your files never leave your device.", icon: Shield },
  { title: "Light", description: "Opens fast, with nothing to install.", icon: Feather },
];

export function ToolCatalog() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  // Every word has to match, so "compress word" narrows to one tool.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const isSearching = words.length > 0;
  // Search looks across every category.
  const visibleTools = isSearching
    ? tools.filter((tool) => {
        const text = `${tool.title} ${tool.description}`.toLowerCase();
        return words.every((word) => text.includes(word));
      })
    : selectedCategory === "all"
      ? tools
      : tools.filter((tool) => tool.category === selectedCategory);

  const clearSearch = () => {
    setQuery("");
    searchInput.current?.focus();
  };

  return (
    <main className={`${styles.page} ${styles.homePage}`}>
      <div className={styles.homeContent}>
      <header className={styles.homeHeading}>
        <h1 className={styles.title}>File Tools</h1>
        <p className={styles.description}>
          Manage your PDF documents easily, all in one place.
        </p>
      </header>

      <search className={styles.toolSearch}>
        <Search size={20} aria-hidden="true" />
        <input
          ref={searchInput}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
          placeholder="Search tools"
          aria-label="Search tools"
          autoComplete="off"
        />
        {query && (
          <button type="button" onClick={clearSearch} aria-label="Clear search">
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </search>
      <p className={styles.srOnly} role="status">
        {isSearching ? `${visibleTools.length} ${visibleTools.length === 1 ? "tool" : "tools"} found` : ""}
      </p>

      {/* Hidden rather than removed, so a chosen file survives a search. */}
      <div hidden={isSearching}>
        <HomeUpload tools={tools.filter((tool) => tool.category !== "create")} />

        <ul className={styles.highlights}>
          {highlights.map(({ title, description, icon: Icon }) => (
            <li key={title}>
              <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
              <h2>{title}</h2>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.layout}>
        <nav className={styles.categoryMenu} aria-label="Tool categories" hidden={isSearching}>
          {categories.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              aria-pressed={selectedCategory === id}
              onClick={() => setSelectedCategory(id)}
              className={`${styles.categoryButton} ${selectedCategory === id ? styles.categorySelected : ""}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <section className={styles.content}>
          {isSearching && visibleTools.length === 0 && (
            <div className={styles.searchEmpty}>
              <p>No tools match “{query.trim()}”.</p>
              <button type="button" className={styles.homeChangeButton} onClick={clearSearch}>
                Clear search
              </button>
            </div>
          )}
          <div className={styles.toolGrid}>
            {visibleTools.map(({ mode, title, description, icon: Icon }) => (
              <Link
                className={styles.toolCard}
                href={{ pathname: "/page-function", query: { mode } }}
                key={mode}
              >
                <span className={styles.cardTop}>
                  <span className={styles.iconBox} aria-hidden="true">
                    <Icon size={26} strokeWidth={1.8} />
                  </span>
                  <ArrowRight
                    className={styles.cardArrow}
                    size={20}
                    aria-hidden="true"
                  />
                </span>
                <h2 className={styles.toolTitle}>{title}</h2>
                <p className={styles.toolDescription}>{description}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
      </div>
    </main>
  );
}
