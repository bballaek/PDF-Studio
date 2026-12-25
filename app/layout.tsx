import type { Metadata } from "next";
import { Anuphan, Nunito, Sarabun, Prompt } from "next/font/google";
import "./globals.css";

// Latin text is rounded: SF Pro Rounded where it is installed, Nunito elsewhere.
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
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
  title: "Toolbox | All-in-one PDF tools",
  description: "Number, merge, split, compress, watermark, and convert PDF files on your device.",
  openGraph: { siteName: "Toolbox", type: "website" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${anuphan.variable} ${sarabun.variable} ${prompt.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <div className="flex-1 flex flex-col">{children}</div>
        <footer className="py-5 text-center text-base text-ink-secondary">
          <p className="font-medium tracking-wide">
            Crafted tools by Aekkarat W.{" "}
            <a className="underline underline-offset-2" href="https://aekkarat.com" target="_blank" rel="noreferrer">
              aekkarat.com
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
