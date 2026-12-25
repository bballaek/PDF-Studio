'use client';

import { useRef, useState } from 'react';
import type { NumberFormatType, PageRangeRule, TextStyleSettings } from '@/lib/types';
import { downloadBlob, formatBytes } from '@/lib/download';
import { PRESET_FONTS } from '@/lib/font-manager';
import { baseline, layoutPageText, MARGIN_X } from '@/lib/number-layout';
import { parsePageRanges } from '@/lib/page-ranges';
import { BackButton, ConfirmDialog, EditorShell, ProcessButton, UploadScreen, usePdfFile, type EditorProps } from './editorParts';
import { ColorField, DropdownField, PositionField } from './fields';
import { usePageViewer } from './pageViewer';
import styles from '../page/page.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function NumberingContent({ tool, otherTools }: EditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [downloaded, setDownloaded] = useState('');
  const { pdf, isLoading, error, setError, selectFiles, close } = usePdfFile(() => {
    setDownloaded('');
  }, isProcessing);
  const [settings, setSettings] = useState({
    position: 'bottom-center',
    format: 'arabic',
    range: '',
    start: '1',
    font: 'sarabun',
    fontSize: '12',
    color: '#1e293b',
    skipFirstPage: false,
    headerText: '',
    footerText: '',
  });
  const totalPages = pdf?.totalPages ?? 0;
  let ranges: [number, number][] = [[1, totalPages]];
  let rangeProblem = '';
  if (pdf && settings.range.trim()) {
    try {
      ranges = parsePageRanges(settings.range, totalPages);
    } catch (cause) {
      rangeProblem = cause instanceof Error ? cause.message : 'That isn’t valid';
    }
  }

  const [vertical, horizontal] = settings.position.split('-');
  const slot = `${vertical === 'top' ? 'header' : vertical === 'middle' ? 'middle' : 'footer'}${horizontal === 'left' ? 'Left' : horizontal === 'right' ? 'Right' : 'Center'}`;
  const startNumber = Math.max(1, Number(settings.start) || 1);
  const number = (name: string) => (slot === name ? '{page}' : '');
  const rules: PageRangeRule[] = (rangeProblem ? [] : ranges).map(([startPage, endPage], index) => ({
    id: `range-${index}`,
    title: `Pages ${startPage}-${endPage}`,
    startPage,
    endPage,
    pageNumberingMode: startNumber === 1 ? 'continuous' : 'custom_start',
    customStartNumber: startNumber,
    numberFormat: settings.format as NumberFormatType,
    headerLeft: number('headerLeft'),
    headerCenter: [settings.headerText.trim(), number('headerCenter')].filter(Boolean).join(' '),
    headerRight: number('headerRight'),
    middleLeft: number('middleLeft'),
    middleCenter: number('middleCenter'),
    middleRight: number('middleRight'),
    footerLeft: number('footerLeft'),
    footerCenter: [number('footerCenter'), settings.footerText.trim()].filter(Boolean).join(' '),
    footerRight: number('footerRight'),
  }));

  const texts = layoutPageText(rules, settings.skipFirstPage, totalPages);
  const viewer = usePageViewer(pdf?.bytes, totalPages, '0', (page, { width, height }) => (
    <svg className={styles.pageMarks} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {texts[page - 1]?.map(({ text, align, row }) => (
        <text
          key={`${row}-${align}`}
          x={align === 0 ? MARGIN_X : align === 1 ? width - MARGIN_X : width / 2}
          y={height - baseline(row, height, Number(settings.fontSize) || 12)}
          textAnchor={align === 0 ? 'start' : align === 1 ? 'end' : 'middle'}
          fontFamily={`pdf-${settings.font}`}
          fontSize={Number(settings.fontSize) || 12}
          fill={settings.color}
          xmlSpace="preserve"
        >
          {text}
        </text>
      ))}
    </svg>
  ));
  const { current, showGrid } = viewer;

  const change = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    setError('');
    setDownloaded('');
    setSettings((previous) => ({ ...previous, [key]: value }));
  };

  const handleAdd = async () => {
    if (!pdf || isProcessing || rangeProblem) return;
    setError('');
    setDownloaded('');
    setIsProcessing(true);

    try {
      const textStyle: TextStyleSettings = {
        fontId: settings.font,
        fontSize: Number(settings.fontSize) || 12,
        textColor: settings.color,
        skipFirstPage: settings.skipFirstPage,
      };
      const { processPdfDocument } = await import('@/lib/pdf-processor');
      const output = await processPdfDocument({
        pdfBytes: pdf.bytes,
        rules,
        styles: textStyle,
        fontsMap: new Map(PRESET_FONTS.map((font) => [font.id, font])),
      });
      const fileName = `${pdf.name.replace(/\.pdf$/i, '') || 'document'}_numbered.pdf`;
      downloadBlob(new Blob([output as BlobPart], { type: 'application/pdf' }), fileName);
      setDownloaded(fileName);
    } catch (cause) {
      console.error('Failed to number PDF:', cause);
      setError(cause instanceof Error ? cause.message : 'Couldn’t process the file. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const notice = error || rangeProblem || (downloaded && `Downloaded ${downloaded}`) || (isLoading ? 'Loading file...' : '');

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
          meta={showGrid ? `${plural(totalPages, 'page')}, ${formatBytes(pdf.size)}` : `Page ${current} of ${totalPages}`}
          canvas={viewer.canvas()}
          footer={viewer.footer()}
          drawerTitle="Page number settings"
          summary={`${plural(totalPages, 'page')}, ${formatBytes(pdf.size)}`}
          notice={notice}
          isError={Boolean(error)}
          actions={
            <ProcessButton busy={isProcessing} disabled={Boolean(rangeProblem)} onClick={() => void handleAdd()}>
              Add Page Numbers
            </ProcessButton>
          }
        >
              <div className={`${styles.modeSettings} ${styles.groupedSettings}`}>
                <fieldset className={styles.settingsGroup}>
                  <legend>Page numbers</legend>
                  <PositionField label="Page number position" value={settings.position} onChange={(value) => change('position', value)} />
                  <div className={styles.settingsPair}>
                    <DropdownField
                      label="Format"
                      value={settings.format}
                      onChange={(value) => change('format', value)}
                      options={[
                        { value: 'arabic', label: '1, 2, 3…' },
                        { value: 'thai', label: '๑, ๒, ๓…' },
                        { value: 'roman_lower', label: 'i, ii, iii…' },
                        { value: 'roman_upper', label: 'I, II, III…' },
                        { value: 'letter', label: 'A, B, C…' },
                      ]}
                    />
                    <label className={styles.settingField}>Start at<input type="number" min="1" value={settings.start} onChange={(event) => change('start', event.target.value)} /></label>
                  </div>
                  <label className={styles.settingField}>Page range<input type="text" placeholder="Blank for all, or 1-5, 8" value={settings.range} onChange={(event) => change('range', event.target.value)} /></label>
                  <label className={styles.settingsToggle}>
                    <input type="checkbox" checked={settings.skipFirstPage} onChange={(event) => change('skipFirstPage', event.target.checked)} />
                    <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
                    <span className={styles.settingsOptionCopy}><strong>Skip first page</strong></span>
                  </label>
                </fieldset>
                <fieldset className={styles.settingsGroup}>
                  <legend>Text style</legend>
                  <div className={styles.settingsPair}>
                    <DropdownField
                      label="Font"
                      value={settings.font}
                      onChange={(value) => change('font', value)}
                      options={[
                        { value: 'sarabun', label: 'Sarabun' },
                        { value: 'prompt', label: 'Prompt' },
                        { value: 'kanit', label: 'Kanit' },
                      ]}
                    />
                    <label className={styles.settingField}>Size<input type="number" min="6" max="72" value={settings.fontSize} onChange={(event) => change('fontSize', event.target.value)} /></label>
                  </div>
                  <ColorField label="Text color" value={settings.color} onChange={(value) => change('color', value)} />
                </fieldset>
                <fieldset className={styles.settingsGroup}>
                  <legend>Header and footer</legend>
                  <label className={styles.settingField}>Header<input type="text" placeholder="e.g. Course materials" value={settings.headerText} onChange={(event) => change('headerText', event.target.value)} /></label>
                  <label className={styles.settingField}>Footer<input type="text" placeholder="Use {page} for page number" value={settings.footerText} onChange={(event) => change('footerText', event.target.value)} /></label>
                </fieldset>
              </div>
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
