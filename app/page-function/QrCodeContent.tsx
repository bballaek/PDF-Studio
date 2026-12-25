'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, QrCode } from 'lucide-react';
import type { AppMode } from '@/lib/types';
import {
  contactPayload,
  createQrSvg,
  isHardToScan,
  prepareLogo,
  svgDataUrl,
  svgToPng,
  wifiPayload,
  type ContactDetails,
  type QrErrorCorrection,
  type QrStyle,
  type WifiDetails,
} from '@/lib/qr-code';
import { DeleteIcon } from '../page/FileIcons';
import { downloadBlob } from '@/lib/download';
import { useWindowFileDrop } from '../useWindowFileDrop';
import { ColorField, DropdownField } from './fields';
import styles from '../page/page.module.css';

type QrType = 'link' | 'wifi' | 'contact';

const CONTACT_FIELDS: { key: keyof ContactDetails; label: string; type: string; autoComplete: string }[] = [
  { key: 'firstName', label: 'First name', type: 'text', autoComplete: 'given-name' },
  { key: 'lastName', label: 'Last name', type: 'text', autoComplete: 'family-name' },
  { key: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel' },
  { key: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { key: 'company', label: 'Company', type: 'text', autoComplete: 'organization' },
  { key: 'website', label: 'Website', type: 'url', autoComplete: 'url' },
];

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function QrCodeContent({
  tool,
  otherTools,
}: {
  tool: { title: string; description: string };
  otherTools: { mode: AppMode; title: string }[];
}) {
  const logoInput = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<QrType>('link');
  const [link, setLink] = useState('');
  const [wifi, setWifi] = useState<WifiDetails>({ ssid: '', password: '', security: 'WPA', hidden: false });
  const [contact, setContact] = useState<ContactDetails>({
    firstName: '', lastName: '', phone: '', email: '', company: '', website: '',
  });
  const [foreground, setForeground] = useState('#000000');
  const [background, setBackground] = useState('#ffffff');
  const [style, setStyle] = useState<QrStyle>('square');
  const [errorCorrection, setErrorCorrection] = useState<QrErrorCorrection>('M');
  const [pngSize, setPngSize] = useState('1024');
  const [logo, setLogo] = useState<{ name: string; dataUrl: string } | null>(null);
  const [error, setError] = useState('');
  // A stray drop would replace the page and lose what was typed.
  useWindowFileDrop(() => {});

  let text = '';
  if (type === 'link') text = link.trim();
  else if (type === 'wifi') text = wifi.ssid ? wifiPayload(wifi) : '';
  else if (contact.firstName.trim() || contact.lastName.trim() || contact.company.trim()) {
    text = contactPayload(contact);
  }

  // A logo hides part of the code, so it needs the strongest error correction.
  const level: QrErrorCorrection = logo ? 'H' : errorCorrection;

  const { svg, tooLong } = useMemo(() => {
    if (!text) return { svg: null, tooLong: false };
    try {
      return {
        svg: createQrSvg({
          text, style, errorCorrection: level, foreground, background,
          logo: logo?.dataUrl ?? null, size: Number(pngSize),
        }),
        tooLong: false,
      };
    } catch (cause) {
      console.warn('Could not create QR code:', cause);
      return { svg: null, tooLong: true };
    }
  }, [text, style, level, foreground, background, logo, pngSize]);

  const emptyHint = type === 'link'
    ? 'Enter a link to see your QR code.'
    : type === 'wifi'
      ? 'Enter the network name to see your QR code.'
      : 'Enter a name or company to see your QR code.';

  const chooseLogo = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_LOGO_BYTES) {
      setError('Choose an image up to 2 MB.');
      return;
    }
    try {
      setLogo({ name: file.name, dataUrl: await prepareLogo(file) });
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Couldn’t read that image.');
    }
  };

  const downloadPng = async () => {
    if (!svg) return;
    try {
      downloadBlob(await svgToPng(svg, Number(pngSize)), 'qr-code.png');
      setError('');
    } catch (cause) {
      console.error('Failed to export QR code:', cause);
      setError('Couldn’t create the PNG. Please try again.');
    }
  };

  return (
    <div className={styles.functionContent}>
      <header className={styles.functionHeading}>
        <h1 className={styles.functionTitle}>{tool.title}</h1>
        <p className={styles.functionDescription}>{tool.description}</p>
      </header>

      <div className={styles.uploadedWorkspace}>
        <section className={styles.settingsPanel} aria-label="QR code content and design">
          <div className={styles.settingsPanelInner}>
            <div className={`${styles.modeSettings} ${styles.qrFields}`}>
              <DropdownField
                label="Type"
                value={type}
                onChange={(value) => setType(value as QrType)}
                options={[
                  { value: 'link', label: 'Link' },
                  { value: 'wifi', label: 'Wi-Fi network' },
                  { value: 'contact', label: 'Contact card' },
                ]}
              />

              {type === 'link' && (
                <label className={styles.settingField}>
                  Link
                  <input type="url" inputMode="url" placeholder="https://example.com" value={link} onChange={(event) => setLink(event.target.value)} />
                </label>
              )}

              {type === 'wifi' && (
                <>
                  <label className={styles.settingField}>
                    Network name (SSID)
                    <input type="text" autoComplete="off" value={wifi.ssid} onChange={(event) => setWifi({ ...wifi, ssid: event.target.value })} />
                  </label>
                  <DropdownField
                    label="Security"
                    value={wifi.security}
                    onChange={(value) => setWifi({ ...wifi, security: value as WifiDetails['security'] })}
                    options={[
                      { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
                      { value: 'WEP', label: 'WEP' },
                      { value: 'nopass', label: 'No password' },
                    ]}
                  />
                  {wifi.security !== 'nopass' && (
                    <label className={styles.settingField}>
                      Password
                      <input type="text" autoComplete="off" spellCheck={false} value={wifi.password} onChange={(event) => setWifi({ ...wifi, password: event.target.value })} />
                    </label>
                  )}
                  <label className={styles.settingsToggle}>
                    <input type="checkbox" checked={wifi.hidden} onChange={(event) => setWifi({ ...wifi, hidden: event.target.checked })} />
                    <span className={styles.toggleTrack} aria-hidden="true"><span /></span>
                    <span className={styles.settingsOptionCopy}><strong>Hidden network</strong></span>
                  </label>
                </>
              )}

              {type === 'contact' && (
                <div className={styles.qrPair}>
                  {CONTACT_FIELDS.map((field) => (
                    <label className={styles.settingField} key={field.key}>
                      {field.label}
                      <input type={field.type} autoComplete={field.autoComplete} value={contact[field.key]} onChange={(event) => setContact({ ...contact, [field.key]: event.target.value })} />
                    </label>
                  ))}
                </div>
              )}

              <h2 className={styles.qrSectionTitle}>Colors, style and logo</h2>
              <div className={styles.qrPair}>
                <ColorField label="Code color" value={foreground} onChange={setForeground} />
                <ColorField label="Background color" value={background} onChange={setBackground} />
                <DropdownField
                  label="Style"
                  value={style}
                  onChange={(value) => setStyle(value as QrStyle)}
                  options={[
                    { value: 'square', label: 'Square' },
                    { value: 'rounded', label: 'Rounded' },
                    { value: 'dots', label: 'Dots' },
                  ]}
                />
                <DropdownField
                  label="Error correction"
                  value={level}
                  onChange={(value) => setErrorCorrection(value as QrErrorCorrection)}
                  options={logo
                    ? [{ value: 'H', label: 'High · 30%' }]
                    : [
                        { value: 'L', label: 'Low · 7%' },
                        { value: 'M', label: 'Medium · 15%' },
                        { value: 'Q', label: 'Quartile · 25%' },
                        { value: 'H', label: 'High · 30%' },
                      ]}
                />
                <DropdownField
                  label="PNG size"
                  value={pngSize}
                  onChange={setPngSize}
                  options={['512', '1024', '2048', '4096'].map((value) => ({ value, label: `${value} × ${value} px` }))}
                />
              </div>

              <input
                ref={logoInput}
                className={styles.uploadInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                aria-label="Choose a logo image"
                onChange={(event) => {
                  void chooseLogo(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <div className={styles.qrLogoRow}>
                <button type="button" className={styles.homeChangeButton} onClick={() => logoInput.current?.click()}>
                  <ImagePlus size={16} aria-hidden="true" />
                  {logo ? 'Change logo' : 'Add logo'}
                </button>
                {logo && (
                  <>
                    <span className={styles.qrLogoName} title={logo.name}>{logo.name}</span>
                    <button type="button" className={styles.clearAction} onClick={() => setLogo(null)} aria-label="Remove logo">
                      <DeleteIcon size={16} />
                    </button>
                  </>
                )}
              </div>
              {logo && <p className={styles.settingsHelp}>With a logo, error correction is set to High.</p>}
            </div>
          </div>
        </section>

        <section className={styles.qrResult} aria-label="Your QR code">
          <div className={styles.qrPreview}>
            {svg ? (
              <Image src={svgDataUrl(svg)} alt="Preview of your QR code" width={256} height={256} unoptimized />
            ) : (
              <>
                <QrCode size={48} strokeWidth={1.5} aria-hidden="true" />
                <p role="status">{tooLong ? 'That’s too much text for one QR code. Shorten it or lower error correction.' : emptyHint}</p>
              </>
            )}
          </div>
          {svg && isHardToScan(foreground, background) && (
            <p className={styles.uploadError} role="alert">
              This color pair may not scan. Use a much darker code color than the background.
            </p>
          )}
          {error && <p className={styles.uploadError} role="alert">{error}</p>}
          <button type="button" className={styles.processButton} disabled={!svg} onClick={() => void downloadPng()}>
            <Download size={17} aria-hidden="true" />
            Download PNG
          </button>
          <button
            type="button"
            className={styles.qrSecondaryDownload}
            disabled={!svg}
            onClick={() => svg && downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg')}
          >
            <Download size={17} aria-hidden="true" />
            Download SVG
          </button>
          <p className={styles.processNote}>Created on your device · Test it with your phone before sharing</p>
        </section>
      </div>

      <nav className={styles.otherTools} aria-label="Other tools">
        <span>Other tools:</span>
        {otherTools.map(({ mode, title }) => (
          <Link href={{ pathname: '/page-function', query: { mode } }} key={mode}>
            {title}
          </Link>
        ))}
      </nav>
    </div>
  );
}
