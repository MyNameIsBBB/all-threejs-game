import { angleDiff, clamp, DT, type InputFrame } from '@atg/core/sim';

export const LAPS = 3;
export const HALF_WIDTH = 4.2;
export const COUNTDOWN = 3;
const SAMPLES = 480;
const CHARGE_LEVELS = [0.7, 1.5, 2.5];
const BOOST_TIME = [0.6, 1.1, 1.8];

export interface Point { x: number; z: number }

const CONTROL: [number, number][] = [
  [-30, -18], [0, -23], [28, -19], [35, -2], [24, 9], [8, 4], [-2, 14], [10, 24], [-8, 28], [-30, 20], [-38, 2],
];

/** closed Catmull-Rom spline through the control points */
function buildTrack(): Point[] {
  const out: Point[] = [];
  const n = CONTROL.length;
  const per = SAMPLES / n;
  for (let s = 0; s < SAMPLES; s++) {
    const i = Math.floor(s / per);
    const t = s / per - i;
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((o) => CONTROL[(i + o + n) % n]!);
    const at = (k: 0 | 1) =>
      0.5 *
      (2 * p1![k] +
        (-p0![k] + p2![k]) * t +
        (2 * p0![k] - 5 * p1![k] + 4 * p2![k] - p3![k]) * t * t +
        (-p0![k] + 3 * p1![k] - 3 * p2![k] + p3![k]) * t * t * t);
    out.push({ x: at(0), z: at(1) });
  }
  return out;
}

export const TRACK: Point[] = buildTrack();

export const headingAt = (i: number): number => {
  const a = TRACK[((i % SAMPLES) + SAMPLES) % SAMPLES]!;
  const b = TRACK[(((i + 3) % SAMPLES) + SAMPLES) % SAMPLES]!;
  return Math.atan2(b.x - a.x, b.z - a.z);
};

export interface Car {
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  /** nearest track sample */
  index: number;
  /** total samples travelled since the start; negative when reversing */
  progress: number;
  drifting: number;
  charge: number;
  boost: number;
}

export interface Race {
  car: Car;
  time: number;
  countdown: number;
  lap: number;
  lapTimes: number[];
  lapStart: number;
  finished: boolean;
}

export type RaceEvent = 'boost' | 'hit' | 'pickup' | 'switch';

export function createRace(): Race {
  const start = TRACK[0]!;
  return {
    car: { x: start.x, z: start.z, heading: headingAt(0), vx: 0, vz: 0, index: 0, progress: 0, drifting: 0, charge: 0, boost: 0 },
    time: 0, countdown: COUNTDOWN, lap: 0, lapTimes: [], lapStart: 0, finished: false,
  };
}

export const chargeLevel = (charge: number): number => CHARGE_LEVELS.filter((c) => charge >= c).length;

export function nearestSample(x: number, z: number, hint: number): number {
  // search only near the last position, so crossing parts of the track cannot be used as a shortcut
  let best = hint;
  let bestD = Infinity;
  for (let o = -20; o <= 20; o++) {
    const i = (hint + o + SAMPLES) % SAMPLES;
    const p = TRACK[i]!;
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function stepRace(race: Race, input: InputFrame): RaceEvent[] {
  const events: RaceEvent[] = [];
  if (race.countdown > 0) {
    const before = Math.ceil(race.countdown);
    race.countdown -= DT;
    if (Math.ceil(race.countdown) !== before) events.push(race.countdown <= 0 ? 'boost' : 'switch');
    return events;
  }
  if (race.finished) return events;
  race.time += DT;

  const car = race.car;
  const steer = (input.held.has('left') ? 1 : 0) - (input.held.has('right') ? 1 : 0);
  let fx = Math.sin(car.heading);
  let fz = Math.cos(car.heading);
  let forward = car.vx * fx + car.vz * fz;
  const wantsDrift = input.held.has('a') && forward > 9;

  if (wantsDrift && steer !== 0 && car.drifting === 0) car.drifting = steer;
  if (car.drifting !== 0) {
    if (wantsDrift) {
      car.charge += DT * (steer === car.drifting ? 1.25 : 0.8);
    } else {
      const level = chargeLevel(car.charge);
      if (level > 0) {
        car.boost = BOOST_TIME[level - 1]!;
        events.push('boost');
      }
      car.drifting = 0;
      car.charge = 0;
    }
  }

  const grip = car.drifting !== 0 ? 2.2 : 9;
  const turnRate = car.drifting !== 0 ? car.drifting * 1.5 + steer * 0.9 : steer * 2.5;
  car.heading += turnRate * clamp(forward / 8, -1, 1) * DT;
  fx = Math.sin(car.heading);
  fz = Math.cos(car.heading);

  forward = car.vx * fx + car.vz * fz;
  let sideX = car.vx - fx * forward;
  let sideZ = car.vz - fz * forward;

  const p = TRACK[car.index]!;
  const offRoad = Math.hypot(car.x - p.x, car.z - p.z) > HALF_WIDTH;
  const top = car.boost > 0 ? 34 : offRoad ? 12 : 24;
  car.boost = Math.max(0, car.boost - DT);
  if (input.held.has('down')) forward -= (forward > 0 ? 30 : 10) * DT;
  else if (input.held.has('up') || car.boost > 0) forward += (car.boost > 0 ? 30 : 14) * DT;
  else forward -= Math.sign(forward) * 5 * DT;
  if (forward > top) forward = Math.max(top, forward - 28 * DT);
  forward = Math.max(forward, -7);

  const keep = Math.max(0, 1 - grip * DT);
  sideX *= keep;
  sideZ *= keep;
  car.vx = fx * forward + sideX;
  car.vz = fz * forward + sideZ;
  car.x += car.vx * DT;
  car.z += car.vz * DT;

  const previous = car.index;
  car.index = nearestSample(car.x, car.z, previous);
  let delta = car.index - previous;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  car.progress += delta;

  // soft wall a little beyond the road
  const q = TRACK[car.index]!;
  const dx = car.x - q.x;
  const dz = car.z - q.z;
  const d = Math.hypot(dx, dz);
  const wall = HALF_WIDTH + 2;
  if (d > wall) {
    const nx = dx / d;
    const nz = dz / d;
    car.x = q.x + nx * wall;
    car.z = q.z + nz * wall;
    const into = car.vx * nx + car.vz * nz;
    if (into > 0) {
      car.vx = (car.vx - nx * into) * 0.9;
      car.vz = (car.vz - nz * into) * 0.9;
      if (into > 6) {
        car.charge = 0;
        car.drifting = 0;
        events.push('hit');
      }
    }
  }

  // a lap counts only when the whole loop has been driven forwards
  if (car.progress >= SAMPLES * (race.lap + 1)) {
    race.lap++;
    race.lapTimes.push(race.time - race.lapStart);
    race.lapStart = race.time;
    events.push('pickup');
    if (race.lap >= LAPS) race.finished = true;
  }
  return events;
}

/** follows the centre line; drives the rivals and proves the track can be finished */
export function botInput(car: Car, lookAhead = 14): InputFrame {
  const target = TRACK[(car.index + lookAhead) % SAMPLES]!;
  const want = Math.atan2(target.x - car.x, target.z - car.z);
  const d = angleDiff(car.heading, want);
  const held = new Set<string>(['up']);
  if (d > 0.05) held.add('left');
  else if (d < -0.05) held.add('right');
  const speed = Math.hypot(car.vx, car.vz);
  if (Math.abs(d) > 0.6 && speed > 16) {
    held.delete('up');
    held.add('down');
  }
  return { held, pressed: new Set(), tap: null, dragX: 0 };
}
