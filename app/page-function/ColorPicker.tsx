'use client';

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { hexToHsv, hsvToHex, type Hsv } from '@/lib/color';
import styles from '../page/page.module.css';

const clamp = (n: number) => Math.min(Math.max(n, 0), 100);

// Any colour: a square for saturation and brightness over a hue bar. From w-components.
export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  // Kept as HSV: a grey or black has no hue of its own, and the bar must not jump.
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [seen, setSeen] = useState(value);
  const latest = useRef(value);

  if (value !== seen) {
    setSeen(value);
    if (hsvToHex(hsv) !== value.toUpperCase()) setHsv(hexToHsv(value));
  }

  function update(next: Hsv) {
    setHsv(next);
    latest.current = hsvToHex(next);
    onChange(latest.current);
  }

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    update({
      h: hsv.h,
      s: clamp(((event.clientX - box.left) / box.width) * 100),
      v: clamp(100 - ((event.clientY - box.top) / box.height) * 100),
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = event.shiftKey ? 10 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key];
    if (!by) return;
    event.preventDefault();
    update({ h: hsv.h, s: clamp(hsv.s + by[0]), v: clamp(hsv.v + by[1]) });
  }

  const pure = `hsl(${hsv.h} 100% 50%)`;
  const hue = Math.round(hsv.h);

  return (
    <div className={styles.picker}>
      <div
        className={styles.pickerArea}
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s)}
        aria-valuetext={`Saturation ${Math.round(hsv.s)}%, brightness ${Math.round(hsv.v)}%`}
        style={{ background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, ${pure})` }}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event);
        }}
      >
        <span className={styles.pickerThumb} style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, background: hsvToHex(hsv) }} />
      </div>
      <label className={styles.pickerHue}>
        <span><strong>Hue</strong><span>{hue}°</span></span>
        <input
          type="range"
          min={0}
          max={360}
          value={hue}
          aria-label="Hue"
          aria-valuetext={`${hue}°`}
          style={{ '--thumb': pure } as CSSProperties}
          onChange={(event) => update({ ...hsv, h: Number(event.target.value) })}
        />
      </label>
    </div>
  );
}
