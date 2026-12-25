import Link from "next/link";
import { Undo2 } from "lucide-react";
import type { AppMode } from "@/lib/types";
import styles from "../page/page.module.css";
import { MergeContent } from "./MergeContent";
import { ImageSplitterContent } from "./ImageSplitterContent";
import { NumberingContent } from "./NumberingContent";
import { PdfToolContent } from "./PdfToolContent";
import { QrCodeContent } from "./QrCodeContent";
import { SplitContent } from "./SplitContent";
import { WordCompressContent } from "./WordCompressContent";

const tools: {
  mode: AppMode;
  title: string;
  description: string;
}[] = [
  {
    mode: "numbering",
    title: "Add Page Numbers",
    description: "Add page numbers, headers, and footers to your document.",
  },
  {
    mode: "merge",
    title: "Merge PDF",
    description: "Combine PDF files into one document, in the order you want.",
  },
  {
    mode: "split",
    title: "Split PDF",
    description: "Split a PDF, or extract the pages and ranges you need.",
  },
  {
    mode: "compress",
    title: "Compress PDF",
    description: "Reduce PDF file size for easier storage and sharing.",
  },
  {
    mode: "compressdoc",
    title: "Compress Word",
    description: "Reduce the size of a Word (.docx) file by compressing its images.",
  },
  {
    mode: "watermark",
    title: "Add Watermark",
    description: "Add a text watermark to your PDF pages.",
  },
  {
    mode: "pdf2jpg",
    title: "PDF to JPG",
    description: "Convert the pages of a PDF into JPG images.",
  },
  {
    mode: "splitimage",
    title: "Image Splitter",
    description: "Cut an image into printable A3–A6 sheets that join up into a large poster or board.",
  },
  {
    mode: "qrcode",
    title: "QR Code Generator",
    description: "Create a free QR code for a link, Wi-Fi network or contact card. Add your logo and colors, then download it as PNG or SVG.",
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
      <main className={`${styles.page} ${styles.functionPage}`}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/page" className={styles.backLink} aria-label="Back to home" title="Back to home">
            <Undo2 size={16} aria-hidden="true" />
          </Link>
        </nav>
        {selectedMode === "split" ? (
          <SplitContent tool={tool} otherTools={otherTools} />
        ) : selectedMode === "numbering" ? (
          <NumberingContent tool={tool} otherTools={otherTools} />
        ) : selectedMode === "merge" ? (
          <MergeContent tool={tool} otherTools={otherTools} />
        ) : selectedMode === "splitimage" ? (
          <ImageSplitterContent tool={tool} otherTools={otherTools} />
        ) : selectedMode === "qrcode" ? (
          <QrCodeContent tool={tool} />
        ) : selectedMode === "compressdoc" ? (
          <WordCompressContent tool={tool} otherTools={otherTools} />
        ) : (
          <PdfToolContent key={selectedMode} mode={selectedMode} tool={tool} otherTools={otherTools} />
        )}
      </main>
    </div>
  );
}
