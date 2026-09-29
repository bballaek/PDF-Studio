'use client';

import React from 'react';
import { AppMode } from '@/lib/types';
import {
  FileText,
  Layers,
  Scissors,
  Minimize2,
  Droplets,
  ImageIcon,
  FileStack,
} from 'lucide-react';

interface NavbarProps {
  activeMode: AppMode;
  onModeChange: (mode: AppMode) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeMode,
  onModeChange,
}) => {
  const navItems: { id: AppMode; label: string; icon: React.ReactNode }[] = [
    {
      id: 'numbering',
      label: 'ใส่เลขหน้า',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'merge',
      label: 'รวมไฟล์ PDF',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'split',
      label: 'แยกไฟล์ PDF',
      icon: <Scissors className="w-4 h-4" />,
    },
    {
      id: 'compress',
      label: 'บีบอัด',
      icon: <Minimize2 className="w-4 h-4" />,
    },
    {
      id: 'watermark',
      label: 'ใส่ลายน้ำ',
      icon: <Droplets className="w-4 h-4" />,
    },
    {
      id: 'pdf2jpg',
      label: 'PDF to JPG',
      icon: <ImageIcon className="w-4 h-4" />,
    },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80 shadow-xs transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div
          className="flex items-center gap-2.5 shrink-0 cursor-pointer select-none"
          onClick={() => onModeChange('numbering')}
        >
          <img
            src="/image/logo.png"
            alt="PDF Studio Logo"
            className="w-8.5 h-8.5 object-contain rounded-xl shadow-2xs"
          />
          <span className="font-bold text-base tracking-tight text-zinc-900 dark:text-zinc-50">
            PDF Studio
          </span>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-2xl border border-zinc-200/80 dark:border-zinc-700/80 shadow-2xs">
          {navItems.map((item) => {
            const isActive = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onModeChange(item.id)}
                className={`h-8.5 px-3 sm:px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-750'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
