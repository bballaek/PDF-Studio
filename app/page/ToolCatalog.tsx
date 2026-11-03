"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  FileText,
  Files,
  Image as ImageIcon,
  Layers,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { AppMode } from "@/lib/types";
import styles from "./page.module.css";

type CategoryId = "all" | "pages" | "organize" | "edit" | "optimize" | "convert";

type Tool = {
  mode: AppMode;
  title: string;
  description: string;
  icon: LucideIcon;
  category: Exclude<CategoryId, "all">;
};

const tools: Tool[] = [
  {
    mode: "numbering",
    title: "ใส่เลขหน้า",
    description: "เพิ่มเลขหน้า หัวกระดาษ และท้ายกระดาษให้เอกสาร PDF",
    icon: FileText,
    category: "pages",
  },
  {
    mode: "merge",
    title: "รวมไฟล์ PDF",
    description: "รวมเอกสาร PDF หลายไฟล์ให้เป็นไฟล์เดียว",
    icon: Layers,
    category: "organize",
  },
  {
    mode: "split",
    title: "แยกไฟล์ PDF",
    description: "แยกหน้าหรือช่วงหน้าที่ต้องการออกจากเอกสาร",
    icon: ArrowLeftRight,
    category: "organize",
  },
  {
    mode: "compress",
    title: "บีบอัด PDF",
    description: "ลดขนาดไฟล์เพื่อให้จัดเก็บและแชร์ได้สะดวกขึ้น",
    icon: SlidersHorizontal,
    category: "optimize",
  },
  {
    mode: "watermark",
    title: "ใส่ลายน้ำ",
    description: "เพิ่มข้อความหรือลายน้ำให้เอกสารของคุณ",
    icon: Files,
    category: "edit",
  },
  {
    mode: "pdf2jpg",
    title: "PDF เป็น JPG",
    description: "แปลงแต่ละหน้าใน PDF เป็นรูปภาพ JPG",
    icon: ImageIcon,
    category: "convert",
  },
];

const categories: {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
  count: number;
}[] = [
  { id: "all", label: "เครื่องมือ PDF", icon: Files, count: tools.length },
  { id: "pages", label: "จัดหน้าเอกสาร", icon: FileText, count: 1 },
  { id: "organize", label: "รวมและแยกไฟล์", icon: Layers, count: 2 },
  { id: "edit", label: "แก้ไข PDF", icon: SlidersHorizontal, count: 1 },
  { id: "optimize", label: "บีบอัดไฟล์", icon: ArrowLeftRight, count: 1 },
  { id: "convert", label: "แปลงไฟล์", icon: ImageIcon, count: 1 },
];

export function ToolCatalog() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const visibleTools =
    selectedCategory === "all"
      ? tools
      : tools.filter((tool) => tool.category === selectedCategory);

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.menuFrame}>
            <nav className={styles.categoryMenu} aria-label="หมวดหมู่เครื่องมือ">
              {categories.map(({ id, label, icon: Icon, count }) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={selectedCategory === id}
                  onClick={() => setSelectedCategory(id)}
                  className={`${styles.categoryButton} ${selectedCategory === id ? styles.categorySelected : ""}`}
                >
                  <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                  <span className={styles.categoryLabel}>{label}</span>
                  <span className={styles.categoryCount}>{count}</span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <section className={styles.content}>
          <header className={styles.pageHeading}>
            <h1 className={styles.title}>เครื่องมือ PDF</h1>
            <p className={styles.description}>
              จัดการเอกสาร PDF ของคุณได้ง่าย ๆ ในที่เดียว
            </p>
          </header>

          <div className={styles.toolGrid}>
            {visibleTools.map(({ mode, title, description, icon: Icon }) => (
              <Link
                className={styles.toolCard}
                href={{ pathname: "/page-function", query: { mode } }}
                key={mode}
              >
                <div className={styles.cardSurface}>
                  <span className={styles.iconBox} aria-hidden="true">
                    <Icon size={26} strokeWidth={1.8} />
                  </span>
                  <h2 className={styles.toolTitle}>{title}</h2>
                  <p className={styles.toolDescription}>{description}</p>
                </div>
                <span className={styles.cardFooter}>
                  <span>เปิดเครื่องมือ</span>
                  <ArrowRight
                    className={styles.cardArrow}
                    size={22}
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
