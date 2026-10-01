'use client';

import React, { useState, useRef } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { MergePageItem, mergePdfPages } from '@/lib/pdf-merger';
import { getPdfJs } from '@/lib/pdfjs-worker';
import {
  Layers,
  FilePlus2,
  Trash2,
  RotateCw,
  Copy,
  ZoomIn,
  Download,
  Loader2,
  FileText,
  AlertCircle,
  X,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';

const FILE_BADGE_COLORS = [
  'bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-300 border-pink-200 dark:border-pink-800',
  'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300 border-violet-200 dark:border-violet-800',
  'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/70 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
];

interface PdfMergerViewProps {
  onMergeSuccess?: (mergedBytes: ArrayBuffer, name: string, pageCount: number) => void;
}

export const PdfMergerView: React.FC<PdfMergerViewProps> = ({ onMergeSuccess }) => {
  const [pages, setPages] = useState<MergePageItem[]>([]);
  const [fileBuffers] = useState<Map<string, ArrayBuffer>>(new Map());
  const [fileNamesMap] = useState<Map<string, string>>(new Map());
  const [fileCount, setFileCount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Drag & drop state for visual page reordering
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Zoom Modal
  const [previewModal, setPreviewModal] = useState<{ url: string; page: number; fileName: string; rotation: number } | null>(null);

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

    setPages((prev) => {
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

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMessage(null);
    setIsLoadingFiles(true);

    try {
      const pdfjs = await getPdfJs();
      const newPagesList: MergePageItem[] = [];

      for (let fIdx = 0; fIdx < files.length; fIdx++) {
        const file = files[fIdx];
        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
          continue;
        }

        const fileId = `file-${Date.now()}-${Math.random().toString(36).substr(2, 7)}`;
        const buffer = await file.arrayBuffer();
        fileBuffers.set(fileId, buffer.slice(0));
        fileNamesMap.set(fileId, file.name);

        const badgeColor = FILE_BADGE_COLORS[(fileCount + fIdx) % FILE_BADGE_COLORS.length];

        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) });
        const doc = await loadingTask.promise;
        const pageTotal = doc.numPages;

        for (let pNum = 1; pNum <= pageTotal; pNum++) {
          const page = await doc.getPage(pNum);
          const viewport = page.getViewport({ scale: 0.45 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const context = canvas.getContext('2d');

          let dataUrl = '';
          if (context) {
            await page.render({
              canvas,
              canvasContext: context,
              viewport,
            } as any).promise;
            dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          }

          newPagesList.push({
            id: `page-${fileId}-${pNum}-${Math.random().toString(36).substr(2, 5)}`,
            fileId,
            fileName: file.name,
            fileColor: badgeColor,
            pageIndex: pNum - 1,
            displayPageNumber: pNum,
            dataUrl,
            rotation: 0,
          });
        }
      }

      setFileCount((prev) => prev + files.length);
      setPages((prev) => [...prev, ...newPagesList]);
    } catch (err: any) {
      console.error('Error loading files for merge:', err);
      setErrorMessage('ไม่สามารถอ่านหน้าเอกสาร PDF บางไฟล์ได้');
    } finally {
      setIsLoadingFiles(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRotatePage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const handleDuplicatePage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const target = prev[idx];
      const copy: MergePageItem = {
        ...target,
        id: `page-dup-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleDeletePage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPages((prev) => prev.filter((p) => p.id !== id));
  };

  const handleMovePage = (index: number, direction: 'left' | 'right', e: React.MouseEvent) => {
    e.stopPropagation();
    setPages((prev) => {
      const next = [...prev];
      const targetIdx = direction === 'left' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= next.length) return prev;
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const handleRotateAll = () => {
    setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })));
  };

  const handleClearAll = () => {
    setPages([]);
    fileBuffers.clear();
    fileNamesMap.clear();
    setFileCount(0);
    setErrorMessage(null);
  };

  const handleMergeAndDownload = async () => {
    if (pages.length === 0) {
      setErrorMessage('กรุณาเพิ่มไฟล์ PDF อย่างน้อย 1 ไฟล์');
      return;
    }

    try {
      setIsProcessing(true);
      setErrorMessage(null);

      const mergedBytes = await mergePdfPages(pages, fileBuffers);
      const blob = new Blob([mergedBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `merged_document_${pages.length}_pages.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      if (onMergeSuccess) {
        onMergeSuccess(mergedBytes.buffer as ArrayBuffer, `merged_document_${pages.length}_pages.pdf`, pages.length);
      }
    } catch (err: any) {
      console.error('Merge error:', err);
      setErrorMessage(err.message || 'เกิดข้อผิดพลาดในการรวมไฟล์');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-6">
      {/* Top Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-200/60 dark:border-blue-800/60">
          <Layers className="w-3.5 h-3.5" />
          <span>เครื่องมือรวมไฟล์ PDF</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          รวมไฟล์ PDF แบบจัดเรียงหน้า
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          อัปโหลดหลายไฟล์ จัดเรียงลำดับหน้าอิสระ หมุนหน้า คัดลอก หรือลบหน้าก่อนรวมเป็นไฟล์เดียว
        </p>
      </div>

      {/* Upload Box */}
      <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden">
        <CardContent className="p-3">
          <button
            type="button"
            disabled={isLoadingFiles}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilesSelected(e.dataTransfer.files);
            }}
            className="w-full flex items-center justify-center gap-2.5 py-4 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 bg-zinc-50/70 dark:bg-zinc-850/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer group shadow-2xs"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FilePlus2 className="w-4 h-4" />
            </div>
            <div className="text-left">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                {isLoadingFiles ? 'กำลังอ่านและโหลดหน้าเอกสาร...' : 'คลิกเพื่อเลือกไฟล์ PDF หรือลากไฟล์มาวาง'}
              </span>
              <span className="text-[10px] text-zinc-400 block">
                สามารถเลือกและเพิ่มได้หลายไฟล์ (.pdf)
              </span>
            </div>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />

          {errorMessage && (
            <div className="mt-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Visual Pages Matrix */}
      {pages.length > 0 && (
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
          {/* Top Grid Toolbar */}
          <CardHeader className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                หน้าเอกสารทั้งหมด ({pages.length} หน้า)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                จาก {fileCount} ไฟล์
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <HeroButton
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 rounded-xl px-3"
                startContent={<FilePlus2 className="w-3.5 h-3.5" />}
              >
                <span>เพิ่มไฟล์ PDF</span>
              </HeroButton>

              <button
                type="button"
                onClick={handleRotateAll}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-700 dark:text-zinc-300 font-medium flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>หมุนทุกหน้า</span>
              </button>

              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-red-600 dark:text-red-400 font-medium cursor-pointer"
              >
                ล้างทั้งหมด
              </button>
            </div>
          </CardHeader>

          {/* Visual Grid Container */}
          <CardContent className="p-4 sm:p-6 min-h-[380px] bg-zinc-100/60 dark:bg-zinc-950">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {pages.map((item, index) => {
                const isDragging = draggedIndex === index;
                const isDragOver = dragOverIndex === index;

                return (
                  <div
                    key={item.id}
                    draggable={true}
                    onDragStart={(e) => handleCardDragStart(index, e)}
                    onDragOver={(e) => handleCardDragOver(index, e)}
                    onDrop={(e) => handleCardDrop(index, e)}
                    onDragEnd={handleCardDragEnd}
                    className={`relative bg-white dark:bg-zinc-850 rounded-2xl border p-3 flex flex-col items-center select-none transition-all duration-150 shadow-xs hover:shadow-md hover:border-blue-400 group cursor-grab active:cursor-grabbing ${
                      isDragging
                        ? 'opacity-30 scale-95 border-dashed border-blue-500'
                        : isDragOver
                        ? 'border-blue-500 ring-2 ring-blue-500/40 scale-105 shadow-lg'
                        : 'border-zinc-200 dark:border-zinc-750'
                    }`}
                  >
                  {/* Floating Action Toolbar on Hover (Image 3 style) */}
                  <div
                    className="absolute top-1.5 right-1.5 z-20 opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-zinc-800 shadow-md border border-zinc-200 dark:border-zinc-700 rounded-xl flex items-center overflow-hidden divide-x divide-zinc-100 dark:divide-zinc-700"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewModal({
                          url: item.dataUrl || '',
                          page: index + 1,
                          fileName: item.fileName,
                          rotation: item.rotation,
                        })
                      }
                      className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
                      title="ดูภาพขยาย"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleRotatePage(item.id, e)}
                      className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
                      title="หมุน 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDuplicatePage(item.id, e)}
                      className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
                      title="คัดลอกหน้านี้"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeletePage(item.id, e)}
                      className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-500 transition-colors cursor-pointer"
                      title="ลบหน้านี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Left/Right Reorder Arrows on Hover */}
                  <div className="absolute left-1.5 bottom-12 z-10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={(e) => handleMovePage(index, 'left', e)}
                        className="w-6 h-6 rounded-full bg-white dark:bg-zinc-800 shadow-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 hover:text-blue-600 cursor-pointer"
                        title="ย้ายไปซ้าย"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="absolute right-1.5 bottom-12 z-10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                    {index < pages.length - 1 && (
                      <button
                        type="button"
                        onClick={(e) => handleMovePage(index, 'right', e)}
                        className="w-6 h-6 rounded-full bg-white dark:bg-zinc-800 shadow-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-zinc-600 hover:text-blue-600 cursor-pointer"
                        title="ย้ายไปขวา"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* Paper Thumbnail */}
                  <div className="w-full aspect-[1/1.4] bg-zinc-50 dark:bg-zinc-900 rounded-lg p-1.5 flex items-center justify-center overflow-hidden border border-zinc-200/60 dark:border-zinc-700/60 shadow-2xs">
                    {item.dataUrl ? (
                      <img
                        src={item.dataUrl}
                        alt={`หน้า ${index + 1}`}
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain rounded-xs transition-transform duration-200 shadow-xs"
                      />
                    ) : (
                      <FileText className="w-8 h-8 text-zinc-300" />
                    )}
                  </div>

                  {/* Colorful Source File Badge (Image 2 style) */}
                  <div
                    className={`mt-2.5 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border max-w-full truncate text-center select-none shadow-2xs ${item.fileColor}`}
                    title={item.fileName}
                  >
                    {item.fileName.replace(/\.pdf$/i, '')}
                  </div>

                  {/* Output Page Order Number (Image 2 style) */}
                  <div className="mt-1 text-center font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    {index + 1}
                  </div>
                </div>
              );
            })}
            </div>
          </CardContent>

          {/* Merge & Download Footer */}
          <CardFooter className="p-4 sm:p-5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              รวมทั้งหมด <strong>{pages.length}</strong> หน้า จาก <strong>{fileCount}</strong> ไฟล์
            </div>

            <HeroButton
              variant="primary"
              size="md"
              disabled={pages.length === 0 || isProcessing}
              onClick={handleMergeAndDownload}
              className="w-full sm:w-auto shadow-md shadow-blue-500/25 px-6 rounded-2xl"
              startContent={
                isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Download className="w-4 h-4 text-white" />
                )
              }
            >
              <span>{isProcessing ? 'กำลังรวมไฟล์ PDF...' : 'รวมไฟล์ & ดาวน์โหลด PDF'}</span>
            </HeroButton>
          </CardFooter>
        </Card>
      )}

      {/* Zoom Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 select-none"
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-3xl p-5 max-w-2xl w-full max-h-[90vh] flex flex-col items-center gap-4 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                  หน้า {previewModal.page}
                </span>
                <span className="text-xs text-zinc-400">({previewModal.fileName})</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-2">
              <img
                src={previewModal.url}
                alt={`หน้า ${previewModal.page}`}
                style={{ transform: `rotate(${previewModal.rotation}deg)` }}
                className="max-h-[70vh] w-auto object-contain border border-zinc-200 dark:border-zinc-700 rounded-lg shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
