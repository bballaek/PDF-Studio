'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { splitPdfAllPages, extractSelectedPages, splitByRanges } from '@/lib/pdf-splitter';
import { getPdfJs } from '@/lib/pdfjs-worker';
import {
  Scissors,
  FileUp,
  Download,
  Loader2,
  FileText,
  CheckCircle2,
  RotateCw,
  ZoomIn,
  Trash2,
  FolderArchive,
  RefreshCw,
  X,
} from 'lucide-react';

interface ThumbnailItem {
  pageNum: number;
  dataUrl: string;
  rotation: number; // 0, 90, 180, 270
}

export const PdfSplitterView: React.FC = () => {
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [rotations, setRotations] = useState<Map<number, number>>(new Map());
  const [thumbnails, setThumbnails] = useState<ThumbnailItem[]>([]);
  const [isRenderingThumbnails, setIsRenderingThumbnails] = useState<boolean>(false);

  const [splitAction, setSplitAction] = useState<'selected' | 'all' | 'ranges'>('selected');
  const [rangesInput, setRangesInput] = useState<string>('1-5, 6-10');
  const [asSeparateZip, setAsSeparateZip] = useState<boolean>(false);

  // Drag & drop state for visual page reordering
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Modal zoom
  const [previewModalUrl, setPreviewModalUrl] = useState<{ url: string; page: number; rotation: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCardDragStart = (index: number, e: React.DragEvent) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleCardDragOver = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleCardDrop = (targetIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    setThumbnails((prev) => {
      const next = [...prev];
      const [draggedItem] = next.splice(draggedIndex, 1);
      next.splice(targetIndex, 0, draggedItem);
      return next;
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleCardDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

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
      setRotations(new Map());

      // Select all by default
      const all = new Set<number>();
      for (let i = 1; i <= pages; i++) all.add(i);
      setSelectedPages(all);

      if (pages > 10) {
        const mid = Math.floor(pages / 2);
        setRangesInput(`1-${mid}, ${mid + 1}-${pages}`);
      } else {
        setRangesInput(`1-${Math.max(1, Math.floor(pages / 2))}, ${Math.max(1, Math.floor(pages / 2)) + 1}-${pages}`);
      }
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

  // Render visual page thumbnails
  useEffect(() => {
    if (!pdfBytes || totalPages === 0) return;

    let isCancelled = false;

    async function renderAllThumbnails() {
      try {
        setIsRenderingThumbnails(true);
        const pdfjs = await getPdfJs();
        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes!.slice(0)) });
        const doc = await loadingTask.promise;
        if (isCancelled) return;

        const results: ThumbnailItem[] = [];

        for (let i = 1; i <= totalPages; i++) {
          if (isCancelled) return;
          const page = await doc.getPage(i);
          const viewport = page.getViewport({ scale: 0.45 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const context = canvas.getContext('2d');

          if (context) {
            await page.render({
              canvas,
              canvasContext: context,
              viewport,
            } as any).promise;

            results.push({
              pageNum: i,
              dataUrl: canvas.toDataURL('image/jpeg', 0.85),
              rotation: 0,
            });
          }
        }

        if (!isCancelled) {
          setThumbnails(results);
        }
      } catch (err) {
        console.error('Error rendering thumbnails:', err);
      } finally {
        if (!isCancelled) {
          setIsRenderingThumbnails(false);
        }
      }
    }

    renderAllThumbnails();

    return () => {
      isCancelled = true;
    };
  }, [pdfBytes, totalPages]);

  const togglePageSelection = (pageNum: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) {
        next.delete(pageNum);
      } else {
        next.add(pageNum);
      }
      return next;
    });
  };

  const handleRotatePage = (pageNum: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setRotations((prev) => {
      const next = new Map(prev);
      const current = next.get(pageNum) || 0;
      next.set(pageNum, (current + 90) % 360);
      return next;
    });
  };

  const handleRotateAll = () => {
    setRotations((prev) => {
      const next = new Map();
      for (let i = 1; i <= totalPages; i++) {
        const current = prev.get(i) || 0;
        next.set(i, (current + 90) % 360);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    const all = new Set<number>();
    for (let i = 1; i <= totalPages; i++) all.add(i);
    setSelectedPages(all);
  };

  const handleClearSelection = () => {
    setSelectedPages(new Set());
  };

  const handleSelectOdd = () => {
    const odd = new Set<number>();
    for (let i = 1; i <= totalPages; i += 2) odd.add(i);
    setSelectedPages(odd);
  };

  const handleSelectEven = () => {
    const even = new Set<number>();
    for (let i = 2; i <= totalPages; i += 2) even.add(i);
    setSelectedPages(even);
  };

  const handleExecuteSplit = async () => {
    if (!pdfBytes) return;

    try {
      setIsProcessing(true);
      const cleanName = fileName || 'document.pdf';

      if (splitAction === 'all') {
        const zipBlob = await splitPdfAllPages(pdfBytes, cleanName, rotations);
        const url = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${cleanName.replace(/\.pdf$/i, '')}_all_pages.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (splitAction === 'ranges') {
        const zipBlob = await splitByRanges(pdfBytes, rangesInput, cleanName, rotations);
        const url = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${cleanName.replace(/\.pdf$/i, '')}_ranges.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        // Selected pages
        const pagesArr = Array.from(selectedPages);
        if (pagesArr.length === 0) {
          alert('กรุณาเลือกหน้าที่ต้องการแยกอย่างน้อย 1 หน้า');
          return;
        }

        const { blob, isZip, downloadName } = await extractSelectedPages(
          pdfBytes,
          pagesArr,
          asSeparateZip,
          cleanName,
          rotations
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = downloadName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (err: any) {
      console.error('Split error:', err);
      alert(err.message || 'เกิดข้อผิดพลาดในการแยกไฟล์');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Top Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-200/60 dark:border-blue-800/60">
          <Scissors className="w-3.5 h-3.5" />
          <span>เครื่องมือแยกไฟล์ PDF</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          แยกหน้าเอกสาร PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          คลิกเลือกหน้าที่ต้องการแยก หมุนหน้าเอกสาร และดาวน์โหลดเป็น PDF หรือ ZIP
        </p>
      </div>

      {/* PDF Input Box */}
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
                disabled={isLoadingPdf}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 rounded-lg text-xs shrink-0"
                startContent={<RefreshCw className="w-3.5 h-3.5 text-zinc-500" />}
              >
                <span>เปลี่ยนไฟล์</span>
              </HeroButton>
            </div>
          ) : (
            <button
              type="button"
              disabled={isLoadingPdf}
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 bg-zinc-50/70 dark:bg-zinc-850/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer group shadow-2xs"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                <FileUp className="w-4 h-4" />
              </div>
              <div className="text-left">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                  {isLoadingPdf ? 'กำลังโหลด PDF...' : 'Import file PDF'}
                </span>
                <span className="text-[10px] text-zinc-400 block">
                  คลิกเพื่อเลือกไฟล์ PDF ที่ต้องการแยกหน้า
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

      {/* Visual Page Grid Section */}
      {pdfBytes && (
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
          {/* Top Actions Toolbar */}
          <CardHeader className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200 mr-1">
                เลือก ({selectedPages.size}/{totalPages} หน้า):
              </span>
              <button
                type="button"
                onClick={handleSelectAll}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-700 dark:text-zinc-300 font-medium cursor-pointer"
              >
                เลือกทั้งหมด
              </button>
              <button
                type="button"
                onClick={handleSelectOdd}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-700 dark:text-zinc-300 font-medium cursor-pointer"
              >
                หน้าคี่
              </button>
              <button
                type="button"
                onClick={handleSelectEven}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-700 dark:text-zinc-300 font-medium cursor-pointer"
              >
                หน้าคู่
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-red-600 dark:text-red-400 font-medium cursor-pointer"
              >
                ล้าง
              </button>
              <button
                type="button"
                onClick={handleRotateAll}
                className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>หมุนทุกหน้า</span>
              </button>
            </div>

            {/* Split Mode Selector */}
            <div className="flex items-center gap-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSplitAction('selected')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  splitAction === 'selected'
                    ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                หน้าที่เลือก ({selectedPages.size})
              </button>
              <button
                type="button"
                onClick={() => setSplitAction('ranges')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  splitAction === 'ranges'
                    ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                กำหนดช่วง
              </button>
              <button
                type="button"
                onClick={() => setSplitAction('all')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  splitAction === 'all'
                    ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                แยกทุกหน้า (.ZIP)
              </button>
            </div>
          </CardHeader>

          {/* Sub-toolbar for Ranges or Zip Option */}
          {splitAction === 'ranges' && (
            <div className="px-5 py-3 bg-blue-50/50 dark:bg-blue-950/20 border-b border-blue-100 dark:border-blue-900/40 flex items-center gap-3">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 shrink-0">
                ระบุช่วงหน้า:
              </span>
              <input
                type="text"
                value={rangesInput}
                onChange={(e) => setRangesInput(e.target.value)}
                placeholder="เช่น 1-5, 6-10, 11-20"
                className="w-64 px-3 py-1 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <span className="text-[11px] text-zinc-400">
                จะแยกตามช่วงที่ระบุและบีบอัดเป็นไฟล์ .ZIP
              </span>
            </div>
          )}

          {splitAction === 'selected' && (
            <div className="px-5 py-2.5 bg-zinc-50 dark:bg-zinc-850/40 border-b border-zinc-100 dark:border-zinc-800 flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={asSeparateZip}
                  onChange={(e) => setAsSeparateZip(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>แยกหน้าที่เลือกออกเป็นไฟล์เดี่ยว (ไฟล์ละ 1 หน้าใน .ZIP)</span>
              </label>
            </div>
          )}

          {/* Visual Grid Matrix */}
          <CardContent className="p-4 sm:p-6 min-h-[360px] bg-zinc-100/60 dark:bg-zinc-950">
            {isRenderingThumbnails && thumbnails.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-16 text-center text-zinc-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  กำลังสร้างภาพตัวอย่างหน้าเอกสารทั้งหมด {totalPages} หน้า...
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {thumbnails.map((item, index) => {
                  const isSelected = selectedPages.has(item.pageNum);
                  const rot = rotations.get(item.pageNum) || 0;
                  const isDragging = draggedIndex === index;
                  const isDragOver = dragOverIndex === index;

                  return (
                    <div
                      key={item.pageNum}
                      draggable={true}
                      onDragStart={(e) => handleCardDragStart(index, e)}
                      onDragOver={(e) => handleCardDragOver(index, e)}
                      onDrop={(e) => handleCardDrop(index, e)}
                      onDragEnd={handleCardDragEnd}
                      onClick={() => togglePageSelection(item.pageNum)}
                      className={`relative bg-white dark:bg-zinc-850 rounded-2xl border p-3 flex flex-col items-center select-none transition-all duration-150 cursor-grab active:cursor-grabbing shadow-xs hover:shadow-md group ${
                        isDragging
                          ? 'opacity-30 scale-95 border-dashed border-blue-500'
                          : isDragOver
                          ? 'border-blue-500 ring-2 ring-blue-500/40 scale-105 shadow-lg'
                          : isSelected
                          ? 'border-zinc-800 dark:border-white ring-2 ring-zinc-800/20 dark:ring-white/20'
                          : 'border-zinc-200 dark:border-zinc-700/80 hover:border-blue-400 opacity-60 hover:opacity-100'
                      }`}
                    >
                      {/* Selected Circular Green Checkmark at Top-Left */}
                      {isSelected && (
                        <div className="absolute -top-2 -left-2 z-10 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                          <CheckCircle2 className="w-4 h-4 text-white fill-emerald-500 stroke-white" />
                        </div>
                      )}

                      {/* Floating Action Bar (Top-Right on Hover) */}
                      <div
                        className="absolute top-1.5 right-1.5 z-20 opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-zinc-800 shadow-md border border-zinc-200 dark:border-zinc-700 rounded-xl flex items-center overflow-hidden divide-x divide-zinc-100 dark:divide-zinc-700"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewModalUrl({ url: item.dataUrl, page: item.pageNum, rotation: rot });
                          }}
                          className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
                          title="ดูภาพขยาย"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleRotatePage(item.pageNum, e)}
                          className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
                          title="หมุน 90°"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Paper Preview Container */}
                      <div className="w-full aspect-[1/1.4] bg-zinc-50 dark:bg-zinc-900 rounded-lg p-1.5 flex items-center justify-center overflow-hidden border border-zinc-200/60 dark:border-zinc-700/60 shadow-2xs">
                        <img
                          src={item.dataUrl}
                          alt={`หน้า ${item.pageNum}`}
                          style={{ transform: `rotate(${rot}deg)` }}
                          className="max-h-full max-w-full object-contain rounded-xs transition-transform duration-200 shadow-xs"
                        />
                      </div>

                      {/* Page Number Centered Below Card */}
                      <div className="mt-2.5 text-center font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {item.pageNum}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>

          {/* Export Footer */}
          <CardFooter className="p-4 sm:p-5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {splitAction === 'selected' && (
                <span>เลือกแล้ว <strong>{selectedPages.size}</strong> จาก {totalPages} หน้า</span>
              )}
              {splitAction === 'ranges' && <span>แยกตามช่วงหน้า: <code>{rangesInput}</code></span>}
              {splitAction === 'all' && <span>แยกทุกหน้าทั้งหมด {totalPages} ไฟล์</span>}
            </div>

            <HeroButton
              variant="primary"
              size="md"
              disabled={isProcessing || (splitAction === 'selected' && selectedPages.size === 0)}
              onClick={handleExecuteSplit}
              className="w-full sm:w-auto shadow-md shadow-blue-500/25 px-6 rounded-2xl"
              startContent={
                isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Download className="w-4 h-4 text-white" />
                )
              }
            >
              <span>
                {isProcessing
                  ? 'กำลังแยกไฟล์...'
                  : splitAction === 'all' || asSeparateZip || splitAction === 'ranges'
                  ? 'แยกไฟล์ & ดาวน์โหลด ZIP'
                  : `แยกและดาวน์โหลด PDF (${selectedPages.size} หน้า)`}
              </span>
            </HeroButton>
          </CardFooter>
        </Card>
      )}

      {/* Preview Modal */}
      {previewModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 select-none"
          onClick={() => setPreviewModalUrl(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-3xl p-5 max-w-2xl w-full max-h-[90vh] flex flex-col items-center gap-4 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                ตัวอย่างหน้า {previewModalUrl.page}
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-2">
              <img
                src={previewModalUrl.url}
                alt={`หน้า ${previewModalUrl.page}`}
                style={{ transform: `rotate(${previewModalUrl.rotation}deg)` }}
                className="max-h-[70vh] w-auto object-contain border border-zinc-200 dark:border-zinc-700 rounded-lg shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
