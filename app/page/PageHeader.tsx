"use client";

import Link from "next/link";

export function PageHeader() {
  return (
    <header className="sticky top-0 z-40 h-14 w-full border-b border-neutral-200/80 bg-white/90 text-neutral-900 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90 dark:text-zinc-100">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-center px-4 sm:px-6">
        <Link
          href="/page"
          aria-label="PDF Studio หน้าหลัก"
          className="justify-self-center text-sm font-semibold tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
        >
          PDF Studio
        </Link>
      </div>
    </header>
  );
}
