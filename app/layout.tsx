import type { Metadata } from "next";
import { Anuphan, Inter, Sarabun, Prompt } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const anuphan = Anuphan({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

// Sarabun and Prompt are only fallbacks, so they download if a glyph needs them.
const sarabun = Sarabun({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-sarabun",
  display: "swap",
  preload: false,
});

const prompt = Prompt({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-prompt",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "PDF Studio | All-in-one PDF tools",
  description: "Number, merge, split, compress, watermark, and convert PDF files on your device.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${anuphan.variable} ${sarabun.variable} ${prompt.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <div className="flex-1 flex flex-col">{children}</div>
        <footer className="py-5 text-center text-xs text-ink-secondary">
          <p className="font-medium tracking-wide">
            © 2026 Aekkarat W. All rights reserved.
          </p>
        </footer>
      </body>
    </html>
  );
}
