'use client';

import React, { useRef } from 'react';
import { Card, CardContent } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { FileUp, FileText, CheckCircle2, RefreshCw } from 'lucide-react';

interface PdfUploaderProps {
  fileName: string | null;
  fileSize: number | null;
  pageCount: number;
  onPdfLoaded: (bytes: ArrayBuffer, name: string, pages: number) => void;
  isLoading: boolean;
  onSetLoading: (loading: boolean) => void;
}

export const PdfUploader: React.FC<PdfUploaderProps> = ({
  fileName,
  fileSize,
  pageCount,
  onPdfLoaded,
  isLoading,
  onSetLoading,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('กรุณาเลือกไฟล์เอกสาร PDF (.pdf) เท่านั้น');
      return;
    }

    onSetLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const pages = doc.getPageCount();

      onPdfLoaded(buffer, file.name, pages);
    } catch (err) {
      console.error('Error loading PDF file:', err);
      alert('ไม่สามารถเปิดไฟล์ PDF นี้ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหาย');
    } finally {
      onSetLoading(false);
      // Reset input value so re-selecting same file triggers change
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-2xl overflow-hidden">
      <CardContent className="p-3">
        {fileName ? (
          <div className="flex items-center justify-between gap-3 p-2.5 bg-blue-50/40 dark:bg-blue-950/20 rounded-xl border border-blue-200/80 dark:border-blue-900/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 truncate max-w-[180px] sm:max-w-[260px]">
                    {fileName}
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5">
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    {pageCount} หน้า
                  </span>
                  {fileSize && <span>• {formatBytes(fileSize)}</span>}
                </div>
              </div>
            </div>

            <HeroButton
              size="sm"
              variant="secondary"
              disabled={isLoading}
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
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 bg-zinc-50/70 dark:bg-zinc-850/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-zinc-700 dark:text-zinc-300 transition-all cursor-pointer group shadow-2xs"
          >
            <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileUp className="w-4 h-4" />
            </div>
            <div className="text-left">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                {isLoading ? 'กำลังโหลด PDF...' : 'Import file PDF'}
              </span>
              <span className="text-[10px] text-zinc-400 block">
                คลิกเพื่อเลือกไฟล์เอกสาร PDF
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
  );
};
