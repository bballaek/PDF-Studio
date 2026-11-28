import qrcode from 'qrcode-generator';

// The library defaults to one byte per character, which garbles Thai and other
// non-Latin text.
qrcode.stringToBytes = (text: string) => Array.from(new TextEncoder().encode(text));

export type QrStyle = 'square' | 'rounded' | 'dots';
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export type WifiDetails = {
  ssid: string;
  password: string;
  security: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
};

export type ContactDetails = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  company: string;
  website: string;
};

export function wifiPayload({ ssid, password, security, hidden }: WifiDetails) {
  const escape = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');
  const passwordPart = security === 'nopass' ? '' : `P:${escape(password)};`;
  return `WIFI:T:${security};S:${escape(ssid)};${passwordPart}${hidden ? 'H:true;' : ''};`;
}

export function contactPayload(contact: ContactDetails) {
  const clean = (value: string) =>
    value.trim().replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const first = clean(contact.firstName);
  const last = clean(contact.lastName);
  const optional: [string, string][] = [
    ['ORG', contact.company],
    ['TEL', contact.phone],
    ['EMAIL', contact.email],
    ['URL', contact.website],
  ];
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${last};${first};;;`,
    `FN:${[first, last].filter(Boolean).join(' ') || clean(contact.company)}`,
    ...optional.filter(([, value]) => value.trim()).map(([key, value]) => `${key}:${clean(value)}`),
    'END:VCARD',
  ].join('\r\n');
}

const QUIET_ZONE = 4;
// Share of the code's width the logo covers. Small enough for High error
// correction to recover what it hides.
const LOGO_SHARE = 0.2;

export function createQrSvg({
  text,
  style,
  errorCorrection,
  foreground,
  background,
  logo,
  size,
}: {
  text: string;
  style: QrStyle;
  errorCorrection: QrErrorCorrection;
  foreground: string;
  background: string;
  logo: string | null;
  size: number;
}) {
  const code = qrcode(0, errorCorrection);
  code.addData(text, 'Byte');
  code.make();

  const count = code.getModuleCount();
  const total = count + QUIET_ZONE * 2;
  // The three corner markers are drawn as whole shapes so scanners can find them.
  const finderOrigins = [[0, 0], [0, count - 7], [count - 7, 0]];
  const inFinder = (row: number, column: number) =>
    finderOrigins.some(([top, left]) => row >= top && row < top + 7 && column >= left && column < left + 7);

  const parts: string[] = [];
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (!code.isDark(row, column) || inFinder(row, column)) continue;
      const x = column + QUIET_ZONE;
      const y = row + QUIET_ZONE;
      if (style === 'dots') parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.45"/>`);
      else if (style === 'rounded') parts.push(`<rect x="${x}" y="${y}" width="1" height="1" rx="0.35"/>`);
      else parts.push(`<path d="M${x} ${y}h1v1h-1z"/>`);
    }
  }

  const rounded = style !== 'square';
  for (const [top, left] of finderOrigins) {
    const x = left + QUIET_ZONE;
    const y = top + QUIET_ZONE;
    parts.push(
      `<rect x="${x}" y="${y}" width="7" height="7" rx="${rounded ? 2 : 0}"/>`,
      `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="${rounded ? 1.3 : 0}" fill="${background}"/>`,
      `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${rounded ? 0.8 : 0}"/>`,
    );
  }

  if (logo) {
    const logoSize = count * LOGO_SHARE;
    const start = (total - logoSize) / 2;
    parts.push(
      `<rect x="${start - 0.75}" y="${start - 0.75}" width="${logoSize + 1.5}" height="${logoSize + 1.5}" rx="1" fill="${background}"/>`,
      `<image x="${start}" y="${start}" width="${logoSize}" height="${logoSize}" href="${logo}" preserveAspectRatio="xMidYMid meet"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}"${style === 'square' ? ' shape-rendering="crispEdges"' : ''}><rect width="${total}" height="${total}" fill="${background}"/><g fill="${foreground}">${parts.join('')}</g></svg>`;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Many scanners expect a clearly darker code on a lighter background.
export function isHardToScan(foreground: string, background: string) {
  const code = luminance(foreground);
  const behind = luminance(background);
  return code >= behind || (behind + 0.05) / (code + 0.05) < 3;
}

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Couldn’t read that image.'));
    image.src = source;
  });
}

export const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export async function svgToPng(svg: string, size: number) {
  const image = await loadImage(svgDataUrl(svg));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d')!.drawImage(image, 0, 0, size, size);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Couldn’t create the PNG.');
  return blob;
}

// Logos are redrawn as a small PNG, which keeps the download light and strips
// anything active that an uploaded SVG might contain.
export async function prepareLogo(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
