'use client';

import { useEffect, useRef, useState } from 'react';
import type { CompressionLevel, WatermarkSettings } from '@/lib/types';
import { downloadBlob, formatBytes } from '@/lib/download';
import { PRESET_FONTS } from '@/lib/font-manager';
import { pagesBetween, parsePageRanges } from '@/lib/page-ranges';
import { getPdfJs } from '@/lib/pdfjs-worker';
import { layoutWatermark, pagesInScope } from '@/lib/watermark-layout';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, usePdfFile, type EditorProps } from './editorParts';
import { ColorField, DropdownField } from './fields';
import { usePageViewer } from './pageViewer';
import styles from '../page/page.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

// Line height of each embedded font as a share of its size, as pdf-lib measures it.
const FONT_HEIGHT: Record<string, number> = { sarabun: 1.3, prompt: 1.512, kanit: 1.495 };

const FONT_OPTIONS = [
  { value: 'sarabun', label: 'Sarabun' },
  { value: 'prompt', label: 'Prompt' },
  { value: 'kanit', label: 'Kanit' },
];

// Width of the text in points, measured in the same font the file embeds.
function useTextWidth(text: string, font: string, size: number) {
  const [measured, setMeasured] = useState({ key: '', width: 0 });
  const key = `${font}|${size}|${text}`;
  useEffect(() => {
    let stopped = false;
    const face = `${size}px pdf-${font}`;
    void document.fonts.load(face, text).then(() => {
      const context = document.createElement('canvas').getContext('2d');
      if (stopped || !context) return;
      context.font = face;
      setMeasured({ key: `${font}|${size}|${text}`, width: context.measureText(text).width });
    });
    return () => {
      stopped = true;
    };
  }, [text, font, size]);
  return measured.key === key ? measured.width : null;
}

export type PdfToolMode = 'compress' | 'watermark' | 'pdf2jpg';

// The tools that take one PDF and a few settings.
export function PdfToolContent({ mode, tool, otherTools }: EditorProps & { mode: PdfToolMode }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloaded, setDownloaded] = useState('');
  const [settings, setSettings] = useState({
    compressionLevel: 'medium',
    watermarkText: 'SAMPLE',
    watermarkOpacity: '30',
    watermarkPattern: 'diagonal',
    watermarkScope: 'all',
    watermarkPages: '',
    watermarkColor: '#94a3b8',
    watermarkFontSize: '48',
    watermarkFont: 'sarabun',
    imageFormat: 'jpg',
    imageResolution: '150',
    imagePages: '',
    imageQuality: '92',
  });
  const { pdf, isLoading, error, setError, selectFiles, close } = usePdfFile(() => {
    setDownloaded('');
  }, isProcessing);
  const totalPages = pdf?.totalPages ?? 0;

  // The pages the tool will act on; the others are dimmed.
  let included: Set<number> | null = null;
  let rangeProblem = '';
  try {
    if (pdf && mode === 'watermark') {
      const scope = settings.watermarkScope as WatermarkSettings['scope'];
      included = scope === 'custom' && !settings.watermarkPages.trim()
        ? new Set()
        : pagesInScope({ scope, customPages: settings.watermarkPages }, totalPages);
    } else if (pdf && mode === 'pdf2jpg' && settings.imagePages.trim()) {
      included = new Set(parsePageRanges(settings.imagePages, totalPages).flatMap(([start, end]) => pagesBetween(start, end)));
    }
  } catch (cause) {
    rangeProblem = cause instanceof Error ? cause.message : 'That isn’t valid';
  }

  const watermarkText = settings.watermarkText.trim();
  const fontSize = Number(settings.watermarkFontSize) || 48;
  const textWidth = useTextWidth(watermarkText, settings.watermarkFont, fontSize);

  const viewer = usePageViewer(pdf?.bytes, totalPages, '0', (page, size) => {
    if (mode !== 'watermark' || !watermarkText || textWidth === null || !included?.has(page)) return null;
    const marks = layoutWatermark(
      {
        pattern: settings.watermarkPattern as WatermarkSettings['pattern'],
        fontSize,
        opacity: Math.max(0.02, Math.min(1, Number(settings.watermarkOpacity) / 100 || 0.18)),
      },
      size,
      textWidth,
      fontSize * FONT_HEIGHT[settings.watermarkFont],
    );
    return (
      <svg className={styles.pageMarks} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
        {marks.map((mark) => (
          <text
            key={`${mark.x}-${mark.y}`}
            x={mark.x}
            y={size.height - mark.y}
            transform={mark.angle ? `rotate(${-mark.angle} ${mark.x} ${size.height - mark.y})` : undefined}
            fontFamily={`pdf-${settings.watermarkFont}`}
            fontSize={mark.size}
            fill={settings.watermarkColor}
            fillOpacity={mark.opacity}
            xmlSpace="preserve"
          >
            {watermarkText}
          </text>
        ))}
      </svg>
    );
  });
  const { current, showGrid } = viewer;

  const change = (key: keyof typeof settings, value: string) => {
    setError('');
    setDownloaded('');
    setSettings((previous) => ({ ...previous, [key]: value }));
  };

  const missing = mode !== 'watermark' ? ''
    : !watermarkText ? 'Enter watermark text.'
    : included && !included.size ? 'Enter the pages to watermark.' : '';
  const blocked = rangeProblem || missing;

  const handleProcess = async () => {
    if (!pdf || isProcessing || blocked) return;
    setError('');
    setDownloaded('');
    setProgress(0);
    setIsProcessing(true);
    const baseName = pdf.name.replace(/\.pdf$/i, '') || 'document';
    const save = (blob: Blob, fileName: string) => {
      downloadBlob(blob, fileName);
      setDownloaded(fileName);
    };

    try {
      if (mode === 'compress') {
        const levels: Record<string, CompressionLevel> = { quality: 'basic', medium: 'medium', small: 'small' };
        const { compressPdfDocument } = await import('@/lib/pdf-compressor');
        const result = await compressPdfDocument({
          pdfBytes: pdf.bytes,
          level: levels[settings.compressionLevel] ?? 'medium',
          onProgress: setProgress,
        });
        if (result.compressedSize >= result.originalSize) {
          throw new Error(`Compressing didn’t make this file smaller (${formatBytes(result.originalSize)} to ${formatBytes(result.compressedSize)}), so nothing was downloaded. Keep using the original.`);
        }
        save(new Blob([result.compressedBytes as BlobPart], { type: 'application/pdf' }), `${baseName}_compressed.pdf`);
      } else if (mode === 'watermark') {
        const { applyWatermarkToPdf } = await import('@/lib/pdf-watermark');
        const output = await applyWatermarkToPdf({
          pdfBytes: pdf.bytes,
          watermark: {
            text: watermarkText,
            pattern: settings.watermarkPattern as WatermarkSettings['pattern'],
            fontSize,
            opacity: Number(settings.watermarkOpacity) / 100,
            color: settings.watermarkColor,
            fontId: settings.watermarkFont,
            scope: settings.watermarkScope as WatermarkSettings['scope'],
            customPages: settings.watermarkPages,
          },
          fontsMap: new Map(PRESET_FONTS.map((font) => [font.id, font])),
        });
        save(new Blob([output as BlobPart], { type: 'application/pdf' }), `${baseName}_watermarked.pdf`);
      } else {
        const { default: JSZip } = await import('jszip');
        const pdfjs = await getPdfJs();
        const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdf.bytes.slice(0)) });
        const source = await loadingTask.promise;
        const zip = new JSZip();
        const format = settings.imageFormat === 'png' ? 'png' : 'jpeg';
        const extension = format === 'png' ? 'png' : 'jpg';
        const scale = Number(settings.imageResolution) / 72;
        const quality = Math.min(1, Math.max(0.1, Number(settings.imageQuality) / 100));
        const chosen = included ? [...included] : pagesBetween(1, source.numPages);
        for (const [index, number] of chosen.entries()) {
          const page = await source.getPage(number);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, `image/${format}`, quality));
          if (!blob) throw new Error(`Couldn’t convert page ${number}`);
          zip.file(`${baseName}_page_${String(number).padStart(String(source.numPages).length, '0')}.${extension}`, blob);
          setProgress(Math.round(((index + 1) / chosen.length) * 100));
        }
        await loadingTask.destroy();
        save(await zip.generateAsync({ type: 'blob' }), `${baseName}_images.zip`);
      }
    } catch (cause) {
      console.error(`Failed to process ${mode} PDF:`, cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const dimmed = (page: number) => Boolean(included) && !included!.has(page);
  const summary = `${plural(totalPages, 'page')}, ${formatBytes(pdf?.size ?? 0)}`;

  return (
    <>
      <input
        ref={fileInput}
        className={styles.uploadInput}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Choose a PDF file"
        onChange={(event) => {
          void selectFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />

      {!pdf ? (
        <UploadScreen
          tool={tool}
          otherTools={otherTools}
          isLoading={isLoading}
          error={error}
          onChoose={() => fileInput.current?.click()}
          onFiles={(files) => void selectFiles(files)}
        />
      ) : (
        <EditorShell
          back={<BackButton disabled={isProcessing} onClick={() => removeDialog.current?.showModal()} />}
          heading={pdf.name}
          meta={showGrid ? summary : `Page ${current} of ${totalPages}`}
          canvas={viewer.canvas(mode === 'pdf2jpg' ? dimmed : undefined)}
          footer={viewer.footer({ dimmed })}
          drawerTitle={mode === 'compress' ? 'Compression settings' : mode === 'watermark' ? 'Watermark settings' : 'Image settings'}
          summary={summary}
          notice={error || blocked || (downloaded && `Downloaded ${downloaded}`) || (isLoading ? 'Loading file...' : '')}
          isError={Boolean(error)}
          actions={
            <ProcessButton busy={isProcessing} progress={progress} disabled={Boolean(blocked)} onClick={() => void handleProcess()}>
              {tool.title}
            </ProcessButton>
          }
        >
          {mode === 'compress' && (
            <>
              <DropdownField
                label="Compression level"
                value={settings.compressionLevel}
                onChange={(value) => change('compressionLevel', value)}
                options={[
                  { value: 'medium', label: 'Balanced · Recommended' },
                  { value: 'quality', label: 'High quality' },
                  { value: 'small', label: 'Smallest file' },
                ]}
              />
              <p className={styles.settingsHelp}>Pages are saved as images, so text can no longer be selected</p>
            </>
          )}

          {mode === 'watermark' && (
            <>
              <label className={styles.settingField}>Watermark text<input type="text" value={settings.watermarkText} onChange={(event) => change('watermarkText', event.target.value)} /></label>
              <label className={styles.settingField}>Opacity<input type="range" min="10" max="100" value={settings.watermarkOpacity} onChange={(event) => change('watermarkOpacity', event.target.value)} /></label>
              <DropdownField
                label="Position"
                value={settings.watermarkPattern}
                onChange={(value) => change('watermarkPattern', value)}
                options={[
                  { value: 'diagonal', label: 'Diagonal' },
                  { value: 'horizontal', label: 'Center' },
                  { value: 'grid', label: 'Tiled' },
                ]}
              />
              <DropdownField
                label="Pages to watermark"
                value={settings.watermarkScope}
                onChange={(value) => change('watermarkScope', value)}
                options={[
                  { value: 'all', label: 'All pages' },
                  { value: 'odd', label: 'Odd pages' },
                  { value: 'even', label: 'Even pages' },
                  { value: 'custom', label: 'Custom range' },
                ]}
              />
              {settings.watermarkScope === 'custom' && (
                <label className={styles.settingField}>Page range<input type="text" placeholder="e.g. 1-5, 8" value={settings.watermarkPages} onChange={(event) => change('watermarkPages', event.target.value)} /></label>
              )}
              <div className={styles.settingsPair}>
                <DropdownField label="Font" value={settings.watermarkFont} onChange={(value) => change('watermarkFont', value)} options={FONT_OPTIONS} />
                <label className={styles.settingField}>Size<input type="number" min="8" max="180" value={settings.watermarkFontSize} onChange={(event) => change('watermarkFontSize', event.target.value)} /></label>
              </div>
              <ColorField label="Watermark color" value={settings.watermarkColor} onChange={(value) => change('watermarkColor', value)} />
            </>
          )}

          {mode === 'pdf2jpg' && (
            <>
              <DropdownField
                label="File format"
                value={settings.imageFormat}
                onChange={(value) => change('imageFormat', value)}
                options={[{ value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }]}
              />
              <DropdownField
                label="Resolution"
                value={settings.imageResolution}
                onChange={(value) => change('imageResolution', value)}
                options={[
                  { value: '150', label: 'Standard · 150 DPI' },
                  { value: '300', label: 'Sharp · 300 DPI' },
                  { value: '72', label: 'Small file · 72 DPI' },
                ]}
              />
              <label className={styles.settingField}>Pages to convert<input type="text" placeholder="Blank for all, or 1-3, 5" value={settings.imagePages} onChange={(event) => change('imagePages', event.target.value)} /></label>
              {settings.imageFormat === 'jpg' && (
                <label className={styles.settingField}>JPG quality<input type="range" min="40" max="100" value={settings.imageQuality} onChange={(event) => change('imageQuality', event.target.value)} /></label>
              )}
            </>
          )}

          <div className={styles.splitPresets}>
            <button type="button" className={styles.smallButton} disabled={isLoading || isProcessing} onClick={() => fileInput.current?.click()}>
              Change PDF
            </button>
          </div>
        </EditorShell>
      )}

      <ConfirmDialog dialogRef={removeDialog} onConfirm={close} />
    </>
  );
}
