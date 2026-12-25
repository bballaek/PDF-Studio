'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Check, ChevronDown, Dot } from 'lucide-react';
import { ColorPicker } from './ColorPicker';
import styles from '../page/page.module.css';

// A row with the colour's code and a dot of it; pressing it opens the picker.
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const anchor = `--anchor-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <>
      <button type="button" className={styles.colorCell} popoverTarget={id} aria-haspopup="dialog" style={{ anchorName: anchor } as CSSProperties}>
        <span>{label}</span>
        <span className={styles.colorValue}>{value.toUpperCase()}</span>
        <span className={styles.colorDot} style={{ background: value }} aria-hidden="true" />
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Choose colour: ${label}`}
        className={styles.colorPopover}
        style={{ positionAnchor: anchor, positionArea: 'bottom span-left', positionTryFallbacks: 'flip-block, flip-inline' } as CSSProperties}
      >
        <ColorPicker value={value} onChange={onChange} />
      </div>
    </>
  );
}

// In reading order, three to a row.
const PLACES = [
  ['top-left', ArrowUpLeft], ['top-center', ArrowUp], ['top-right', ArrowUpRight],
  ['middle-left', ArrowLeft], ['middle-center', Dot], ['middle-right', ArrowRight],
  ['bottom-left', ArrowDownLeft], ['bottom-center', ArrowDown], ['bottom-right', ArrowDownRight],
] as const;

// Where on the page something goes: one cell for each of nine places.
export function PositionField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();

  return (
    <div className={styles.settingField}>
      <span id={id}>{label}</span>
      <div className={styles.positionGrid} role="radiogroup" aria-labelledby={id}>
        {PLACES.map(([place, Icon]) => {
          const name = place.replace('-', ' ').replace(/^./, (first) => first.toUpperCase());
          return (
            <label key={place} title={name}>
              <input type="radio" name={id} aria-label={name} checked={place === value} onChange={() => onChange(place)} />
              <Icon size={18} aria-hidden="true" />
            </label>
          );
        })}
      </div>
    </div>
  );
}

type DropdownChoice = { value: string; label: string };

export function SegmentedField({
  label,
  options,
  value,
  onChange,
  columns = options.length,
  hideLabel = false,
}: {
  label: string;
  options: DropdownChoice[];
  value: string;
  onChange: (value: string) => void;
  /** Fewer columns than options wraps them into a grid. */
  columns?: number;
  hideLabel?: boolean;
}) {
  const id = useId();
  // -1 when the value is none of the options, such as a size typed by hand.
  const index = options.findIndex((option) => option.value === value);
  const position = {
    '--columns': columns,
    '--rows': Math.ceil(options.length / columns),
    '--column': index % columns,
    '--row': Math.floor(index / columns),
  } as CSSProperties;

  return (
    <div className={styles.settingField}>
      <span id={id} className={hideLabel ? styles.srOnly : undefined}>{label}</span>
      <div className={styles.segmented} role="radiogroup" aria-labelledby={id} style={position}>
        {index >= 0 && <span className={styles.segmentedPill} aria-hidden="true" />}
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={id} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function DropdownField({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: DropdownChoice[];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    const currentIndex = items.indexOf(event.currentTarget);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % items.length;
    if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + items.length) % items.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = items.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex]?.focus();
    }
  };

  const chooseOption = (option: DropdownChoice) => {
    onChange(option.value);
    setIsOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <div className={`${styles.settingField} ${styles.dropdownField}`} ref={rootRef}>
      <span className={styles.settingFieldLabel} id={`${id}-label`}>{label}</span>
      <button
        ref={triggerRef}
        type="button"
        className={styles.dropdownTrigger}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={`${id}-menu`}
        onClick={() => setIsOpen((current) => !current)}
        onKeyDown={(event) => {
          if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <span id={`${id}-value`}>{selectedOption.label}</span>
        <ChevronDown size={16} aria-hidden="true" className={isOpen ? styles.dropdownChevronOpen : ''} />
      </button>
      {isOpen && (
        <div ref={menuRef} id={`${id}-menu`} className={styles.dropdownMenu} role="menu" aria-labelledby={`${id}-label`}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              className={styles.dropdownOption}
              onClick={() => chooseOption(option)}
              onKeyDown={handleMenuKeyDown}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={16} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
