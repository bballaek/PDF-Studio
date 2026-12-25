import type { CSSProperties, ReactNode } from "react";
import type { AppMode } from "@/lib/types";
import styles from "./page.module.css";

// An isometric picture of what the tools do. Drawn flat on the ground plane,
// then projected: u runs down to the right, v down to the left, z straight up.
const COS = 0.866;
const point = (u: number, v: number, z: number) => `${(u - v) * COS},${(u + v) * 0.5 - z}`;

/** A block `w` by `d`, `h` thick, standing at height `z`; children are drawn on its top. */
function Block({ u = 0, v = 0, z = 0, w, d, h = 4, tone = "paper", children }: {
  u?: number;
  v?: number;
  z?: number;
  w: number;
  d: number;
  h?: number;
  tone?: "paper" | "base" | "lit" | "accent";
  children?: ReactNode;
}) {
  const [left, right, back, front, top] = [u - w / 2, u + w / 2, v - d / 2, v + d / 2, z + h];
  const names = { paper: styles.artPaper, base: styles.artBase, lit: styles.artLit, accent: styles.artAccent };
  return (
    <g className={names[tone]}>
      <polygon className={styles.artLeft} points={[point(left, front, top), point(right, front, top), point(right, front, z), point(left, front, z)].join(" ")} />
      <polygon className={styles.artRight} points={[point(right, back, top), point(right, front, top), point(right, front, z), point(right, back, z)].join(" ")} />
      <polygon className={styles.artTop} points={[point(left, back, top), point(right, back, top), point(right, front, top), point(left, front, top)].join(" ")} />
      {children && <g transform={`matrix(${COS} 0.5 ${-COS} 0.5 ${(u - v) * COS} ${(u + v) * 0.5 - top})`}>{children}</g>}
    </g>
  );
}

/** A part that slides by (x, y) while its tile is hovered. */
function Move({ x = 0, y = 0, children }: { x?: number; y?: number; children: ReactNode }) {
  return (
    <g className={styles.artMove} style={{ "--move": `${x}px, ${y}px` } as CSSProperties}>
      {children}
    </g>
  );
}

const lines = (from: number, count: number, width = 36) =>
  Array.from({ length: count }, (_, index) => (
    <rect key={index} className={styles.artLine} x={-width / 2} y={from + index * 9} width={index === count - 1 ? width * 0.6 : width} height={3} rx={1.5} />
  ));

const picture = (size: number) => (
  <>
    <circle className={styles.artOnAccent} cx={size * 0.18} cy={-size * 0.2} r={size * 0.1} />
    <path className={styles.artOnAccent} d={`M${-size * 0.42} ${size * 0.34}L${-size * 0.1} ${-size * 0.08}L${size * 0.08} ${size * 0.14}L${size * 0.2} 0L${size * 0.42} ${size * 0.34}Z`} />
  </>
);

/** Two chevrons pressing down on whatever sits below. */
const press = (
  <Move y={10}>
    <path className={styles.artArrow} d="M-10 -62l10 8l10 -8M-10 -50l10 8l10 -8" />
  </Move>
);

const qr = [[0, 0], [1, 0], [0, 1], [3, 0], [4, 0], [4, 1], [0, 3], [0, 4], [1, 4], [2, 2], [3, 3], [4, 4], [2, 4], [4, 2], [2, 0]];

// Each moves the way its tool works: pages come together, halves part, stacks press flat.
/** A tile's base, with a green one over it that fades in on its turn. */
const tileBase = (
  <>
    <Block w={92} d={92} tone="base" h={8} />
    <Block w={92} d={92} tone="lit" h={8} />
  </>
);

const scenes: { name: AppMode; art: ReactNode }[] = [
  {
    name: "numbering",
    art: (
      <Move y={-10}>
        <Block w={52} d={68} z={8}>
          {lines(-24, 3)}
          <circle className={styles.artDot} cx={0} cy={20} r={9} />
          <text className={styles.artNumber} x={0} y={24.5}>1</text>
        </Block>
      </Move>
    ),
  },
  {
    name: "merge",
    art: (
      <>
        <Move y={-7}><Block w={52} d={68} z={8} /></Move>
        <Block w={52} d={68} z={21} tone="accent" />
        <Move y={7}><Block w={52} d={68} z={34}>{lines(-22, 5)}</Block></Move>
      </>
    ),
  },
  {
    name: "split",
    art: (
      <>
        <Move x={9} y={-5}><Block w={52} d={30} v={-22} z={8}>{lines(-9, 3)}</Block></Move>
        <path className={styles.artCut} d={`M${point(-38, 0, 8)}L${point(38, 0, 8)}`} />
        <Move x={-9} y={5}><Block w={52} d={30} v={22} z={14}>{lines(-9, 3)}</Block></Move>
      </>
    ),
  },
  {
    name: "splitimage",
    art: (
      <>
        {[
          { u: -19, v: -19, y: -8 },
          { u: 19, v: -19, x: 12 },
          { u: -19, v: 19, x: -12 },
          { u: 19, v: 19, y: -8 },
        ].map(({ u, v, x, y }, index) => (
          <Move key={index} x={x} y={y}>
            <Block u={u} v={v} z={index === 3 ? 22 : 8} w={33} d={33} tone="accent">
              {index === 3 && picture(30)}
            </Block>
          </Move>
        ))}
      </>
    ),
  },
  {
    name: "compress",
    art: (
      <>
        {[8, 13, 18].map((z, index) => (
          <Move key={z} y={index * 2}><Block w={52} d={68} z={z} h={3} /></Move>
        ))}
        <Move y={6}><Block w={52} d={68} z={23} h={3}>{lines(-20, 4)}</Block></Move>
        {press}
      </>
    ),
  },
  {
    name: "compressdoc",
    art: (
      <>
        <Move y={5}>
          <Block w={52} d={68} z={8} h={8}>
            <rect className={styles.artBadge} x={-17} y={-22} width={34} height={28} rx={5} />
            <text className={styles.artLetter} x={0} y={-1}>W</text>
            {lines(16, 2)}
          </Block>
        </Move>
        {press}
      </>
    ),
  },
  {
    name: "watermark",
    art: (
      <Move y={-10}>
        <Block w={52} d={68} z={8}>
          {lines(-26, 7)}
          <text className={styles.artStamp} x={0} y={5} transform="rotate(-38)">DRAFT</text>
        </Block>
      </Move>
    ),
  },
  {
    name: "pdf2jpg",
    art: (
      <>
        <Block w={52} d={68} u={-8} v={-8} z={8}>{lines(-22, 5)}</Block>
        <Move x={8} y={-14}><Block w={46} d={46} u={16} v={16} z={28} tone="accent">{picture(44)}</Block></Move>
      </>
    ),
  },
  {
    name: "qrcode",
    art: (
      <Move y={-10}>
        <Block w={62} d={62} z={8} h={6}>
          {qr.map(([x, y]) => <rect key={`${x}-${y}`} className={styles.artInk} x={-24 + x * 10} y={-24 + y * 10} width={8} height={8} rx={1.5} />)}
        </Block>
      </Move>
    ),
  },
];

// Seconds each tile has to itself before the next one moves.
const TURN = 1.5;

export function HeroArt() {
  return (
    <svg className={`${styles.heroArt} ${styles.artAuto}`} viewBox="0 0 900 244" aria-hidden="true">
      {/* Five at the back, four in front, set into the gaps. */}
      {scenes.map(({ name, art }, index) => {
        const back = index < 5;
        const x = back ? 90 + index * 180 : 180 + (index - 5) * 180;
        return (
          <g
            key={name}
            className={styles.artScene}
            transform={`translate(${x} ${back ? 96 : 180})`}
            style={{ "--delay": `${index * TURN}s`, "--cycle": `${scenes.length * TURN}s` } as CSSProperties}
          >
            {tileBase}
            {art}
          </g>
        );
      })}
    </svg>
  );
}

/** One tool's tile on its own, as the cover of its upload screen. */
export function ToolArt({ mode }: { mode: AppMode }) {
  const scene = scenes.find(({ name }) => name === mode);
  return (
    <svg className={`${styles.heroArt} ${styles.toolArt}`} viewBox="-84 -72 168 122" aria-hidden="true">
      <g className={styles.artScene}>
        {tileBase}
        {scene?.art}
      </g>
    </svg>
  );
}
