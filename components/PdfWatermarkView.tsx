'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { WatermarkSettings, FontItem } from '@/lib/types';
import { applyWatermarkToPdf, parsePageScope } from '@/lib/pdf-watermark';
import { PRESET_FONTS } from '@/lib/font-manager';
import { getPdfJs } from '@/lib/pdfjs-worker';
import {
  Droplets,
  FileUp,
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Type,
  LayoutGrid,
  RotateCw,
  Palette,
  FileText,
} from 'lucide-react';

const PRESET_WATERMARK_TEXTS = [
  'ร่าง / DRAFT',
  'ห้ามเผยแพร่',
  'สำเนาถูกต้อง',
  'เอกสารลับ',
  'CONFIDENTIAL',
  'ตัวอย่าง / SAMPLE',
];

const PRESET_COLORS = [
  { label: 'Slate Gray', hex: '#94a3b8' },
  { label: 'Red / แดง', hex: '#ef4444' },
  { label: 'Blue / น้ำเงิน', hex: '#3b82f6' },
  { label: 'Amber / ส้ม', hex: '#f59e0b' },
  { label: 'Emerald / เขียว', hex: '#10b981' },
  { label: 'Dark / ดำ', hex: '#18181b' },
];

export const PdfWatermarkView: React.FC = () => {
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const [watermark, setWatermark] = useState<WatermarkSettings>({
    text: 'ร่าง / DRAFT',
    pattern: 'diagonal',
    fontSize: 52,
    opacity: 0.18,
    color: '#94a3b8',
    fontId: 'sarabun',
    scope: 'all',
    customPages: '',
    angle: -45,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<any>(null);
  const pdfDocRef = useRef<any>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('กรุณาเลือกไฟล์เอกสาร PDF (.pdf) เท่านั้น');
      return;
    }

    setIsLoadingPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const pages = doc.getPageCount();

      setPdfBytes(buffer);
      setFileName(file.name);
      setTotalPages(pages);
      setCurrentPage(1);
    } catch (err) {
      console.error('Error loading PDF:', err);
      alert('ไม่สามารถเปิดไฟล์ PDF นี้ได้');
    } finally {
      setIsLoadingPdf(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // PDF.js rendering for base PDF page
  useEffect(() => {
    if (!pdfBytes) return;

    let isCancelled = false;

    async function renderPage() {
      try {
        const pdfjs = await getPdfJs();
        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes!.slice(0)) });
        const doc = await loadingTask.promise;
        if (isCancelled) return;
        pdfDocRef.current = doc;

        const page = await doc.getPage(currentPage);
        if (isCancelled) return;

        const viewport = page.getViewport({ scale: 1.5 * zoomLevel });
        const canvas = canvasRef.current;
        if (!canvas) return;

        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch (e) {}
        }

        const renderContext = {
          canvas,
          canvasContext: context,
          viewport: viewport,
        };

        const renderTask = page.render(renderContext as any);
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('Render page error:', err);
        }
      }
    }

    renderPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch (e) {}
      }
    };
  }, [pdfBytes, currentPage, zoomLevel]);

  const activePagesSet = parsePageScope(watermark.scope, watermark.customPages, totalPages || 1);
  const isWatermarkOnCurrentPage = activePagesSet.has(currentPage);

  const handleExportWatermarkedPdf = async () => {
    if (!pdfBytes) return;

    try {
      setIsProcessing(true);
      const fontsMap = new Map<string, FontItem>();
      for (const f of PRESET_FONTS) {
        fontsMap.set(f.id, f);
      }

      const watermarkedBytes = await applyWatermarkToPdf({
        pdfBytes,
        watermark,
        fontsMap,
      });

      const blob = new Blob([watermarkedBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const baseName = fileName ? fileName.replace(/\.pdf$/i, '') : 'document';
      link.href = url;
      link.download = `${baseName}_watermarked.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Watermark export error:', err);
      alert('เกิดข้อผิดพลาดในการใส่ลายน้ำ');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column Controls */}
      <div className="lg:col-span-5 space-y-4">
        {/* Import Box */}
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden">
          <CardContent className="p-3">
            {fileName ? (
              <div className="flex items-center justify-between gap-3 p-2.5 bg-blue-50/40 dark:bg-blue-950/20 rounded-xl border border-blue-200/80 dark:border-blue-900/60">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 truncate block">
                      {fileName}
                    </span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      {totalPages} หน้า
                    </span>
                  </div>
                </div>

                <HeroButton
                  size="sm"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg text-xs shrink-0"
                >
                  <span>เปลี่ยนไฟล์</span>
                </HeroButton>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 bg-zinc-50/70 dark:bg-zinc-850/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer group shadow-2xs"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileUp className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                    {isLoadingPdf ? 'กำลังโหลด PDF...' : 'Import file PDF'}
                  </span>
                  <span className="text-[10px] text-zinc-400 block">
                    คลิกเพื่อเลือกไฟล์ที่ต้องการใส่ลายน้ำ
                  </span>
                </div>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />
          </CardContent>
        </Card>

        {/* Watermark Configuration Card */}
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center gap-2.5 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Droplets className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                ตั้งค่าลายน้ำ (Watermark)
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                กำหนดข้อความ ลายเส้น มุมเอียง และความโปร่งใส
              </p>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-5 space-y-5">
            {/* Watermark Text Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                ข้อความลายน้ำ
              </label>
              <input
                type="text"
                value={watermark.text}
                onChange={(e) => setWatermark((prev) => ({ ...prev, text: e.target.value }))}
                placeholder="พิมพ์ข้อความลายน้ำ เช่น ร่าง, สำเนาถูกต้อง..."
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-zinc-900 dark:text-zinc-100"
              />

              {/* Preset Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_WATERMARK_TEXTS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setWatermark((prev) => ({ ...prev, text: t }))}
                    className="px-2 py-1 rounded-lg text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950 dark:hover:text-blue-300 border border-zinc-200 dark:border-zinc-700 transition-colors cursor-pointer"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Pattern Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                รูปแบบการจัดวาง
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setWatermark((prev) => ({ ...prev, pattern: 'diagonal', angle: -45 }))}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    watermark.pattern === 'diagonal'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                  <span className="text-[11px] font-semibold">เอียงทะแยง 45°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWatermark((prev) => ({ ...prev, pattern: 'horizontal', angle: 0 }))}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    watermark.pattern === 'horizontal'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100'
                  }`}
                >
                  <Type className="w-4 h-4" />
                  <span className="text-[11px] font-semibold">กึ่งกลางแนวนอน</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWatermark((prev) => ({ ...prev, pattern: 'grid', angle: -30 }))}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                    watermark.pattern === 'grid'
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span className="text-[11px] font-semibold">ลายน้ำซ้ำทั้งหน้า</span>
                </button>
              </div>
            </div>

            {/* Font Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                แบบอักษร (ฟอนต์)
              </label>
              <select
                value={watermark.fontId}
                onChange={(e) => setWatermark((prev) => ({ ...prev, fontId: e.target.value }))}
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {PRESET_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Size & Opacity Sliders */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">ขนาดฟอนต์</span>
                  <span className="font-mono text-zinc-500">{watermark.fontSize} pt</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={120}
                  step={2}
                  value={watermark.fontSize}
                  onChange={(e) =>
                    setWatermark((prev) => ({ ...prev, fontSize: parseInt(e.target.value, 10) }))
                  }
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">ความจาง/ทึบ</span>
                  <span className="font-mono text-zinc-500">
                    {Math.round(watermark.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.8}
                  step={0.01}
                  value={watermark.opacity}
                  onChange={(e) =>
                    setWatermark((prev) => ({ ...prev, opacity: parseFloat(e.target.value) }))
                  }
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>

            {/* Color Selection */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">สีลายน้ำ</span>
                <span className="font-mono text-[11px] text-zinc-400">{watermark.color}</span>
              </div>
              <div className="flex items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setWatermark((prev) => ({ ...prev, color: c.hex }))}
                    className={`w-7 h-7 rounded-xl border-2 transition-transform cursor-pointer shadow-2xs ${
                      watermark.color === c.hex
                        ? 'border-blue-500 scale-110 ring-2 ring-blue-500/20'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                  />
                ))}
                <input
                  type="color"
                  value={watermark.color}
                  onChange={(e) => setWatermark((prev) => ({ ...prev, color: e.target.value }))}
                  className="w-8 h-8 rounded-lg cursor-pointer border border-zinc-200 dark:border-zinc-700 p-0.5 bg-white dark:bg-zinc-800"
                />
              </div>
            </div>

            {/* Page Scope Selection */}
            <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                หน้าที่ต้องการใส่ลายน้ำ
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'all', label: 'ทุกหน้า' },
                  { id: 'odd', label: 'หน้าคี่' },
                  { id: 'even', label: 'หน้าคู่' },
                  { id: 'custom', label: 'กำหนดเอง' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setWatermark((prev) => ({ ...prev, scope: s.id as any }))}
                    className={`py-1.5 px-2 rounded-xl text-xs font-medium text-center border transition-all cursor-pointer ${
                      watermark.scope === s.id
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 shadow-xs'
                        : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {watermark.scope === 'custom' && (
                <input
                  type="text"
                  placeholder="เช่น 1-5, 8, 10"
                  value={watermark.customPages}
                  onChange={(e) =>
                    setWatermark((prev) => ({ ...prev, customPages: e.target.value }))
                  }
                  className="w-full px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 mt-1"
                />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Column Preview */}
      <div className="lg:col-span-7">
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl flex flex-col h-full overflow-hidden">
          {/* Top Preview Controls */}
          <CardHeader className="p-3 sm:p-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 bg-zinc-50/50 dark:bg-zinc-900/50">
            {/* Pagination Controls */}
            <div className="h-9 flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 px-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/80 shadow-2xs">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs transition-colors cursor-pointer"
                title="หน้าก่อนหน้า"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-1 px-1 font-semibold text-xs text-zinc-700 dark:text-zinc-200">
                <span>หน้า</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages || 1}
                  value={currentPage}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val) && val >= 1 && val <= (totalPages || 1)) {
                      setCurrentPage(val);
                    }
                  }}
                  className="w-9 h-6 text-center bg-white dark:bg-zinc-700 border border-zinc-200 dark:border-zinc-600 rounded-md text-blue-600 dark:text-blue-400 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
                />
                <span className="text-zinc-400">/ {totalPages || 1}</span>
              </div>

              <button
                type="button"
                disabled={currentPage >= (totalPages || 1)}
                onClick={() => setCurrentPage((p) => Math.min(totalPages || 1, p + 1))}
                className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs transition-colors cursor-pointer"
                title="หน้าถัดไป"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="h-9 flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 px-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/80 shadow-2xs">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.15))}
                className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 shadow-2xs transition-colors cursor-pointer"
                title="ย่อขนาด"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="font-mono text-xs w-11 text-center text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer font-medium select-none"
                onClick={() => setZoomLevel(1)}
                title="รีเซ็ต 100%"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.15))}
                className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 shadow-2xs transition-colors cursor-pointer"
                title="ขยายขนาด"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </CardHeader>

          {/* Viewport with Canvas & Watermark Overlay */}
          <CardContent className="p-4 sm:p-6 overflow-auto bg-zinc-100/70 dark:bg-zinc-950 flex items-center justify-center relative min-h-[460px]">
            {pdfBytes ? (
              <div className="relative border border-zinc-300 dark:border-zinc-700 rounded-sm bg-white overflow-hidden select-none">
                <canvas ref={canvasRef} className="block max-w-full h-auto" />

                {/* Simulated Watermark Overlay on Canvas */}
                {isWatermarkOnCurrentPage && watermark.text && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
                    {watermark.pattern === 'horizontal' ? (
                      <div
                        style={{
                          color: watermark.color,
                          opacity: watermark.opacity,
                          fontSize: `${watermark.fontSize * 1.5 * zoomLevel}px`,
                          fontWeight: 'bold',
                        }}
                        className="font-bold select-none text-center"
                      >
                        {watermark.text}
                      </div>
                    ) : watermark.pattern === 'grid' ? (
                      <div className="absolute inset-0 grid grid-cols-2 grid-rows-3 gap-8 p-6 items-center justify-center">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <div
                            key={idx}
                            style={{
                              color: watermark.color,
                              opacity: watermark.opacity,
                              fontSize: `${watermark.fontSize * 0.9 * zoomLevel}px`,
                              transform: `rotate(${watermark.angle}deg)`,
                              fontWeight: 'bold',
                            }}
                            className="font-bold select-none text-center truncate whitespace-nowrap"
                          >
                            {watermark.text}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        style={{
                          color: watermark.color,
                          opacity: watermark.opacity,
                          fontSize: `${watermark.fontSize * 1.5 * zoomLevel}px`,
                          transform: `rotate(${watermark.angle}deg)`,
                          fontWeight: 'bold',
                        }}
                        className="font-bold select-none text-center whitespace-nowrap"
                      >
                        {watermark.text}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center text-zinc-400">
                <FileText className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  กรุณาเลือกไฟล์ PDF ทางด้านซ้ายเพื่อดูตัวอย่างลายน้ำ
                </p>
              </div>
            )}
          </CardContent>

          {/* Export Footer */}
          <CardFooter className="p-3.5 sm:p-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {totalPages > 0 && (
                <span>
                  จะใส่ลายน้ำ <strong>{activePagesSet.size}</strong> จาก {totalPages} หน้า
                </span>
              )}
            </div>

            <HeroButton
              variant="primary"
              size="md"
              disabled={!pdfBytes || isProcessing}
              onClick={handleExportWatermarkedPdf}
              className="w-full sm:w-auto shadow-md shadow-blue-500/25 px-5 py-2.5 rounded-2xl"
              startContent={
                isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Download className="w-4 h-4 text-white" />
                )
              }
            >
              <span>{isProcessing ? 'กำลังประมวลผล...' : 'บันทึก & ดาวน์โหลด PDF ลายน้ำ'}</span>
            </HeroButton>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
