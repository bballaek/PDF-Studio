'use client';

import React, { useState, useRef } from 'react';
import { Card, CardHeader, CardContent, CardFooter } from '@heroui/react';
import { HeroButton } from '@/components/ui/HeroButton';
import { CompressionLevel } from '@/lib/types';
import { compressPdfDocument, CompressResult } from '@/lib/pdf-compressor';
import {
  Minimize2,
  FileUp,
  Download,
  Loader2,
  FileText,
  CheckCircle2,
  Sparkles,
  Zap,
  HardDrive,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';

export const PdfCompressorView: React.FC = () => {
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);

  const [level, setLevel] = useState<CompressionLevel>('medium');
  const [result, setResult] = useState<CompressResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('กรุณาเลือกไฟล์เอกสาร PDF (.pdf) เท่านั้น');
      return;
    }

    setIsLoadingPdf(true);
    setResult(null);
    try {
      const buffer = await file.arrayBuffer();
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const pages = doc.getPageCount();

      setPdfBytes(buffer);
      setFileName(file.name);
      setFileSize(file.size);
      setTotalPages(pages);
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

  const handleExecuteCompress = async () => {
    if (!pdfBytes) return;

    try {
      setIsCompressing(true);
      setProgressPercent(0);
      setResult(null);

      const compressResult = await compressPdfDocument({
        pdfBytes,
        level,
        onProgress: (pct) => setProgressPercent(pct),
      });

      setResult(compressResult);

      // Auto download
      const blob = new Blob([compressResult.compressedBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const cleanName = (fileName || 'document').replace(/\.pdf$/i, '');
      link.href = url;
      link.download = `${cleanName}_compressed_${level}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Compression error:', err);
      alert(err.message || 'เกิดข้อผิดพลาดในการบีบอัดไฟล์ PDF');
    } finally {
      setIsCompressing(false);
      setProgressPercent(0);
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6">
      {/* Top Banner */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-semibold border border-blue-200/60 dark:border-blue-800/60">
          <Minimize2 className="w-3.5 h-3.5" />
          <span>เครื่องมือบีบอัดไฟล์ PDF</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          บีบอัดขนาดไฟล์ PDF
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          ลดขนาดไฟล์ PDF ให้เล็กลงอย่างรวดเร็ว โดยยังคงรักษาความคมชัดของเนื้อหาไว้อย่างดีเยี่ยม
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
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {totalPages} หน้า
                    </span>
                    <span>•</span>
                    <span>ขนาดเดิม: <strong>{formatBytes(fileSize)}</strong></span>
                  </div>
                </div>
              </div>

              <HeroButton
                size="sm"
                variant="secondary"
                disabled={isLoadingPdf || isCompressing}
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
                  คลิกเพื่อเลือกไฟล์ PDF ที่ต้องการบีบอัดขนาด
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

      {/* Compression Level Selector */}
      {pdfBytes && (
        <Card className="border border-zinc-200 dark:border-zinc-800 shadow-sm bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden">
          <CardHeader className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/50">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                เลือกระดับการบีบอัดขนาดไฟล์
              </h2>
            </div>
          </CardHeader>

          <CardContent className="p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Option 1: Basic */}
              <div
                onClick={() => setLevel('basic')}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 relative ${
                  level === 'basic'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-zinc-200 dark:border-zinc-750 bg-white dark:bg-zinc-850 hover:border-zinc-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      พื้นฐาน (Basic)
                    </span>
                    {level === 'basic' && (
                      <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    ลดขนาดไฟล์ลงเล็กน้อย โดยคงความคมชัดสูงสุด เหมาะสำหรับงานพิมพ์หรือเอกสารสำคัญ
                  </p>
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-700/60 flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <span>ความคมชัด: สูงมาก</span>
                  <span className="text-blue-600 dark:text-blue-400">~30-50% เล็กลง</span>
                </div>
              </div>

              {/* Option 2: Medium (Recommended) */}
              <div
                onClick={() => setLevel('medium')}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 relative ${
                  level === 'medium'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-zinc-200 dark:border-zinc-750 bg-white dark:bg-zinc-850 hover:border-zinc-300'
                }`}
              >
                <div className="absolute -top-2.5 right-4 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-xs flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>แนะนำ</span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      ปานกลาง (Medium)
                    </span>
                    {level === 'medium' && (
                      <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    ขนาดไฟล์ลดลงอย่างเห็นได้ชัด คุณภาพดีเยี่ยม เหมาะสำหรับการใช้งานทั่วไปและส่งต่อ
                  </p>
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-700/60 flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <span>ความคมชัด: ดีเยี่ยม</span>
                  <span className="text-blue-600 dark:text-blue-400">~60-75% เล็กลง</span>
                </div>
              </div>

              {/* Option 3: Small */}
              <div
                onClick={() => setLevel('small')}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 relative ${
                  level === 'small'
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-sm ring-2 ring-blue-500/20'
                    : 'border-zinc-200 dark:border-zinc-750 bg-white dark:bg-zinc-850 hover:border-zinc-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      เล็ก (Small)
                    </span>
                    {level === 'small' && (
                      <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    บีบอัดสูงสุดเพื่อให้ได้ไฟล์ขนาดเล็กที่สุด เหมาะสำหรับส่งผ่านอีเมลหรืออัปโหลดที่จำกัดขนาด
                  </p>
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-700/60 flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <span>ความคมชัด: มาตรฐาน</span>
                  <span className="text-blue-600 dark:text-blue-400">~80-90% เล็กลง</span>
                </div>
              </div>
            </div>

            {/* Compression Result Banner */}
            {result && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <HardDrive className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-bold text-sm text-emerald-900 dark:text-emerald-100 block">
                      บีบอัดไฟล์สำเร็จ! ประหยัดพื้นที่ได้ {result.savedPercent}%
                    </span>
                    <div className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2 mt-0.5">
                      <span>{formatBytes(result.originalSize)}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                      <strong className="text-emerald-800 dark:text-emerald-200">
                        {formatBytes(result.compressedSize)}
                      </strong>
                    </div>
                  </div>
                </div>

                <HeroButton
                  size="sm"
                  variant="success"
                  onClick={handleExecuteCompress}
                  className="shrink-0 rounded-xl shadow-xs"
                  startContent={<Download className="w-3.5 h-3.5" />}
                >
                  <span>ดาวน์โหลดอีกครั้ง</span>
                </HeroButton>
              </div>
            )}
          </CardContent>

          <CardFooter className="p-4 sm:p-5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              ขนาดไฟล์ปัจจุบัน: <strong>{formatBytes(fileSize)}</strong> ({totalPages} หน้า)
            </div>

            <HeroButton
              variant="primary"
              size="md"
              disabled={isCompressing}
              onClick={handleExecuteCompress}
              className="w-full sm:w-auto shadow-md shadow-blue-500/25 px-6 rounded-2xl"
              startContent={
                isCompressing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Download className="w-4 h-4 text-white" />
                )
              }
            >
              <span>
                {isCompressing
                  ? `กำลังบีบอัด (${progressPercent}%)...`
                  : 'บีบอัด & ดาวน์โหลด PDF'}
              </span>
            </HeroButton>
          </CardFooter>
        </Card>
      )}
    </div>
  );
};
