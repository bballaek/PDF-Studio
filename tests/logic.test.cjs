const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lib } = require('./helpers.cjs');

const { formatPageNumber } = lib('number-utils');
const { computeGrid, countPdfPages, paperSizeMm } = lib('image-splitter');
const { wifiPayload, contactPayload, createQrSvg, isHardToScan } = lib('qr-code');

test('page numbers format in every style, including Thai numerals', () => {
  assert.equal(formatPageNumber(12, 'arabic'), '12');
  assert.equal(formatPageNumber(12, 'thai'), '๑๒');
  assert.equal(formatPageNumber(14, 'roman_lower'), 'xiv');
  assert.equal(formatPageNumber(28, 'letter'), 'AB');
});

const split = (options) =>
  computeGrid({
    image: { width: 2000, height: 1000 },
    print: { width: 2000, height: 1000 },
    paper: paperSizeMm('A4', 'portrait'),
    mode: 'auto',
    manual: { rows: 2, columns: 2 },
    ...options,
  });

test('a 2 x 1 m board needs 40 A4 sheets', () => {
  const grid = split({});
  assert.equal(`${grid.columns}x${grid.rows}`, '10x4');
  assert.equal(countPdfPages(grid), 40);
});

test('manual pieces larger than a sheet are tiled across PDF pages', () => {
  const grid = split({ mode: 'manual' });
  assert.equal(grid.pieces.length, 4);
  assert.equal(countPdfPages(grid), 40);
});

test('the splitter rejects empty and oversized grids', () => {
  assert.equal(split({ mode: 'manual', manual: { rows: 0, columns: 2 } }), null);
  assert.equal(split({ print: { width: 50000, height: 50000 } }), null);
});

test('Wi-Fi codes escape reserved characters', () => {
  assert.equal(
    wifiPayload({ ssid: 'Home;Net', password: 'a:b,c\\d', security: 'WPA', hidden: false }),
    'WIFI:T:WPA;S:Home\\;Net;P:a\\:b\\,c\\\\d;;',
  );
});

test('contact cards keep Thai names and escape commas', () => {
  const card = contactPayload({ firstName: 'สมชาย', lastName: 'Doe', phone: '', email: '', company: 'Acme, Inc.', website: '' });
  assert.match(card, /FN:สมชาย Doe/);
  assert.match(card, /ORG:Acme\\, Inc\./);
});

test('a QR code renders, and a pale code is flagged as hard to scan', () => {
  const svg = createQrSvg({ text: 'https://example.com', style: 'square', errorCorrection: 'M', foreground: '#000000', background: '#ffffff', logo: null, size: 512 });
  assert.match(svg, /^<svg [^>]*width="512"/);
  assert.equal(isHardToScan('#000000', '#ffffff'), false);
  assert.equal(isHardToScan('#dddddd', '#ffffff'), true);
});
