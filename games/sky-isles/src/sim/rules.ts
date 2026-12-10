import { clamp, DT, type InputFrame } from '@atg/core/sim';

export const GRAVITY = 28;
export const RUN = 6;
export const JUMP_SPEED = Math.sqrt(2 * GRAVITY * 2.5);
export const DOUBLE_SPEED = Math.sqrt(2 * GRAVITY * 1.5);
export const BOUNCE_SPEED = 18;
export const GLIDE_FALL = 2.5;
export const COYOTE = 0.1;
export const BUFFER = 0.12;
export const RADIUS = 0.35;
export const HEIGHT = 1.2;
export const REQUIRED_SHARDS = 6;
const FALL_LIMIT = -10;

export type PlatformKind = 'grass' | 'moving' | 'crumble' | 'bounce' | 'goal';

/** a box; (x, z) is the centre and `top` the walkable surface */
export interface Platform {
  kind: PlatformKind;
  x: number;
  top: number;
  z: number;
  w: number;
  d: number;
  h: number;
  amp?: number;
}

const p = (kind: PlatformKind, x: number, top: number, z: number, w: number, d: number, extra: Partial<Platform> = {}): Platform =>
  ({ kind, x, top, z, w, d, h: 1, ...extra });

/** listed in the order of the intended route */
export const LEVEL: Platform[] = [
  p('grass', 0, 0, 0, 8, 8),
  p('grass', 0, 0, -9, 4, 4),
  p('grass', 0, 1, -15, 4, 4),
  p('grass', 3, 2, -21, 3, 3),
  p('grass', 3, 2, -29, 6, 6),
  p('moving', 3, 2, -37, 3, 3, { amp: 3 }),
  p('grass', 3, 3, -44, 4, 4),
  p('crumble', 0, 3, -49.5, 2.4, 2.4),
  p('crumble', -3, 3.5, -54, 2.4, 2.4),
  p('crumble', -3, 4, -58.5, 2.4, 2.4),
  p('grass', -3, 4, -65, 6, 6),
  p('bounce', -3, 4.4, -67, 1.8, 1.8, { h: 0.4 }),
  p('grass', -3, 8, -73, 5, 5),
  p('grass', -3, 8, -90, 6, 6),
  p('goal', -3, 9, -101, 8, 8),
];

export const WIND = { x: -3, z: -81.5, r: 2.5, bottom: 3, top: 12 };
export const CHECKPOINTS = [0, 4, 10, 12, 13];
export const SHARDS: { x: number; y: number; z: number }[] = [
  { x: 0, y: 1, z: -9 }, { x: 3, y: 3, z: -21 }, { x: 3, y: 3, z: -37 }, { x: 0, y: 4, z: -49.5 },
  { x: -3, y: 5, z: -58.5 }, { x: -3, y: 9, z: -73 }, { x: -3, y: 10, z: -81.5 }, { x: -3, y: 9, z: -90 },
];

export interface Hero {
  x: number;
  y: number;
  z: number;
  vy: number;
  /** index of the platform underfoot, -1 in the air */
  ground: number;
  coyote: number;
  buffer: number;
  doubled: boolean;
  cut: boolean;
  gliding: boolean;
  facing: number;
}

export interface Isle {
  hero: Hero;
  yaw: number;
  time: number;
  taken: boolean[];
  /** per platform: seconds since first stood on, for crumbling ones */
  crumble: number[];
  checkpoint: number;
  falls: number;
  done: boolean;
}

export type IsleEvent = 'jump' | 'pickup' | 'hit' | 'boost' | 'switch';

export function createIsle(): Isle {
  return {
    hero: { x: 0, y: 0, z: 2, vy: 0, ground: 0, coyote: 0, buffer: 0, doubled: false, cut: false, gliding: false, facing: Math.PI },
    yaw: 0, time: 0, taken: SHARDS.map(() => false), crumble: LEVEL.map(() => -1), checkpoint: 0, falls: 0, done: false,
  };
}

export const platformX = (pf: Platform, time: number): number =>
  pf.kind === 'moving' ? pf.x + Math.sin((time * Math.PI * 2) / 5) * (pf.amp ?? 0) : pf.x;

/** crumbling platforms drop after half a second and return after three more */
export const isGone = (isle: Isle, i: number): boolean => isle.crumble[i]! > 0.5;

const overlaps = (hero: Hero, pf: Platform, x: number): boolean =>
  Math.abs(hero.x - x) < pf.w / 2 + RADIUS && Math.abs(hero.z - pf.z) < pf.d / 2 + RADIUS;

function respawn(isle: Isle): void {
  const pf = LEVEL[isle.checkpoint]!;
  Object.assign(isle.hero, { x: platformX(pf, isle.time), y: pf.top, z: pf.z + 0.5, vy: 0, ground: isle.checkpoint, doubled: false, gliding: false });
  isle.crumble = isle.crumble.map(() => -1);
  isle.falls++;
}

export function stepIsle(isle: Isle, input: InputFrame): IsleEvent[] {
  if (isle.done) return [];
  const events: IsleEvent[] = [];
  const h = isle.hero;

  isle.yaw += ((input.held.has('q') ? 1 : 0) - (input.held.has('e') ? 1 : 0)) * 2 * DT - input.dragX * 0.006;

  const before = isle.time;
  isle.time += DT;
  // ride along with a moving platform
  if (h.ground >= 0) {
    const pf = LEVEL[h.ground]!;
    h.x += platformX(pf, isle.time) - platformX(pf, before);
  }
  for (let i = 0; i < LEVEL.length; i++) {
    if (isle.crumble[i]! < 0) continue;
    isle.crumble[i]! += DT;
    if (isle.crumble[i]! > 3.5) isle.crumble[i] = -1;
  }

  const forward = (input.held.has('up') ? 1 : 0) - (input.held.has('down') ? 1 : 0);
  const side = (input.held.has('right') ? 1 : 0) - (input.held.has('left') ? 1 : 0);
  let mx = -Math.sin(isle.yaw) * forward + Math.cos(isle.yaw) * side;
  let mz = -Math.cos(isle.yaw) * forward - Math.sin(isle.yaw) * side;
  const length = Math.hypot(mx, mz);
  if (length > 0) {
    mx /= length;
    mz /= length;
    h.facing = Math.atan2(mx, mz);
  }

  h.coyote = h.ground >= 0 ? COYOTE : Math.max(0, h.coyote - DT);
  h.buffer = input.pressed.has('a') ? BUFFER : Math.max(0, h.buffer - DT);
  if (h.buffer > 0) {
    if (h.coyote > 0) {
      h.vy = JUMP_SPEED;
      h.ground = -1;
      h.coyote = h.buffer = 0;
      h.cut = false;
      events.push('jump');
    } else if (input.pressed.has('a') && !h.doubled) {
      h.vy = DOUBLE_SPEED;
      h.doubled = true;
      h.buffer = 0;
      h.cut = false;
      events.push('jump');
    }
  }
  // letting go early gives a shorter hop
  if (h.vy > 0 && !h.cut && !input.held.has('a') && h.vy < BOUNCE_SPEED * 0.7) {
    h.vy *= 0.5;
    h.cut = true;
  }

  // horizontal move, then push out of any side we ran into
  h.x += mx * RUN * DT;
  h.z += mz * RUN * DT;
  LEVEL.forEach((pf, i) => {
    if (isGone(isle, i)) return;
    const x = platformX(pf, isle.time);
    if (!overlaps(h, pf, x) || h.y >= pf.top - 0.45 || h.y + HEIGHT <= pf.top - pf.h) return;
    const px = pf.w / 2 + RADIUS - Math.abs(h.x - x);
    const pz = pf.d / 2 + RADIUS - Math.abs(h.z - pf.z);
    if (px < pz) h.x += Math.sign(h.x - x) * px;
    else h.z += Math.sign(h.z - pf.z) * pz;
  });

  const inWind = Math.hypot(h.x - WIND.x, h.z - WIND.z) < WIND.r && h.y > WIND.bottom && h.y < WIND.top;
  h.gliding = h.ground < 0 && input.held.has('a') && (h.vy < 0 || inWind);
  h.vy -= GRAVITY * DT;
  if (h.gliding) h.vy = inWind ? Math.min(h.vy + 60 * DT, 7) : Math.max(h.vy, -GLIDE_FALL);

  const oldY = h.y;
  h.y += h.vy * DT;
  h.ground = -1;
  // land on the highest surface crossed, e.g. a mushroom sitting on an island
  let landing = -1;
  for (let i = 0; i < LEVEL.length; i++) {
    const pf = LEVEL[i]!;
    if (isGone(isle, i) || !overlaps(h, pf, platformX(pf, isle.time))) continue;
    if (h.vy <= 0 && oldY >= pf.top - 0.45 && h.y <= pf.top) {
      if (landing < 0 || pf.top > LEVEL[landing]!.top) landing = i;
    } else if (h.vy > 0 && oldY + HEIGHT <= pf.top - pf.h && h.y + HEIGHT > pf.top - pf.h) {
      h.y = pf.top - pf.h - HEIGHT;
      h.vy = 0;
    }
  }
  if (landing >= 0) {
    const pf = LEVEL[landing]!;
    h.y = pf.top;
    h.doubled = false;
    if (pf.kind === 'bounce') {
      h.vy = BOUNCE_SPEED;
      h.cut = true;
      events.push('boost');
    } else {
      h.vy = 0;
      h.ground = landing;
      if (pf.kind === 'crumble' && isle.crumble[landing]! < 0) isle.crumble[landing] = 0;
    }
  }

  SHARDS.forEach((s, i) => {
    if (!isle.taken[i] && Math.hypot(h.x - s.x, h.y + 0.6 - s.y, h.z - s.z) < 1.4) {
      isle.taken[i] = true;
      events.push('pickup');
    }
  });

  if (h.ground > isle.checkpoint && CHECKPOINTS.includes(h.ground)) {
    isle.checkpoint = h.ground;
    events.push('switch');
  }
  if (h.ground >= 0 && LEVEL[h.ground]!.kind === 'goal' && shardCount(isle) >= REQUIRED_SHARDS) isle.done = true;
  if (h.y < FALL_LIMIT) {
    respawn(isle);
    events.push('hit');
  }
  h.y = clamp(h.y, FALL_LIMIT - 1, 60);
  return events;
}

export const shardCount = (isle: Isle): number => isle.taken.filter(Boolean).length;

/** follows the route platform by platform; proves the level can be finished */
export function createBot(): (isle: Isle) => InputFrame {
  let target = 1;
  let airborne = 0;
  let jumpHeld = false;
  return (isle) => {
    const h = isle.hero;
    // respawn puts us back on the checkpoint, so aim for what follows it
    if (h.ground === isle.checkpoint && target > isle.checkpoint + 1) target = isle.checkpoint + 1;
    if (h.ground >= target) target = Math.min(LEVEL.length - 1, h.ground + 1);
    if (LEVEL[target]!.kind === 'bounce' && h.y > LEVEL[target]!.top + 1 && h.z < LEVEL[target]!.z + 2) target++;
    const pf = LEVEL[target]!;
    const dx = platformX(pf, isle.time) - h.x;
    const dz = pf.z - h.z;
    const held = new Set<string>();
    const pressed = new Set<string>();
    // the camera stays at yaw 0, so up is -z and right is +x
    if (dz < -0.3) held.add('up');
    else if (dz > 0.3) held.add('down');
    if (dx > 0.25) held.add('right');
    else if (dx < -0.25) held.add('left');

    if (h.ground >= 0) {
      airborne = 0;
      jumpHeld = false;
      const here = LEVEL[h.ground]!;
      const hx = platformX(here, isle.time);
      const nearEdge =
        Math.abs(h.x + Math.sign(dx) * 0.5 - hx) > here.w / 2 && Math.abs(dx) > 0.5
          ? true
          : Math.abs(h.z + Math.sign(dz) * 0.5 - here.z) > here.d / 2;
      if (pf.kind !== 'bounce' && nearEdge) {
        pressed.add('a');
        jumpHeld = true;
      }
    } else {
      airborne++;
      const over = Math.abs(dx) < pf.w / 2 && Math.abs(dz) < pf.d / 2;
      if (!h.doubled && h.vy < 1 && airborne > 5 && !over) {
        pressed.add('a');
        jumpHeld = true;
      }
      if (over) {
        // stop on top of it instead of sailing past
        if (Math.abs(dz) < 0.6) {
          held.delete('up');
          held.delete('down');
        }
        jumpHeld = false;
      }
    }
    if (jumpHeld || pressed.has('a')) held.add('a');
    return { held, pressed, tap: null, dragX: 0 };
  };
}
