'use client';

import { useState, type CSSProperties } from 'react';
import { LayoutGrid, RotateCcw, X } from 'lucide-react';
import { formatLength, printArea, type Piece, type SplitGrid } from '@/lib/image-splitter';
import { Strip, useArrowKeys, useZoom } from './pageViewer';
import styles from '../page/page.module.css';

// Where a crop of the image sits, as CSS background percentages.
const offset = (start: number, length: number, total: number) =>
  total - length > 0.5 ? (start / (total - length)) * 100 : 0;

/** The sheets of a poster: all of them in place, or one at a time like the PDF pages. */
export function useSheetViewer({ url, name, image, grid, excluded, onToggle, numbered }: {
  url: string;
  name: string;
  image: { width: number; height: number };
  grid: SplitGrid | null;
  /** Numbers of the sheets left out of the download. */
  excluded: ReadonlySet<number>;
  onToggle: (number: number) => void;
  /** Whether the download prints sheet numbers, so the preview matches. */
  numbered: boolean;
}) {
  const [view, setView] = useState({ url: '', current: 1, showAll: true });
  const { setZoom, sheet: zoomSheet, control } = useZoom();
  const count = grid?.pieces.length ?? 0;
  // Another image starts with all the sheets; fewer sheets keep the last one on show.
  const showAll = view.url !== url || view.showAll;
  const current = view.url === url ? Math.max(1, Math.min(view.current, count)) : 1;
  const show = (number: number) => setView({ url, current: number, showAll: false });
  useArrowKeys(showAll ? 0 : count, (change) => show(change(current)));

  if (!grid) return { sheet: null, canvas: null, footer: null };

  // Automatic mode prints whole sheets; manual mode divides the poster evenly.
  const cell = grid.mode === 'auto'
    ? grid.paper
    : { width: grid.print.width / grid.columns, height: grid.print.height / grid.rows };
  const shape = cell.width / cell.height;
  // Rows overlap the number strip, so the joined view leaves it out.
  const joined = grid.mode === 'auto' ? printArea(grid) : cell;
  const joinedShape = joined.width / joined.height;
  // More numbers than this are too small to read.
  const showNumbers = numbered && grid.columns <= 20 && count <= 100;

  // A piece smaller than the sheet prints in its top-left corner.
  const print = ({ size, source }: Piece, sheet = cell) => (
    <span
      className={styles.sheetPrint}
      style={{
        width: `${(size.width / sheet.width) * 100}%`,
        height: `${(size.height / sheet.height) * 100}%`,
        backgroundImage: `url("${url}")`,
        backgroundSize: `${(image.width / source.width) * 100}% ${(image.height / source.height) * 100}%`,
        backgroundPosition: `${offset(source.x, source.width, image.width)}% ${offset(source.y, source.height, image.height)}%`,
      }}
    />
  );

  const all = (
    <div className={styles.sheetStage}>
      <figure className={styles.sheetFigure} style={{ '--ratio': (grid.columns * joined.width) / (grid.rows * joined.height) } as CSSProperties}>
        <span className={styles.sheetWidth}>{formatLength(grid.print.width)}</span>
        <span className={styles.sheetHeight}>{formatLength(grid.print.height)}</span>
        <div
          className={styles.sheetGrid}
          aria-label={`Preview of ${name} on ${count} sheets`}
          style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}
        >
          {grid.pieces.map((piece) => {
            const out = excluded.has(piece.number);
            return (
              <span key={piece.number} className={`${styles.sheet} ${out ? styles.sheetOut : ''}`} style={{ aspectRatio: joinedShape }}>
                {print(piece, joined)}
                {showNumbers && <b aria-hidden="true">{piece.number}</b>}
                <button
                  type="button"
                  className={styles.sheetOpen}
                  aria-label={`View sheet ${piece.number}${out ? ', left out' : ''}`}
                  onClick={() => show(piece.number)}
                />
                <button
                  type="button"
                  className={styles.sheetToggle}
                  aria-label={`Leave out sheet ${piece.number}`}
                  aria-pressed={out}
                  title={out ? 'Put back' : 'Leave out'}
                  onClick={() => onToggle(piece.number)}
                >
                  {out ? <RotateCcw size={12} aria-hidden="true" /> : <X size={12} aria-hidden="true" />}
                </button>
              </span>
            );
          })}
        </div>
      </figure>
    </div>
  );

  const piece = grid.pieces[current - 1];
  const out = excluded.has(current);
  const single = (
    <div className={styles.pageView}>
      <div className={styles.pageCaption}><span>Sheet {current}</span></div>
      <div className={styles.stage}>
        {zoomSheet(current, shape, (
          <span className={`${styles.sheet} ${out ? styles.sheetOut : ''}`} style={{ aspectRatio: shape }}>
            {print(piece)}
            {numbered && grid.mode === 'auto' && <b aria-hidden="true">{current}</b>}
          </span>
        ))}
      </div>
      <div className={styles.pageActions}>
        <button type="button" className={styles.smallButton} aria-pressed={out} onClick={() => onToggle(current)}>
          {out ? <RotateCcw size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
          {out ? `Put back sheet ${current}` : `Leave out sheet ${current}`}
        </button>
      </div>
    </div>
  );

  // The small preview fits the sheet inside the same box a PDF page gets.
  const thumbnail = (number: number) => (
    <span className={styles.pageThumb}>
      <span
        className={styles.sheet}
        style={{ aspectRatio: shape, ...(shape > 3 / 4 ? { width: '100%' } : { height: '100%' }) }}
      >
        {print(grid.pieces[number - 1])}
      </span>
    </span>
  );

  const footer = (
    <>
      <div className={styles.editorTools}>
        <button
          type="button"
          className={styles.roundButton}
          aria-pressed={showAll}
          aria-label="Show all sheets"
          title="Show all sheets"
          onClick={() => {
            setZoom(1);
            setView({ url, current, showAll: !showAll });
          }}
        >
          <LayoutGrid size={18} aria-hidden="true" />
        </button>
        {!showAll && control}
      </div>
      {showAll ? <div /> : (
        <Strip noun="Sheet" count={count} current={current} onSelect={show} item={thumbnail} dimmed={(number) => excluded.has(number)} />
      )}
    </>
  );

  return { sheet: showAll ? null : current, canvas: showAll ? all : single, footer };
}
