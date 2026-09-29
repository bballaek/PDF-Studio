'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { FontItem } from '@/lib/types';
import {
  PRESET_FONTS,
  isLocalFontsApiSupported,
  queryUserLocalFonts,
  registerCustomFontBuffer,
  LocalSystemFontInfo,
} from '@/lib/font-manager';
import { Laptop, Upload, Type, Sparkles, Check, Search, AlertCircle, X } from 'lucide-react';

interface FontPickerProps {
  selectedFontId: string;
  onSelectFont: (fontId: string) => void;
  customFonts: FontItem[];
  onAddCustomFont: (font: FontItem) => void;
}

export const FontPicker: React.FC<FontPickerProps> = ({
  selectedFontId,
  onSelectFont,
  customFonts,
  onAddCustomFont,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localSystemFonts, setLocalSystemFonts] = useState<LocalSystemFontInfo[]>([]);
  const [isQueryingLocal, setIsQueryingLocal] = useState(false);
  const [localQueryError, setLocalQueryError] = useState<string | null>(null);
  const [isLocalApiAvailable, setIsLocalApiAvailable] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingFontName, setLoadingFontName] = useState<string | null>(null);

  useEffect(() => {
    setIsLocalApiAvailable(isLocalFontsApiSupported());
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const fontName = file.name.replace(/\.[^/.]+$/, '');
      const fontId = `custom-file-${Date.now()}`;
      const customFont = registerCustomFontBuffer(fontId, buffer, fontName, fontName);
      onAddCustomFont(customFont);
      onSelectFont(fontId);
    } catch (err) {
      console.error('Failed to load font file:', err);
      alert('เกิดข้อผิดพลาดในการโหลดไฟล์ Font กรุณาตรวจสอบว่าเป็นไฟล์ .ttf หรือ .otf ที่ถูกต้อง');
    }
  };

  const handleQueryLocalFonts = async () => {
    setIsQueryingLocal(true);
    setLocalQueryError(null);
    try {
      const fonts = await queryUserLocalFonts();
      setLocalSystemFonts(fonts);
      setIsModalOpen(true);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'ไม่สามารถเข้าถึง Font ในเครื่องได้';
      setLocalQueryError(
        errorMsg.includes('Permission')
          ? 'คุณปฏิเสธการเข้าถึง Font ในเครื่อง กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์ หรือใช้วิธีอัปโหลดไฟล์ Font แทน'
          : 'เบราว์เซอร์นี้ยังไม่รองรับ Local Font API หรือคุณปฏิเสธสิทธิ์ กรุณาใช้วิธีอัปโหลดไฟล์ .ttf / .otf แทน'
      );
    } finally {
      setIsQueryingLocal(false);
    }
  };

  const handleSelectSystemFont = async (fontInfo: LocalSystemFontInfo) => {
    if (!fontInfo.dataPromise) return;
    setLoadingFontName(fontInfo.fullName);
    try {
      const buffer = await fontInfo.dataPromise();
      const fontId = `sys-${fontInfo.postscriptName.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`;
      const newFont = registerCustomFontBuffer(fontId, buffer, fontInfo.family, fontInfo.fullName);
      onAddCustomFont(newFont);
      onSelectFont(fontId);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error fetching font data:', err);
      alert(`ไม่สามารถดึงข้อมูลฟอนต์ ${fontInfo.fullName} ได้`);
    } finally {
      setLoadingFontName(null);
    }
  };

  const allAvailableFonts = [...PRESET_FONTS, ...customFonts];
  const currentFont = allAvailableFonts.find((f) => f.id === selectedFontId) || PRESET_FONTS[0];

  const filteredSystemFonts = localSystemFonts.filter(
    (f) =>
      f.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.family.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
      <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                แบบอักษร (Typography)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                ดึงฟอนต์จากเครื่อง หรือเลือกฟอนต์มาตรฐานภาษาไทย
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
            <Sparkles className="w-3 h-3 text-indigo-500" />
            <span>{currentFont.name}</span>
          </span>
        </div>

        {/* Font Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {PRESET_FONTS.map((font) => {
            const isSelected = font.id === selectedFontId;
            return (
              <div
                key={font.id}
                onClick={() => onSelectFont(font.id)}
                className={`p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-sm ring-2 ring-indigo-500/20'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 truncate">
                    {font.family}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">{font.name}</p>
                <div className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 font-normal">กขค 123 ABC</div>
              </div>
            );
          })}

          {customFonts.map((font) => {
            const isSelected = font.id === selectedFontId;
            return (
              <div
                key={font.id}
                onClick={() => onSelectFont(font.id)}
                className={`p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-sm ring-2 ring-indigo-500/20'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 truncate">
                    {font.name}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                </div>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 font-medium">
                  {font.source === 'local_system' ? '💻 ฟอนต์จากเครื่อง' : '📁 ฟอนต์ที่อัปโหลด'}
                </p>
                <div className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 font-normal">กขค 123 ABC</div>
              </div>
            );
          })}
        </div>

        {/* Buttons */}
        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-2.5">
          <HeroButton
            size="sm"
            variant="flat"
            disabled={isQueryingLocal}
            onClick={handleQueryLocalFonts}
            startContent={<Laptop className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
          >
            <span>{isQueryingLocal ? 'กำลังค้นหา...' : 'ดึง Font จากเครื่อง (System Fonts)'}</span>
          </HeroButton>

          <HeroButton
            size="sm"
            variant="success"
            onClick={() => fileInputRef.current?.click()}
            startContent={<Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
          >
            <span>อัปโหลดไฟล์ (.ttf / .otf)</span>
          </HeroButton>

          <input
            ref={fileInputRef}
            type="file"
            accept=".ttf,.otf,.woff"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        {localQueryError && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
            <div>{localQueryError}</div>
          </div>
        )}

        {/* System Font Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="p-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Laptop className="w-5 h-5 text-indigo-500" />
                  <span className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    เลือกฟอนต์จากเครื่องของคุณ ({localSystemFonts.length} รายการ)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="ค้นหาชื่อฟอนต์ เช่น Sukhumvit, TH Sarabun, Angsana..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1 divide-y divide-zinc-100 dark:divide-zinc-800">
                {filteredSystemFonts.length === 0 ? (
                  <div className="text-center py-8 text-zinc-400 text-xs">
                    ไม่พบฟอนต์ที่ตรงกับคำค้นหา
                  </div>
                ) : (
                  filteredSystemFonts.map((font) => {
                    const isLoading = loadingFontName === font.fullName;
                    return (
                      <div
                        key={font.fullName}
                        className="pt-2 flex items-center justify-between p-2 rounded-2xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 truncate">
                            {font.fullName}
                          </p>
                          <span className="text-[11px] text-zinc-400 truncate">
                            {font.family} • {font.style}
                          </span>
                        </div>

                        <HeroButton
                          size="sm"
                          variant="flat"
                          disabled={isLoading}
                          onClick={() => handleSelectSystemFont(font)}
                          className="text-xs"
                        >
                          {isLoading ? 'กำลังโหลด...' : 'เลือกใช้'}
                        </HeroButton>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-3 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-right">
                <HeroButton
                  size="sm"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                >
                  ปิดหน้าต่าง
                </HeroButton>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
