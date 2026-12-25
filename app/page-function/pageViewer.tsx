'use client';

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, LayoutGrid, LoaderCircle, Minus, Plus } from 'lucide-react';
import { pagesBetween } from '@/lib/page-ranges';
import { getPdfJs } from '@/lib/pdfjs-worker';
import styles from '../page/page.module.css';

type PdfDocument = Awaited<ReturnType<Awaited<ReturnType<typeof getPdfJs>>['getDocument']>['promise']>;

// Draws one page as a JPEG of the given width, turned by `rotation` degrees.
async function renderPage(document: PdfDocument, number: number, width: number, rotation = 0) {
  const page = await document.getPage(number);
  const turn = (page.rotate + rotation) % 360;
  const scale = width / page.getViewport({ scale: 1, rotation: turn }).width;
  const viewport = page.getViewport({ scale, rotation: turn });
  const canvas = window.document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.9);
}

const ZOOMS = [1, 1.5, 2, 3];

export type PageSize = { width: number; height: number };

type StripMarks = {
  dimmed?: (page: number) => boolean;
  checked?: (page: number) => boolean;
  /** Drawn between this page and the next. */
  after?: (page: number) => ReactNode;
};

// Zoom inside a sheet that keeps its fitted size: buttons, wheel and drag.
export function useZoom() {
  const [zoom, setZoom] = useState(1);
  // The point under the mouse, which stays put while the wheel zooms.
  const zoomAnchor = useRef<{ image: Element; x: number; y: number; atX: number; atY: number } | null>(null);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const scroller = anchor?.image.parentElement;
    if (!anchor || !scroller) return;
    zoomAnchor.current = null;
    const box = anchor.image.getBoundingClientRect();
    scroller.scrollLeft += box.left + anchor.atX * box.width - anchor.x;
    scroller.scrollTop += box.top + anchor.atY * box.height - anchor.y;
  }, [zoom]);

  // Added by hand because React's wheel listener cannot stop the page zooming.
  const zoomWithWheel = (scroller: HTMLDivElement) => {
    const onWheel = (event: WheelEvent) => {
      const image = scroller.firstElementChild;
      if (!image) return;
      event.preventDefault();
      const box = image.getBoundingClientRect();
      zoomAnchor.current = { image, x: event.clientX, y: event.clientY, atX: (event.clientX - box.left) / box.width, atY: (event.clientY - box.top) / box.height };
      // A trackpad pinch arrives as small ctrl+wheel steps; a wheel may count in lines.
      const distance = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      setZoom((value) => Math.min(ZOOMS[ZOOMS.length - 1], Math.max(ZOOMS[0], value * Math.exp(-distance * (event.ctrlKey ? 0.01 : 0.002)))));
    };
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => scroller.removeEventListener('wheel', onWheel);
  };

  // Touch screens already drag to scroll.
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.buttons !== 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.scrollLeft -= event.movementX;
    event.currentTarget.scrollTop -= event.movementY;
  };

  // The wheel can stop between the button steps, so go to the next one along.
  const zoomBy = (step: number) => setZoom((step > 0 ? ZOOMS.find((level) => level > zoom) : ZOOMS.findLast((level) => level < zoom)) ?? zoom);

  const sheet = (key: number, ratio: number, children: ReactNode) => (
    <div
      key={key}
      className={styles.stageSheet}
      style={{ aspectRatio: ratio, width: `min(100cqw, ${ratio * 100}cqh)` }}
      ref={zoomWithWheel}
      onPointerMove={drag}
      data-zoomed={zoom > 1 || undefined}
    >
      <div className={styles.stagePaper} style={{ width: `${zoom * 100}%` }}>{children}</div>
    </div>
  );

  const control = (
    <div className={styles.zoomControl}>
      <button type="button" className={styles.iconButton} aria-label="Zoom out" disabled={zoom === ZOOMS[0]} onClick={() => zoomBy(-1)}>
        <Minus size={17} aria-hidden="true" />
      </button>
      <button type="button" className={styles.iconButton} onClick={() => setZoom(1)}>
        {zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`}
      </button>
      <button type="button" className={styles.iconButton} aria-label="Zoom in" disabled={zoom === ZOOMS[ZOOMS.length - 1]} onClick={() => zoomBy(1)}>
        <Plus size={17} aria-hidden="true" />
      </button>
    </div>
  );

  return { zoom, setZoom, sheet, control };
}

// The row of small previews under the one on show.
export function Strip({ noun, count, current, onSelect, item, dimmed, checked, after }: StripMarks & {
  noun: string;
  count: number;
  current: number;
  onSelect: (number: number) => void;
  item: (number: number) => ReactNode;
}) {
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);

  return (
    <nav className={styles.strip} aria-label={`${noun}s`}>
      <button type="button" className={styles.iconButton} aria-label={`Previous ${noun.toLowerCase()}`} disabled={current === 1} onClick={() => onSelect(current - 1)}>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <ol ref={strip} className={styles.stripList}>
        {pagesBetween(1, count).map((number) => (
          <li key={number}>
            <button
              type="button"
              className={`${styles.stripPage} ${dimmed?.(number) ? styles.stripSkipped : ''}`}
              aria-current={number === current ? 'page' : undefined}
              aria-label={`${noun} ${number}${checked?.(number) ? ', selected' : ''}`}
              onClick={() => onSelect(number)}
            >
              {item(number)}
              {checked?.(number) && (
                <span className={styles.stripCheck} aria-hidden="true"><Check size={10} strokeWidth={3} /></span>
              )}
            </button>
            {after?.(number)}
          </li>
        ))}
      </ol>
      <button type="button" className={styles.iconButton} aria-label={`Next ${noun.toLowerCase()}`} disabled={current === count} onClick={() => onSelect(current + 1)}>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </nav>
  );
}

export function useArrowKeys(count: number, setCurrent: (change: (current: number) => number) => void) {
  const change = useEffectEvent(setCurrent);
  useEffect(() => {
    if (!count) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, dialog, [popover], [role="menu"], [aria-expanded="true"]')) return;
      if (event.key === 'ArrowLeft') change((number) => Math.max(1, number - 1));
      else if (event.key === 'ArrowRight') change((number) => Math.min(count, number + 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [count]);
}

// The page previews of one PDF: the grid's pictures, the page on show, its zoom and the strip.
export function usePageViewer(
  bytes: ArrayBuffer | undefined,
  totalPages: number,
  rotation = '0',
  /** Drawn over each preview, in the page's own points. */
  marks?: (page: number, size: PageSize) => ReactNode,
) {
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [current, setCurrent] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const { setZoom, sheet, control } = useZoom();
  const [loaded, setLoaded] = useState<{ bytes: ArrayBuffer; document: PdfDocument } | null>(null);
  // Width over height of the page on show, A4 until it loads.
  const [ratio, setRatio] = useState(1 / Math.SQRT2);
  const [large, setLarge] = useState<{ key: string; url: string } | null>(null);
  // Another file starts afresh.
  const [shown, setShown] = useState(bytes);
  if (shown !== bytes) {
    setShown(bytes);
    setThumbnails([]);
    setSizes([]);
    setCurrent(1);
    setShowGrid(true);
    setZoom(1);
    setLarge(null);
  }

  // Page previews appear one at a time, so a long document is usable right away.
  useEffect(() => {
    if (!bytes) return;
    let stopped = false;
    let destroy = () => {};

    void (async () => {
      const pdfjs = await getPdfJs();
      if (stopped) return;
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) });
      destroy = () => void loadingTask.destroy();
      const document = await loadingTask.promise;
      if (stopped) return;
      setLoaded({ bytes, document });
      for (let number = 1; number <= document.numPages && !stopped; number++) {
        const { width, height } = (await document.getPage(number)).getViewport({ scale: 1 });
        const image = await renderPage(document, number, 240);
        if (stopped) return;
        setSizes((current) => [...current, { width, height }]);
        setThumbnails((current) => [...current, image]);
      }
    })().catch((cause) => {
      if (!stopped) console.warn('Could not render page previews:', cause);
    });

    return () => {
      stopped = true;
      destroy();
    };
  }, [bytes]);

  // The page on show is drawn again at full size; its preview stands in until then.
  const document = loaded && loaded.bytes === bytes ? loaded.document : null;
  const largeKey = `${current}-${rotation}`;
  useEffect(() => {
    if (!document || showGrid) return;
    let stopped = false;
    renderPage(document, current, 1400, Number(rotation))
      .then((url) => {
        if (!stopped) setLarge({ key: `${current}-${rotation}`, url });
      })
      .catch((cause) => {
        if (!stopped) console.warn('Could not render the page:', cause);
      });
    return () => {
      stopped = true;
    };
  }, [document, current, rotation, showGrid]);

  useArrowKeys(totalPages, setCurrent);

  const marksOn = (page: number) => sizes[page - 1] && marks?.(page, sizes[page - 1]);

  const picture = (page: number) => (
    <span className={styles.pageThumb}>
      {thumbnails[page - 1] ? (
        // eslint-disable-next-line @next/next/no-img-element -- rendered in the browser
        <img
          src={thumbnails[page - 1]}
          alt=""
          style={rotation === '0' ? undefined : { transform: `rotate(${rotation}deg)${rotation === '180' ? '' : ' scale(0.75)'}` }}
        />
      ) : (
        <LoaderCircle size={18} className={styles.loadingIcon} aria-hidden="true" />
      )}
      {thumbnails[page - 1] && marksOn(page)}
    </span>
  );

  const pageStrip = (marks: StripMarks = {}) => (
    <Strip noun="Page" count={totalPages} current={current} onSelect={setCurrent} item={picture} {...marks} />
  );

  const stage = (
    <div className={styles.stage}>
      {large?.key === largeKey || thumbnails[current - 1] ? (
        // The sheet keeps its fitted size; zooming magnifies the page inside it.
        sheet(current, ratio, (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered in the browser */}
            <img
              draggable={false}
              src={large?.key === largeKey ? large.url : thumbnails[current - 1]}
              alt={`Page ${current}`}
              onLoad={(event) => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
              style={{
                transform: large?.key === largeKey || rotation === '0' ? undefined : `rotate(${rotation}deg)`,
              }}
            />
            {marksOn(current)}
          </>
        ))
      ) : (
        <LoaderCircle size={24} className={styles.loadingIcon} aria-label="Loading page" />
      )}
    </div>
  );

  const tools = (
    <div className={styles.editorTools}>
      <button type="button" className={styles.roundButton} aria-pressed={showGrid} aria-label="Show all pages" title="Show all pages" onClick={() => setShowGrid(!showGrid)}>
        <LayoutGrid size={18} aria-hidden="true" />
      </button>
      {!showGrid && control}
    </div>
  );

  // Every page as a card; choosing one previews it.
  const grid = (dimmed?: (page: number) => boolean) => (
    <div className={styles.gridView}>
      <ul className={styles.pageGrid}>
        {pagesBetween(1, totalPages).map((page) => (
          <li key={page} className={`${styles.pageCard} ${dimmed?.(page) ? styles.stripSkipped : ''}`}>
            <button
              type="button"
              className={styles.pagePick}
              aria-label={`Preview page ${page}`}
              onClick={() => {
                setCurrent(page);
                setShowGrid(false);
              }}
            >
              {picture(page)}
              <span className={styles.pageNumber}>{page}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  const canvas = (dimmed?: (page: number) => boolean) => showGrid ? grid(dimmed) : (
    <div className={styles.pageView}>
      <div className={styles.pageCaption}><span>Page {current}</span></div>
      {stage}
      <div className={styles.pageActions} />
    </div>
  );

  const footer = (marks?: StripMarks) => (
    <>
      {tools}
      {showGrid ? <div /> : pageStrip(marks)}
    </>
  );

  return { current, setCurrent, showGrid, setShowGrid, picture, stage, tools, pageStrip, canvas, footer };
}
