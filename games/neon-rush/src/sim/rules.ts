import { angleDiff, clamp, createRng, DT, type InputFrame, type Rng } from '@atg/core/sim';

export const SECTORS = 12;
export const SECTOR = (Math.PI * 2) / SECTORS;
export const TURN_SPEED = 3.5;
export const MIN_RING_TIME = 0.55;
export const REACTION = 0.25;
export const MIN_SPEED = 40;
export const MAX_SPEED = 100;
const VIEW_DISTANCE = 220;

export interface Ring {
  id: number;
  /** distance along the tunnel */
  z: number;
  kind: 'wall' | 'gate';
  /** wall: bit i set means sector i is solid */
  mask: number;
  /** wall: centre angle of the opening */
  gap: number;
  /** gate: the phase needed to pass */
  phase: number;
}

export interface Shard {
  id: number;
  z: number;
  angle: number;
  taken: boolean;
}

export interface Rush {
  rng: Rng;
  angle: number;
  turn: number;
  phase: number;
  distance: number;
  speed: number;
  time: number;
  rings: Ring[];
  shards: Shard[];
  /** z, gap and phase the next generated ring is based on */
  cursor: { z: number; gap: number; phase: number; wasGate: boolean; id: number };
  score: number;
  mult: number;
  multTimer: number;
  shield: number;
  collected: number;
  dead: boolean;
}

export function createRush(seed: number): Rush {
  const rush: Rush = {
    rng: createRng(seed), angle: 0, turn: 0, phase: 0, distance: 0, speed: MIN_SPEED, time: 0,
    rings: [], shards: [], cursor: { z: 60, gap: 0, phase: 0, wasGate: false, id: 0 },
    score: 0, mult: 1, multTimer: 0, shield: 0, collected: 0, dead: false,
  };
  generate(rush);
  return rush;
}

/** speed the ship will have at a given distance (matches the ramp in step) */
export const speedAt = (distance: number): number => Math.min(MAX_SPEED, MIN_SPEED + distance * 0.02);

export const sectorOf = (angle: number): number =>
  Math.floor((((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / SECTOR);

/** open `width` sectors centred on `gap`, which always sits on a sector boundary or centre */
export function wallMask(gap: number, width: number): number {
  let mask = 0;
  for (let i = 0; i < SECTORS; i++) {
    const centre = (i + 0.5) * SECTOR;
    if (Math.abs(angleDiff(gap, centre)) > (width * SECTOR) / 2 + 1e-6) mask |= 1 << i;
  }
  return mask;
}

/** how far the player can reasonably be asked to turn between two rings */
export const maxTurn = (spacing: number, speed: number): number => 0.7 * TURN_SPEED * (spacing / speed - REACTION);

function generate(rush: Rush): void {
  const c = rush.cursor;
  while (c.z < rush.distance + VIEW_DISTANCE) {
    // spacing is at most MAX_SPEED units, so this speed is never below the real one at the next ring
    const speed = speedAt(c.z + MAX_SPEED);
    const hard = clamp(c.z / 3000, 0, 1);
    const spacing = speed * (MIN_RING_TIME + 0.05 + rush.rng() * (0.4 - hard * 0.25));
    const z = c.z + spacing;
    const gate = z > 250 && !c.wasGate && rush.rng() < 0.2;
    if (gate) {
      c.phase = 1 - c.phase;
      rush.rings.push({ id: c.id++, z, kind: 'gate', mask: 0, gap: c.gap, phase: c.phase });
    } else {
      const half = SECTOR / 2;
      const steps = Math.floor(Math.min(Math.PI, maxTurn(spacing, speed)) / half);
      const from = Math.round(c.gap / half);
      // a 3-wide opening is centred on a sector (odd step), a 2-wide one on a boundary (even step)
      const choices = (width: number) =>
        Array.from({ length: steps * 2 + 1 }, (_, i) => from + i - steps).filter((u) => Math.abs(u % 2) === width % 2);
      let width = rush.rng() < hard ? 2 : 3;
      if (choices(width).length === 0) width = 5 - width;
      const options = choices(width);
      const units = options[Math.floor(rush.rng() * options.length)]!;
      c.gap = (((units % (SECTORS * 2)) + SECTORS * 2) % (SECTORS * 2)) * half;
      rush.rings.push({ id: c.id++, z, kind: 'wall', mask: wallMask(c.gap, width), gap: c.gap, phase: 0 });
    }
    if (rush.rng() < 0.6) rush.shards.push({ id: c.id++, z: z - spacing / 2, angle: c.gap, taken: false });
    c.wasGate = gate;
    c.z = z;
  }
}

export type RushEvent = 'pickup' | 'hit' | 'switch' | 'boost';

export function stepRush(rush: Rush, input: InputFrame): RushEvent[] {
  if (rush.dead) return [];
  const events: RushEvent[] = [];
  const want = (input.held.has('right') ? 1 : 0) - (input.held.has('left') ? 1 : 0);
  rush.turn += clamp(want * TURN_SPEED - rush.turn, -40 * DT, 40 * DT);
  rush.angle = (rush.angle + rush.turn * DT + Math.PI * 2) % (Math.PI * 2);
  if (input.pressed.has('a') || input.pressed.has('up')) {
    rush.phase = 1 - rush.phase;
    events.push('switch');
  }

  const before = rush.distance;
  rush.speed = speedAt(rush.distance);
  rush.distance += rush.speed * DT;
  rush.time += DT;
  rush.score += (rush.distance - before) * rush.mult;
  rush.multTimer -= DT;
  if (rush.multTimer <= 0) rush.mult = 1;

  for (const shard of rush.shards) {
    if (!shard.taken && shard.z > before && shard.z <= rush.distance && Math.abs(angleDiff(rush.angle, shard.angle)) < 0.35) {
      shard.taken = true;
      rush.collected++;
      rush.score += 10 * rush.mult;
      // every tenth shard grants one shield
      if (rush.collected % 10 === 0) rush.shield = 1;
      events.push('pickup');
    }
  }

  // swept test: any ring crossed during this tick, however fast the ship is
  for (const ring of rush.rings) {
    if (ring.z <= before || ring.z > rush.distance) continue;
    const blocked = ring.kind === 'gate' ? ring.phase !== rush.phase : (ring.mask & (1 << sectorOf(rush.angle))) !== 0;
    if (blocked) {
      if (rush.shield > 0) {
        rush.shield--;
        rush.mult = 1;
      } else {
        rush.dead = true;
      }
      events.push('hit');
      continue;
    }
    const near =
      ring.kind === 'wall' &&
      [-0.2, 0.2].some((d) => (ring.mask & (1 << sectorOf(rush.angle + d))) !== 0);
    if (near) {
      rush.mult = Math.min(5, rush.mult + 1);
      rush.multTimer = 4;
      events.push('boost');
    }
  }

  rush.rings = rush.rings.filter((r) => r.z > rush.distance - 5);
  rush.shards = rush.shards.filter((s) => s.z > rush.distance - 5);
  generate(rush);
  return events;
}

/** steers like a competent player; used to prove that tracks are survivable */
export function botInput(rush: Rush): InputFrame {
  const next = rush.rings.find((r) => r.z > rush.distance);
  const held = new Set<string>();
  const pressed = new Set<string>();
  if (next) {
    if (next.kind === 'gate') {
      if (next.phase !== rush.phase) pressed.add('a');
    } else {
      const d = angleDiff(rush.angle, next.gap);
      if (d > 0.06) held.add('right');
      else if (d < -0.06) held.add('left');
    }
  }
  return { held, pressed, tap: null, dragX: 0 };
}
