'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { PageRangeRule, PositionSettings, GlobalStyleSettings, FontItem } from '@/lib/types';
import { computeAllPagesData } from '@/lib/pdf-processor';
import { getPdfJs } from '@/lib/pdfjs-worker';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  Download,
  SlidersHorizontal,
  Loader2,
} from 'lucide-react';

interface PdfLivePreviewProps {
  pdfBytes: ArrayBuffer | null;
  totalPages: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  rules: PageRangeRule[];
  positions: PositionSettings;
  styles: GlobalStyleSettings;
  activeFont: FontItem;
  onExport: () => void;
  isProcessing: boolean;
}

export const PdfLivePreview: React.FC<PdfLivePreviewProps> = ({
  pdfBytes,
  totalPages,
  currentPage,
  onPageChange,
  rules,
  positions,
  styles,
  activeFont,
  onExport,
  isProcessing,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<any>(null);
  const renderTaskRef = useRef<any>(null);

  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({ width: 595, height: 842 });
  const [showGuides, setShowGuides] = useState(true);

  const allPagesComputed = computeAllPagesData(totalPages || 1, rules, styles);
  const currentPageData = allPagesComputed[currentPage - 1] || null;

  // 1. Load PDF Document once when pdfBytes change
  useEffect(() => {
    let isCancelled = false;

    async function loadDocument() {
      if (!pdfBytes) {
        pdfDocRef.current = null;
        return;
      }

      try {
        const pdfjs = await getPdfJs();
        const clonedBytes = new Uint8Array(pdfBytes.slice(0));
        const loadingTask = pdfjs.getDocument({ data: clonedBytes });
        const doc = await loadingTask.promise;
        if (!isCancelled) {
          pdfDocRef.current = doc;
          renderCurrentPage(doc, currentPage);
        }
      } catch (err) {
        console.error('Failed to load PDF document into PDF.js:', err);
      }
    }

    loadDocument();

    return () => {
      isCancelled = true;
    };
  }, [pdfBytes]);

  // 2. Render Page whenever currentPage or pdfDoc changes
  async function renderCurrentPage(doc: any, pageNum: number) {
    if (!doc || !canvasRef.current) return;

    try {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      setIsRenderingPage(true);
      const page = await doc.getPage(pageNum);

      const unscaledViewport = page.getViewport({ scale: 1.0 });
      setPageSize({ width: unscaledViewport.width, height: unscaledViewport.height });

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const scale = 1.3 * dpr;
      const viewport = page.getViewport({ scale });

      const canvas = canvasRef.current;
      if (!canvas) return;

      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = '100%';
      canvas.style.height = 'auto';

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };

      const renderTask = page.render(renderContext);
      renderTaskRef.current = renderTask;

      await renderTask.promise;
      renderTaskRef.current = null;
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.warn('PDF.js render warning:', err);
      }
    } finally {
      setIsRenderingPage(false);
    }
  }

  useEffect(() => {
    if (pdfDocRef.current) {
      renderCurrentPage(pdfDocRef.current, currentPage);
    }
  }, [currentPage]);

  const handlePrevPage = () => {
    if (currentPage > 1) {
      onPageChange(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      onPageChange(currentPage + 1);
    }
  };

  const handleZoomIn = () => setZoomLevel((z) => Math.min(z + 0.15, 2.0));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(z - 0.15, 0.5));
  const handleZoomReset = () => setZoomLevel(1.0);

  const topPercent = pageSize.height > 0 ? (positions.topMargin / pageSize.height) * 100 : 5;
  const bottomPercent = pageSize.height > 0 ? (positions.bottomMargin / pageSize.height) * 100 : 5;
  const leftPercent = pageSize.width > 0 ? (positions.leftMargin / pageSize.width) * 100 : 5;
  const rightPercent = pageSize.width > 0 ? (positions.rightMargin / pageSize.width) * 100 : 5;

  const activeRule = currentPageData?.matchedRule;

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl flex flex-col h-full overflow-hidden">
      {/* Top Controls Toolbar */}
      <CardHeader className="p-3 sm:p-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 bg-zinc-50/50 dark:bg-zinc-900/50">
        {/* Pagination Controls */}
        <div className="h-9 flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 px-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/80 shadow-2xs">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={handlePrevPage}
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
                if (!isNaN(val) && val >= 1 && val <= totalPages) {
                  onPageChange(val);
                }
              }}
              className="w-9 h-6 text-center bg-white dark:bg-zinc-700 border border-zinc-200 dark:border-zinc-600 rounded-md text-blue-600 dark:text-blue-400 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 text-xs"
            />
            <span className="text-zinc-400">/ {totalPages || 1}</span>
          </div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={handleNextPage}
            className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs transition-colors cursor-pointer"
            title="หน้าถัดไป"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Zoom, Guide & Download Controls */}
        <div className="flex items-center gap-2">
          <HeroButton
            size="sm"
            variant={showGuides ? 'flat' : 'outline'}
            onClick={() => setShowGuides(!showGuides)}
            className="h-9 rounded-xl px-3 text-xs font-medium shadow-2xs"
            startContent={<SlidersHorizontal className="w-3.5 h-3.5" />}
          >
            <span className="hidden sm:inline">เส้นไกด์</span>
          </HeroButton>

          <div className="h-9 flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 px-1.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/80 shadow-2xs">
            <button
              type="button"
              onClick={handleZoomOut}
              className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 shadow-2xs transition-colors cursor-pointer"
              title="ย่อขนาด"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="font-mono text-xs w-11 text-center text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer font-medium select-none"
              onClick={handleZoomReset}
              title="รีเซ็ตเป็น 100%"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              className="w-6.5 h-6.5 flex items-center justify-center rounded-lg bg-white dark:bg-zinc-700 border border-zinc-200/80 dark:border-zinc-600 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-600 shadow-2xs transition-colors cursor-pointer"
              title="ขยายขนาด"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Icon-Only Download Button */}
          <HeroButton
            size="sm"
            variant="primary"
            disabled={!pdfBytes || isProcessing}
            onClick={onExport}
            className="h-9 w-9 min-w-9 p-0 rounded-xl shadow-xs"
            title={isProcessing ? 'กำลังประมวลผล PDF...' : 'บันทึก & ดาวน์โหลด PDF'}
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <Download className="w-4 h-4 text-white" />
            )}
          </HeroButton>
        </div>
      </CardHeader>

      {/* Main Visual Viewport */}
      <CardContent className="p-4 sm:p-6 overflow-auto bg-zinc-100/70 dark:bg-zinc-950 p-6 flex items-center justify-center relative min-h-[440px]">
        {isRenderingPage && (
          <div className="absolute inset-0 bg-white/50 dark:bg-black/50 backdrop-blur-[1px] flex items-center justify-center z-20">
            <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-lg text-xs font-medium text-zinc-800 dark:text-zinc-200">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>กำลังเรนเดอร์หน้า {currentPage}...</span>
            </div>
          </div>
        )}

        {/* Paper Container - Clean flat border, NO drop shadow */}
        <div
          className="relative bg-white border border-zinc-300 dark:border-zinc-700 rounded-sm transition-transform origin-center select-none overflow-hidden"
          style={{
            transform: `scale(${zoomLevel})`,
            width: `${pageSize.width}px`,
            maxWidth: '100%',
            aspectRatio: `${pageSize.width} / ${pageSize.height}`,
          }}
        >
          {/* Underlying PDF Canvas */}
          <canvas ref={canvasRef} className="block w-full h-full" />

          {/* 1. Header Background Color Banner Overlay */}
          {currentPageData && !currentPageData.isExcluded && positions.headerBgEnabled && (
            <div
              className="absolute pointer-events-none transition-all"
              style={{
                backgroundColor: activeRule?.headerBgColor || positions.headerBgColor || '#f1f5f9',
                opacity: positions.headerBgOpacity ?? 1,
                height: `${((positions.headerBgHeight || 45) / pageSize.height) * 100}%`,
                top: 0,
                left: positions.headerBgFullWidth ? 0 : `${leftPercent}%`,
                right: positions.headerBgFullWidth ? 0 : `${rightPercent}%`,
                borderRadius: positions.headerBgFullWidth ? 0 : '6px',
              }}
            />
          )}

          {/* 2. Footer Background Color Banner Overlay */}
          {currentPageData && !currentPageData.isExcluded && positions.footerBgEnabled && (
            <div
              className="absolute pointer-events-none transition-all"
              style={{
                backgroundColor: activeRule?.footerBgColor || positions.footerBgColor || '#f1f5f9',
                opacity: positions.footerBgOpacity ?? 1,
                height: `${((positions.footerBgHeight || 45) / pageSize.height) * 100}%`,
                bottom: 0,
                left: positions.footerBgFullWidth ? 0 : `${leftPercent}%`,
                right: positions.footerBgFullWidth ? 0 : `${rightPercent}%`,
                borderRadius: positions.footerBgFullWidth ? 0 : '6px',
              }}
            />
          )}

          {/* 3. Live Overlay: Header & Footer Text */}
          {currentPageData && !currentPageData.isExcluded && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                fontFamily: activeFont.family || 'inherit',
                color: styles.textColor,
                fontSize: `${styles.fontSize * 1.33}px`,
                opacity: styles.opacity,
              }}
            >
              {/* Header Box */}
              <div
                className={`absolute transition-all ${
                  showGuides ? 'ring-1 ring-blue-500/40 bg-blue-500/5' : ''
                }`}
                style={{
                  top: `${topPercent}%`,
                  left: `${leftPercent}%`,
                  right: `${rightPercent}%`,
                }}
              >
                <div className="flex items-center justify-between relative px-1">
                  <div className="text-left font-normal truncate max-w-[33%]">
                    {currentPageData.headerLeft}
                  </div>
                  <div className="text-center font-normal truncate max-w-[34%]">
                    {currentPageData.headerCenter}
                  </div>
                  <div className="text-right font-normal truncate max-w-[33%]">
                    {currentPageData.headerRight}
                  </div>
                </div>

                {positions.showDividers &&
                  (currentPageData.headerLeft || currentPageData.headerCenter || currentPageData.headerRight) && (
                    <div
                      className="mt-1 w-full"
                      style={{
                        height: `${positions.dividerWidth || 1}px`,
                        backgroundColor: positions.dividerColor || '#cbd5e1',
                      }}
                    />
                  )}
              </div>

              {/* Footer Box */}
              <div
                className={`absolute transition-all ${
                  showGuides ? 'ring-1 ring-blue-500/40 bg-blue-500/5' : ''
                }`}
                style={{
                  bottom: `${bottomPercent}%`,
                  left: `${leftPercent}%`,
                  right: `${rightPercent}%`,
                }}
              >
                {positions.showDividers &&
                  (currentPageData.footerLeft || currentPageData.footerCenter || currentPageData.footerRight) && (
                    <div
                      className="mb-1 w-full"
                      style={{
                        height: `${positions.dividerWidth || 1}px`,
                        backgroundColor: positions.dividerColor || '#cbd5e1',
                      }}
                    />
                  )}

                <div className="flex items-center justify-between relative px-1">
                  <div className="text-left font-normal truncate max-w-[33%]">
                    {currentPageData.footerLeft}
                  </div>
                  <div className="text-center font-normal truncate max-w-[34%] font-medium">
                    {currentPageData.footerCenter}
                  </div>
                  <div className="text-right font-normal truncate max-w-[33%]">
                    {currentPageData.footerRight}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!pdfBytes && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-zinc-50 dark:bg-zinc-900">
              <FileText className="w-10 h-10 text-zinc-300 dark:text-zinc-700 mb-2" />
              <p className="text-xs font-medium text-zinc-400">กรุณาเลือกไฟล์ PDF เพื่อดูตัวอย่าง</p>
            </div>
          )}
        </div>
      </CardContent>

      {/* Footer Info */}
      <CardFooter className="p-3 sm:p-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
        <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
          <span>ความยาว: <strong>{totalPages} หน้า</strong></span>
          <span>•</span>
          <span>ฟอนต์: <strong>{activeFont.name}</strong></span>
        </div>
        <div className="text-[11px] text-zinc-400">
          หน้า {currentPage} จาก {totalPages || 1}
        </div>
      </CardFooter>
    </Card>
  );
};
