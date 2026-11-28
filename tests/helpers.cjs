const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const lib = (name) => require(path.join(__dirname, '.build', name));

// The app fetches its fonts from public/; serve them from disk here.
globalThis.fetch = async (url) => new Response(fs.readFileSync(path.join(root, 'public', String(url))));

const arrayBuffer = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

// Where each text run appears as a viewer shows the page: fractions from the
// top-left corner, plus its on-screen angle.
async function textOnScreen(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const document = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const found = [];
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    for (const item of (await page.getTextContent()).items) {
      if (!item.str.trim()) continue;
      const m = pdfjs.Util.transform(viewport.transform, item.transform);
      const length = Math.hypot(m[0], m[1]);
      found.push({
        page: number,
        text: item.str,
        x: (m[4] + (m[0] / length) * (item.width / 2)) / viewport.width,
        y: (m[5] + (m[1] / length) * (item.width / 2)) / viewport.height,
        angle: Math.round((Math.atan2(m[1], m[0]) * 180) / Math.PI),
      });
    }
  }
  return found;
}

// A minimal encrypted PDF (standard security handler, 40-bit RC4, empty user
// password) containing the words "Secret text".
function encryptedPdf() {
  const md5 = (...parts) => createHash('md5').update(Buffer.concat(parts)).digest();
  const rc4 = (key, data) => {
    const s = [...Array(256).keys()];
    for (let i = 0, j = 0; i < 256; i++) {
      j = (j + s[i] + key[i % key.length]) & 255;
      [s[i], s[j]] = [s[j], s[i]];
    }
    const out = Buffer.alloc(data.length);
    for (let k = 0, i = 0, j = 0; k < data.length; k++) {
      i = (i + 1) & 255;
      j = (j + s[i]) & 255;
      [s[i], s[j]] = [s[j], s[i]];
      out[k] = data[k] ^ s[(s[i] + s[j]) & 255];
    }
    return out;
  };
  const pad = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
  const id = Buffer.from('0123456789abcdef0123456789abcdef', 'hex');
  const permissions = Buffer.alloc(4);
  permissions.writeInt32LE(-4);
  const owner = rc4(md5(pad).subarray(0, 5), pad);
  const key = md5(pad, owner, permissions, id).subarray(0, 5);
  const user = rc4(key, pad);
  const content = rc4(
    md5(key, Buffer.from([4, 0, 0, 0, 0])).subarray(0, 10),
    Buffer.from('BT /F1 24 Tf 50 300 Td (Secret text) Tj ET'),
  );
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    Buffer.concat([Buffer.from(`<</Length ${content.length}>>\nstream\n`), content, Buffer.from('\nendstream')]),
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
    `<</Filter/Standard/V 1/R 2/O<${owner.toString('hex')}>/U<${user.toString('hex')}>/P -4>>`,
  ];
  const parts = [Buffer.from('%PDF-1.4\n')];
  let length = parts[0].length;
  const offsets = objects.map((object, index) => {
    const offset = length;
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), Buffer.from(object), Buffer.from('\nendobj\n')]);
    parts.push(chunk);
    length += chunk.length;
    return offset;
  });
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const hex = id.toString('hex');
  parts.push(Buffer.from(`xref\n0 7\n0000000000 65535 f \n${table}trailer\n<</Size 7/Root 1 0 R/Encrypt 6 0 R/ID[<${hex}><${hex}>]>>\nstartxref\n${length}\n%%EOF`));
  return new Uint8Array(Buffer.concat(parts));
}

module.exports = { root, lib, arrayBuffer, textOnScreen, encryptedPdf };
