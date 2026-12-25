import Link from "next/link";
import { Undo2 } from "lucide-react";
import type { AppMode } from "@/lib/types";
import styles from "../page/page.module.css";
import { FunctionPageContent } from "./FunctionPageContent";
import { ImageSplitterContent } from "./ImageSplitterContent";
import { QrCodeContent } from "./QrCodeContent";
import { WordCompressContent } from "./WordCompressContent";

const tools: {
  mode: AppMode;
  title: string;
  description: string;
  introduction: string;
  benefits: string[];
}[] = [
  {
    mode: "numbering",
    title: "Add Page Numbers",
    description: "Add page numbers, headers, and footers to your document.",
    introduction: "Format page numbers and extra text to suit each document.",
    benefits: ["Choose number position and format", "Set the page range", "Customize headers and footers"],
  },
  {
    mode: "merge",
    title: "Merge PDF",
    description: "Combine PDF files into one document, in the order you want.",
    introduction: "Arrange your files in order, then merge them into one document.",
    benefits: ["Merge multiple files", "Reorder documents before merging", "Review the file list before exporting"],
  },
  {
    mode: "split",
    title: "Split PDF",
    description: "Split a PDF, or extract the pages and ranges you need.",
    introduction: "Choose pages and ranges to split into new documents.",
    benefits: ["Pick single pages or ranges", "Split into multiple parts", "Preview your file before exporting"],
  },
  {
    mode: "compress",
    title: "Compress PDF",
    description: "Reduce PDF file size for easier storage and sharing.",
    introduction: "Pick the compression level that suits your document.",
    benefits: ["Choose a compression level", "Keep content easy to read", "Downloads only if the file gets smaller"],
  },
  {
    mode: "compressdoc",
    title: "Compress Word",
    description: "Reduce the size of a Word (.docx) file by compressing its images.",
    introduction: "Pick a compression level, then download a smaller copy of your document.",
    benefits: ["Choose a compression level", "Keep text and formatting as they are", "Process the file on your device"],
  },
  {
    mode: "watermark",
    title: "Add Watermark",
    description: "Add a text watermark to your PDF pages.",
    introduction: "Set the watermark text, style, and position before applying it.",
    benefits: ["Customize watermark text and style", "Choose which pages to watermark", "Set position, opacity and color"],
  },
  {
    mode: "pdf2jpg",
    title: "PDF to JPG",
    description: "Convert the pages of a PDF into JPG images.",
    introduction: "Choose the pages to convert and the image format.",
    benefits: ["Convert all pages or just some", "Save each page as a separate image", "Choose resolution and quality"],
  },
  {
    mode: "splitimage",
    title: "Image Splitter",
    description: "Cut an image into printable A3–A6 sheets that join up into a large poster or board.",
    introduction: "",
    benefits: [],
  },
  {
    mode: "qrcode",
    title: "QR Code Generator",
    description: "Create a free QR code for a link, Wi-Fi network or contact card. Add your logo and colors, then download it as PNG or SVG.",
    introduction: "",
    benefits: [],
  },
];

function isAppMode(mode: string | undefined): mode is AppMode {
  return tools.some((tool) => tool.mode === mode);
}

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function selectTool(searchParams: Props["searchParams"]) {
  const params = await searchParams;
  const requestedMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const selectedMode = isAppMode(requestedMode) ? requestedMode : "numbering";
  return tools.find(({ mode }) => mode === selectedMode)!;
}

export async function generateMetadata({ searchParams }: Props) {
  const { title, description } = await selectTool(searchParams);
  return { title: `${title} | PDF Studio`, description };
}

export default async function Page({ searchParams }: Props) {
  const tool = await selectTool(searchParams);
  const selectedMode = tool.mode;
  const otherTools = tools
    .filter(({ mode }) => mode !== selectedMode)
    .map(({ mode, title }) => ({ mode, title }));
  return (
    <div className={`${styles.site} min-h-screen`}>
      <main className={`${styles.page} ${styles.functionPage} ${selectedMode === "merge" || selectedMode === "numbering" ? styles.wideTool : ""}`}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/page" className={styles.backLink} aria-label="Back to home" title="Back to home">
            <Undo2 size={16} aria-hidden="true" />
          </Link>
        </nav>
        {selectedMode === "splitimage" ? (
          <ImageSplitterContent
            tool={{ title: tool.title, description: tool.description }}
            otherTools={otherTools}
          />
        ) : selectedMode === "qrcode" ? (
          <QrCodeContent
            tool={{ title: tool.title, description: tool.description }}
            otherTools={otherTools}
          />
        ) : selectedMode === "compressdoc" ? (
          <WordCompressContent
            tool={{ title: tool.title, description: tool.description }}
            otherTools={otherTools}
          />
        ) : (
          <FunctionPageContent
            key={selectedMode}
            tool={{
              mode: tool.mode,
              title: tool.title,
              description: tool.description,
              introduction: tool.introduction,
              benefits: tool.benefits,
            }}
            otherTools={otherTools}
          />
        )}
      </main>
    </div>
  );
}
