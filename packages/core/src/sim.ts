// Pure helpers for game rules. No three.js and no DOM in here.

export const DT = 1 / 60;

export interface InputFrame {
  /** actions currently held down */
  held: ReadonlySet<string>;
  /** actions that went down on this tick */
  pressed: ReadonlySet<string>;
  /** pointer tap on this tick, in normalised device coordinates */
  tap: { x: number; y: number } | null;
  /** pointer drag since the previous tick, in pixels */
  dragX: number;
}

export const emptyInput = (): InputFrame => ({ held: new Set(), pressed: new Set(), tap: null, dragX: 0 });

export const inputOf = (held: string[] = [], pressed: string[] = []): InputFrame => ({
  held: new Set([...held, ...pressed]),
  pressed: new Set(pressed),
  tap: null,
  dragX: 0,
});

export type Rng = () => number;

/** mulberry32: same seed, same sequence */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** signed shortest angle from a to b, in (-PI, PI] */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};
