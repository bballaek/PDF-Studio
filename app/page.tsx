'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { PdfUploader } from '@/components/PdfUploader';
import { FontPicker } from '@/components/FontPicker';
import { SectionRulesManager } from '@/components/SectionRulesManager';
import { GlobalSettings } from '@/components/GlobalSettings';
import { PdfLivePreview } from '@/components/PdfLivePreview';
import { QuickTemplatesModal } from '@/components/QuickTemplatesModal';
import {
  PageRangeRule,
  PositionSettings,
  GlobalStyleSettings,
  FontItem,
  AppMode,
} from '@/lib/types';
import { PRESET_FONTS } from '@/lib/font-manager';
import { processPdfDocument } from '@/lib/pdf-processor';
import { PdfMergerView } from '@/components/PdfMergerView';
import { PdfSplitterView } from '@/components/PdfSplitterView';
import { PdfCompressorView } from '@/components/PdfCompressorView';
import { PdfWatermarkView } from '@/components/PdfWatermarkView';
import { PdfToJpgView } from '@/components/PdfToJpgView';
import { Layers, Type, Sliders } from 'lucide-react';

export default function Home() {
  const [activeMode, setActiveMode] = useState<AppMode>('numbering');
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessingPdf, setIsProcessingPdf] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'rules' | 'fonts' | 'styles'>('rules');

  const [selectedFontId, setSelectedFontId] = useState<string>('sarabun');
  const [customFonts, setCustomFonts] = useState<FontItem[]>([]);

  const [rules, setRules] = useState<PageRangeRule[]>([
    {
      id: 'rule-thai-1',
      title: 'วิชาภาษาไทย (หน้า 1-10)',
      enabled: true,
      startPage: 1,
      endPage: 10,
      pageNumberingMode: 'continuous',
      customStartNumber: 1,
      numberFormat: 'arabic',
      headerLeft: '',
      headerCenter: '',
      headerRight: '',
      footerLeft: 'เอกสารประกอบการเรียน',
      footerCenter: 'หน้า {page}',
      footerRight: 'รายวิชาภาษาไทย',
    },
    {
      id: 'rule-math-2',
      title: 'วิชาคณิตศาสตร์ (หน้า 11-20)',
      enabled: true,
      startPage: 11,
      endPage: 20,
      pageNumberingMode: 'continuous',
      customStartNumber: 1,
      numberFormat: 'arabic',
      headerLeft: '',
      headerCenter: '',
      headerRight: '',
      footerLeft: 'เอกสารประกอบการเรียน',
      footerCenter: 'หน้า {page}',
      footerRight: 'รายวิชาคณิตศาสตร์',
    },
  ]);

  const [activeRuleId, setActiveRuleId] = useState<string | null>('rule-thai-1');

  const [positions, setPositions] = useState<PositionSettings>({
    topMargin: 35,
    bottomMargin: 35,
    leftMargin: 45,
    rightMargin: 45,
    headerYOffset: 0,
    footerYOffset: 0,
    showDividers: false,
    dividerColor: '#cbd5e1',
    dividerWidth: 0.75,
    headerBgEnabled: false,
    headerBgColor: '#f1f5f9',
    headerBgHeight: 45,
    headerBgOpacity: 1,
    headerBgFullWidth: true,
    footerBgEnabled: false,
    footerBgColor: '#f1f5f9',
    footerBgHeight: 45,
    footerBgOpacity: 1,
    footerBgFullWidth: true,
  });

  const [styles, setStyles] = useState<GlobalStyleSettings>({
    fontId: 'sarabun',
    fontSize: 12,
    textColor: '#1e293b',
    opacity: 1,
    bold: false,
    skipFirstPage: false,
    excludedPages: '',
  });

  const [isTemplatesOpen, setIsTemplatesOpen] = useState<boolean>(false);

  // Start with no PDF loaded until user imports a PDF file

  useEffect(() => {
    setStyles((prev) => ({ ...prev, fontId: selectedFontId }));
  }, [selectedFontId]);

  const handlePdfLoaded = (bytes: ArrayBuffer, name: string, pages: number) => {
    setPdfBytes(bytes);
    setFileName(name);
    setPageCount(pages);
    setCurrentPage(1);

    if (rules.length > 0 && rules[rules.length - 1].endPage < pages) {
      setRules((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          ...next[next.length - 1],
          endPage: pages,
        };
        return next;
      });
    }
  };

  const handleAddCustomFont = (font: FontItem) => {
    setCustomFonts((prev) => [...prev.filter((f) => f.id !== font.id), font]);
  };

  const allFonts = [...PRESET_FONTS, ...customFonts];
  const activeFont = allFonts.find((f) => f.id === selectedFontId) || PRESET_FONTS[0];

  const fontsMap = new Map<string, FontItem>();
  for (const f of allFonts) {
    fontsMap.set(f.id, f);
  }

  const handleExportPdf = async () => {
    if (!pdfBytes) return;

    try {
      setIsProcessingPdf(true);
      const processedBytes = await processPdfDocument({
        pdfBytes,
        rules,
        positions,
        styles,
        fontsMap,
      });

      const blob = new Blob([processedBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const baseName = fileName ? fileName.replace(/\.pdf$/i, '') : 'document';
      link.href = url;
      link.download = `${baseName}_numbered.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error processing PDF:', err);
      alert('เกิดข้อผิดพลาดในการประมวลผล PDF กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsProcessingPdf(false);
    }
  };

  const handleApplyTemplate = (
    newRules: PageRangeRule[],
    newPositions?: Partial<PositionSettings>,
    newStyles?: Partial<GlobalStyleSettings>
  ) => {
    setRules(newRules);
    if (newPositions) {
      setPositions((prev) => ({ ...prev, ...newPositions }));
    }
    if (newStyles) {
      setStyles((prev) => ({ ...prev, ...newStyles }));
    }
    setActiveRuleId(newRules[0]?.id || null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Navbar
        activeMode={activeMode}
        onModeChange={setActiveMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activeMode === 'merge' && (
          <PdfMergerView
            onMergeSuccess={(mergedBytes, name, pages) => {
              handlePdfLoaded(mergedBytes, name, pages);
            }}
          />
        )}

        {activeMode === 'split' && <PdfSplitterView />}

        {activeMode === 'compress' && <PdfCompressorView />}

        {activeMode === 'watermark' && <PdfWatermarkView />}

        {activeMode === 'pdf2jpg' && <PdfToJpgView />}

        {activeMode === 'numbering' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column Controls */}
            <div className="lg:col-span-6 xl:col-span-5 space-y-4">
              <PdfUploader
                fileName={fileName}
                fileSize={pdfBytes ? pdfBytes.byteLength : null}
                pageCount={pageCount}
                onPdfLoaded={handlePdfLoaded}
                isLoading={isLoadingPdf}
                onSetLoading={setIsLoadingPdf}
              />

              {/* Clean HeroUI Inspired Segmented Control */}
              <div className="flex rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70 p-1 gap-1 border border-zinc-200/60 dark:border-zinc-700/60">
                <button
                  type="button"
                  onClick={() => setActiveTab('rules')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                    activeTab === 'rules'
                      ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>ช่วงหน้า & ข้อความ</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('fonts')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                    activeTab === 'fonts'
                      ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>ฟอนต์ (Fonts)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('styles')}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                    activeTab === 'styles'
                      ? 'bg-white dark:bg-zinc-900 text-purple-600 dark:text-purple-400 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>ตำแหน่ง & พื้นหลัง</span>
                </button>
              </div>

              <div>
                {activeTab === 'rules' && (
                  <SectionRulesManager
                    rules={rules}
                    onChangeRules={setRules}
                    totalPages={pageCount}
                    activeRuleId={activeRuleId}
                    onSelectRule={(id) => {
                      setActiveRuleId(id);
                      const matched = rules.find((r) => r.id === id);
                      if (matched && matched.startPage <= pageCount) {
                        setCurrentPage(matched.startPage);
                      }
                    }}
                  />
                )}

                {activeTab === 'fonts' && (
                  <FontPicker
                    selectedFontId={selectedFontId}
                    onSelectFont={setSelectedFontId}
                    customFonts={customFonts}
                    onAddCustomFont={handleAddCustomFont}
                  />
                )}

                {activeTab === 'styles' && (
                  <GlobalSettings
                    positions={positions}
                    onChangePositions={setPositions}
                    styles={styles}
                    onChangeStyles={setStyles}
                  />
                )}
              </div>
            </div>

            {/* Right Column: Live Preview */}
            <div className="lg:col-span-6 xl:col-span-7 sticky top-20">
              <PdfLivePreview
                pdfBytes={pdfBytes}
                totalPages={pageCount}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                rules={rules}
                positions={positions}
                styles={styles}
                activeFont={activeFont}
                onExport={handleExportPdf}
                isProcessing={isProcessingPdf}
              />
            </div>
          </div>
        )}
      </main>

      <QuickTemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        totalPages={pageCount}
        onApplyTemplate={handleApplyTemplate}
      />
    </div>
  );
}
