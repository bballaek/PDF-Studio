'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { getPdfJs } from '@/lib/pdfjs-worker';
import JSZip from 'jszip';
import {
  ImageIcon,
  FileUp,
  Download,
  Loader2,
  FileText,
  Sliders,
  FolderArchive,
  RefreshCw,
  Eye,
} from 'lucide-react';

interface RenderedPagePreview {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PdfToJpgView: React.FC = () => {
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);

  const [format, setFormat] = useState<'jpeg' | 'png'>('jpeg');
  const [scale, setScale] = useState<number>(2); // 2x = 150-200 DPI
  const [quality, setQuality] = useState<number>(0.92);

  const [previews, setPreviews] = useState<RenderedPagePreview[]>([]);
  const [isRenderingPreviews, setIsRenderingPreviews] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      setPreviews([]);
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

  // Generate lightweight thumbnails for page browsing
  useEffect(() => {
    if (!pdfBytes || totalPages === 0) return;

    let isCancelled = false;

    async function loadThumbnails() {
      try {
        setIsRenderingPreviews(true);
        const pdfjs = await getPdfJs();
        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes!.slice(0)) });
        const doc = await loadingTask.promise;
        if (isCancelled) return;

        const results: RenderedPagePreview[] = [];
        const maxPreviews = Math.min(totalPages, 50);

        for (let i = 1; i <= maxPreviews; i++) {
          if (isCancelled) return;
          const page = await doc.getPage(i);
          const viewport = page.getViewport({ scale: 0.5 });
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
              dataUrl: canvas.toDataURL('image/jpeg', 0.8),
              width: viewport.width,
              height: viewport.height,
            });
          }
        }

        if (!isCancelled) {
          setPreviews(results);
        }
      } catch (e) {
        console.error('Error rendering thumbnails:', e);
      } finally {
        if (!isCancelled) {
          setIsRenderingPreviews(false);
        }
      }
    }

    loadThumbnails();

    return () => {
      isCancelled = true;
    };
  }, [pdfBytes, totalPages]);

  // Convert a single page to high-res JPG/PNG and download
  const handleDownloadSinglePage = async (pageNum: number) => {
    if (!pdfBytes) return;

    try {
      setIsConverting(true);
      const pdfjs = await getPdfJs();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) });
      const doc = await loadingTask.promise;

      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const context = canvas.getContext('2d');

      if (!context) return;

      await page.render({
        canvas,
        canvasContext: context,
        viewport,
      } as any).promise;

      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';

      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const cleanName = (fileName || 'document').replace(/\.pdf$/i, '');
          link.href = url;
          link.download = `${cleanName}_page_${pageNum}.${ext}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          setIsConverting(false);
        },
        mimeType,
        quality
      );
    } catch (err) {
      console.error('Download single page error:', err);
      alert('เกิดข้อผิดพลาดในการแปลงรูปภาพ');
      setIsConverting(false);
    }
  };

  // Convert ALL pages to high-res JPG/PNG and package as ZIP
  const handleDownloadAllAsZip = async () => {
    if (!pdfBytes) return;

    try {
      setIsConverting(true);
      setProgressPercent(0);

      const pdfjs = await getPdfJs();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes.slice(0)) });
      const doc = await loadingTask.promise;
      const zip = new JSZip();

      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      const ext = format === 'png' ? 'png' : 'jpg';
      const cleanName = (fileName || 'document').replace(/\.pdf$/i, '');

      for (let i = 1; i <= totalPages; i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale });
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

          const blobPromise = new Promise<Blob | null>((resolve) => {
            canvas.toBlob((b) => resolve(b), mimeType, quality);
          });

          const blob = await blobPromise;
          if (blob) {
            const padNum = String(i).padStart(String(totalPages).length, '0');
            zip.file(`${cleanName}_page_${padNum}.${ext}`, blob);
          }
        }

        setProgressPercent(Math.round((i / totalPages) * 100));
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${cleanName}_all_images_${ext}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download all ZIP error:', err);
      alert('เกิดข้อผิดพลาดในการแปลงไฟล์ PDF เป็นภาพ');
    } finally {
      setIsConverting(false);
      setProgressPercent(0);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6">
      {/* Top Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-200/60 dark:border-blue-800/60">
          <ImageIcon className="w-3.5 h-3.5" />
          <span>เครื่องมือแปลง PDF เป็น JPG / PNG</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          แปลงไฟล์ PDF เป็นรูปภาพ
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          แปลงเอกสาร PDF แต่ละหน้าเป็นภาพ JPG หรือ PNG ความละเอียดสูง ดาวน์โหลดแยกรายหน้าหรือรวมเป็น ZIP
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
                  คลิกเพื่อเลือกไฟล์ PDF ที่ต้องการแปลงเป็นรูปภาพ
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

      {/* Conversion Settings & Gallery */}
      {pdfBytes && (
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                ตั้งค่ารูปภาพ
              </h2>
            </div>

            {/* Quick Controls */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {/* Format Toggle */}
              <div className="flex items-center rounded-xl bg-zinc-200/70 dark:bg-zinc-800 p-0.5 border border-zinc-300/60 dark:border-zinc-700">
                <button
                  type="button"
                  onClick={() => setFormat('jpeg')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    format === 'jpeg'
                      ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  JPG
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('png')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    format === 'png'
                      ? 'bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  PNG
                </button>
              </div>

              {/* Resolution Scale */}
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-500 font-medium">ความละเอียด:</span>
                <select
                  value={scale}
                  onChange={(e) => setScale(parseFloat(e.target.value))}
                  className="px-2.5 py-1 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value={1}>1x (72 DPI - เล็ก)</option>
                  <option value={1.5}>1.5x (110 DPI - ปกติ)</option>
                  <option value={2}>2x (150 DPI - คมชัด HD)</option>
                  <option value={3}>3x (300 DPI - ความละเอียดสูง Ultra)</option>
                </select>
              </div>

              {/* Download All ZIP Button */}
              <HeroButton
                size="sm"
                variant="primary"
                disabled={isConverting}
                onClick={handleDownloadAllAsZip}
                className="h-8.5 rounded-xl shadow-xs"
                startContent={
                  isConverting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  ) : (
                    <FolderArchive className="w-3.5 h-3.5 text-white" />
                  )
                }
              >
                <span>
                  {isConverting
                    ? `กำลังแปลง (${progressPercent}%)...`
                    : `ดาวน์โหลดทุกหน้า (${totalPages} ภาพ .ZIP)`}
                </span>
              </HeroButton>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4">
            {isRenderingPreviews && previews.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-zinc-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  กำลังสร้างภาพตัวอย่างหน้าเอกสาร...
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {previews.map((preview) => (
                  <div
                    key={preview.pageNum}
                    className="group flex flex-col bg-zinc-50 dark:bg-zinc-850/60 rounded-2xl border border-zinc-200/80 dark:border-zinc-700/80 overflow-hidden shadow-2xs hover:border-blue-400 dark:hover:border-blue-500 transition-all"
                  >
                    {/* Thumbnail Image */}
                    <div className="p-2 bg-zinc-200/50 dark:bg-zinc-900/60 flex items-center justify-center aspect-[1/1.4] overflow-hidden">
                      <img
                        src={preview.dataUrl}
                        alt={`หน้า ${preview.pageNum}`}
                        className="max-h-full max-w-full object-contain rounded-sm border border-zinc-300 dark:border-zinc-700 shadow-2xs"
                      />
                    </div>

                    {/* Card Actions */}
                    <div className="p-2.5 flex items-center justify-between gap-2 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-850">
                      <span className="font-mono text-xs font-bold text-zinc-700 dark:text-zinc-300">
                        หน้า {preview.pageNum}
                      </span>

                      <button
                        type="button"
                        disabled={isConverting}
                        onClick={() => handleDownloadSinglePage(preview.pageNum)}
                        className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-600 dark:text-blue-400 transition-colors cursor-pointer disabled:opacity-50"
                        title={`ดาวน์โหลดหน้า ${preview.pageNum} เป็นภาพ ${format.toUpperCase()}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
