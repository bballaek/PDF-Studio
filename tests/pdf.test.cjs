const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, StandardFonts, degrees } = require('pdf-lib');
const JSZip = require('jszip');
const { lib, arrayBuffer, textOnScreen, encryptedPdf } = require('./helpers.cjs');

const { mergePdfDocuments } = lib('pdf-merger');
const { extractSelectedPages, splitBySize, splitIntoParts } = lib('pdf-splitter');
const { formatPageList, parseSplitPoints, partsStartingAt } = lib('page-ranges');
const { processPdfDocument } = lib('pdf-processor');
const { applyWatermarkToPdf } = lib('pdf-watermark');
const { PRESET_FONTS } = lib('font-manager');
const fonts = new Map(PRESET_FONTS.map((font) => [font.id, font]));

async function threePages() {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const word of ['one', 'two', 'three']) document.addPage([300, 400]).drawText(word, { x: 50, y: 300, font });
  return document.save();
}

async function rotatedPages() {
  const document = await PDFDocument.create();
  for (const angle of [0, 90, 180, 270]) document.addPage([400, 600]).setRotation(degrees(angle));
  return arrayBuffer(await document.save());
}

test('merge keeps every page in order', async () => {
  const bytes = arrayBuffer(await threePages());
  const merged = await mergePdfDocuments([{ id: 'a', name: 'a.pdf', bytes }, { id: 'b', name: 'b.pdf', bytes }]);
  assert.deepEqual((await textOnScreen(merged)).map((item) => item.text), ['one', 'two', 'three', 'one', 'two', 'three']);
});

test('extract keeps only the chosen pages', async () => {
  const { blob } = await extractSelectedPages(arrayBuffer(await threePages()), [1, 3], false, 'a.pdf');
  const items = await textOnScreen(new Uint8Array(await blob.arrayBuffer()));
  assert.deepEqual(items.map((item) => item.text), ['one', 'three']);
});

const partNames = async (blob) => Object.keys((await JSZip.loadAsync(await blob.arrayBuffer())).files).sort();

test('split points become consecutive parts', async () => {
  assert.deepEqual(partsStartingAt(parseSplitPoints('3, 1', 5), 5), [[1, 1], [2, 3], [4, 5]]);
  assert.throws(() => parseSplitPoints('5', 5));
  const blob = await splitIntoParts(arrayBuffer(await threePages()), [[1, 2], [3, 3]], 'a.pdf');
  assert.deepEqual(await partNames(blob), ['a-page-3.pdf', 'a-pages-1-2.pdf']);
});

test('picked pages are written as ranges', () => {
  assert.equal(formatPageList([6, 2, 1, 3]), '1-3, 6');
});

test('splitting by size keeps every part under the limit', async () => {
  const bytes = arrayBuffer(await threePages());
  const onePage = await extractSelectedPages(bytes, [1], false, 'a.pdf');
  const limit = onePage.blob.size + 20;
  const zip = await JSZip.loadAsync(await (await splitBySize(bytes, limit, 'a.pdf')).arrayBuffer());
  const sizes = await Promise.all(Object.values(zip.files).map(async (file) => (await file.async('uint8array')).length));
  assert.equal(sizes.length, 3);
  assert.ok(sizes.every((size) => size <= limit));
  await assert.rejects(splitBySize(bytes, 10, 'a.pdf'), /over the size limit/);
});

test('merging an encrypted PDF never returns blank pages', async () => {
  const bytes = encryptedPdf();
  assert.deepEqual((await textOnScreen(bytes.slice())).map((item) => item.text), ['Secret text']);
  let output;
  try {
    output = await mergePdfDocuments([{ id: 'a', name: 'locked.pdf', bytes: arrayBuffer(bytes) }]);
  } catch {
    return; // Refusing is fine.
  }
  assert.deepEqual((await textOnScreen(output)).map((item) => item.text), ['Secret text']);
});

test('page numbers stay upright at the bottom of rotated pages', async () => {
  const output = await processPdfDocument({
    pdfBytes: await rotatedPages(),
    rules: [{ id: 'r', title: '', enabled: true, startPage: 1, endPage: 4, pageNumberingMode: 'continuous', customStartNumber: 1, numberFormat: 'arabic', headerLeft: '', headerCenter: '', headerRight: '', footerLeft: '', footerCenter: 'NUMBER{page}', footerRight: '' }],
    positions: { topMargin: 35, bottomMargin: 35, leftMargin: 45, rightMargin: 45, headerYOffset: 0, footerYOffset: 0 },
    styles: { fontId: 'sarabun', fontSize: 14, textColor: '#000000', opacity: 1, excludedPages: '' },
    fontsMap: fonts,
  });
  const items = await textOnScreen(output);
  assert.equal(items.length, 4);
  for (const item of items) {
    assert.equal(item.angle, 0, `page ${item.page} angle`);
    assert.ok(Math.abs(item.x - 0.5) < 0.02 && item.y > 0.85, `page ${item.page} at ${item.x.toFixed(2)}, ${item.y.toFixed(2)}`);
  }
});

test('a horizontal watermark reads the same on rotated pages', async () => {
  const output = await applyWatermarkToPdf({
    pdfBytes: await rotatedPages(),
    watermark: { text: 'WATERMARK', pattern: 'horizontal', fontSize: 48, opacity: 0.5, color: '#000000', fontId: 'sarabun', scope: 'all', customPages: '', angle: -45 },
    fontsMap: fonts,
  });
  for (const item of await textOnScreen(output)) {
    assert.equal(item.angle, 0, `page ${item.page} angle`);
    assert.ok(Math.abs(item.x - 0.5) < 0.02, `page ${item.page} centred`);
  }
});
