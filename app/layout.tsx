import type { Metadata } from "next";
import { Anuphan, Sarabun, Prompt } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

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

export const metadata: Metadata = {
  title: "PDF Studio | จัดการเอกสาร PDF ครบวงจร",
  description: "โปรแกรมใส่เลขหน้า รวมไฟล์ แยกไฟล์ บีบอัด ใส่ลายน้ำ และแปลง PDF เป็น JPG สไตล์ HeroUI คลีน โมเดิร์น",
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
      className={`${anuphan.variable} ${sarabun.variable} ${prompt.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/image/logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/image/logo.png" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <Providers>
          <div className="flex-1 flex flex-col">{children}</div>
          <footer className="py-5 border-t border-zinc-200/80 dark:border-zinc-800/80 text-center text-xs text-zinc-500 dark:text-zinc-400 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-xs">
            <p className="font-medium tracking-wide">
              © 2026 Aekkarat W. All rights reserved.
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
