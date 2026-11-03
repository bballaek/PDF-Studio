import type { Metadata } from "next";
import { Anuphan, Geist_Mono, Inter, Sarabun, Prompt } from "next/font/google";
import "./globals.css";

const anuphan = Anuphan({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

const sarabun = Sarabun({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-sarabun",
  display: "swap",
});

const prompt = Prompt({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-prompt",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PDF Studio | จัดการเอกสาร PDF ครบวงจร",
  description: "จัดการเอกสาร PDF ด้วยเครื่องมือใส่เลขหน้า รวม แยก บีบอัด ใส่ลายน้ำ และแปลงไฟล์บนอุปกรณ์ของคุณ",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/image/favicon.ico" },
      { url: "/image/logo.png", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/image/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      className={`${anuphan.variable} ${sarabun.variable} ${prompt.variable} ${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/image/logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/image/logo.png" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <div className="flex-1 flex flex-col">{children}</div>
        <footer className="py-5 border-t border-zinc-200/80 dark:border-zinc-800/80 text-center text-xs text-zinc-500 dark:text-zinc-400 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-xs">
          <p className="font-medium tracking-wide">
            © 2026 Aekkarat W. All rights reserved.
          </p>
        </footer>
      </body>
    </html>
  );
}
