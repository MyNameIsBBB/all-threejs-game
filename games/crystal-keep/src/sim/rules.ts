import { createRng, DT, type Rng } from '@atg/core/sim';

export const COLS = 14;
export const ROWS = 10;
export const SPAWN = { x: 0, y: 4 };
export const HEART = { x: 13, y: 5 };
export const LAST_WAVE = 10;

export type TowerKind = 'shard' | 'frost' | 'ember' | 'arc';
export type EnemyKind = 'crawler' | 'runner' | 'tank' | 'boss';

export const TOWERS: Record<TowerKind, { cost: number; range: number; cooldown: number; damage: number }> = {
  shard: { cost: 50, range: 2.6, cooldown: 0.45, damage: 11 },
  frost: { cost: 70, range: 2.2, cooldown: 0.9, damage: 5 },
  ember: { cost: 90, range: 2.4, cooldown: 1.3, damage: 20 },
  arc: { cost: 110, range: 2.8, cooldown: 1.0, damage: 14 },
};

export const ENEMIES: Record<EnemyKind, { hp: number; speed: number; bounty: number; leak: number }> = {
  crawler: { hp: 40, speed: 1.4, bounty: 5, leak: 1 },
  runner: { hp: 26, speed: 2.6, bounty: 5, leak: 1 },
  tank: { hp: 150, speed: 0.9, bounty: 12, leak: 3 },
  boss: { hp: 800, speed: 0.7, bounty: 100, leak: 20 },
};

export interface Tower { x: number; y: number; kind: TowerKind; level: number; cooldown: number; spent: number }
export interface Enemy { id: number; kind: EnemyKind; x: number; y: number; tx: number; ty: number; hp: number; maxHp: number; slow: number }
export interface Beam { kind: TowerKind; fx: number; fy: number; tx: number; ty: number; ttl: number }

export interface Keep {
  rng: Rng;
  money: number;
  hp: number;
  wave: number;
  towers: Tower[];
  enemies: Enemy[];
  beams: Beam[];
  queue: EnemyKind[];
  spawnTimer: number;
  /** distance to the heart per cell, -1 where unreachable */
  flow: number[];
  nextId: number;
  status: 'build' | 'wave' | 'won' | 'lost';
}

export type KeepEvent = 'shoot' | 'hit' | 'pickup' | 'deny' | 'switch' | 'boost';

export function createKeep(seed: number): Keep {
  const keep: Keep = {
    rng: createRng(seed), money: 220, hp: 20, wave: 0, towers: [], enemies: [], beams: [], queue: [],
    spawnTimer: 0, flow: [], nextId: 1, status: 'build',
  };
  keep.flow = flowField(new Set());
  return keep;
}

export const cellKey = (x: number, y: number): number => y * COLS + x;
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const NEIGHBOURS = [[1, 0], [0, 1], [0, -1], [-1, 0]] as const;

/** breadth-first distance from the heart; one field steers every enemy */
export function flowField(blocked: Set<number>): number[] {
  const dist = new Array<number>(COLS * ROWS).fill(-1);
  const queue = [cellKey(HEART.x, HEART.y)];
  dist[queue[0]!] = 0;
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head]!;
    const x = k % COLS;
    const y = Math.floor(k / COLS);
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx;
      const ny = y + dy;
      const nk = cellKey(nx, ny);
      if (inside(nx, ny) && dist[nk] === -1 && !blocked.has(nk)) {
        dist[nk] = dist[k]! + 1;
        queue.push(nk);
      }
    }
  }
  return dist;
}

const blockedSet = (keep: Keep): Set<number> => new Set(keep.towers.map((t) => cellKey(t.x, t.y)));
export const towerAt = (keep: Keep, x: number, y: number): Tower | undefined =>
  keep.towers.find((t) => t.x === x && t.y === y);

export function canBuild(keep: Keep, x: number, y: number): boolean {
  if (!inside(x, y) || towerAt(keep, x, y)) return false;
  if ((x === HEART.x && y === HEART.y) || (x === SPAWN.x && y === SPAWN.y)) return false;
  // never trap an enemy inside the new tower
  if (keep.enemies.some((e) => (Math.round(e.x) === x && Math.round(e.y) === y) || (e.tx === x && e.ty === y))) return false;
  const blocked = blockedSet(keep).add(cellKey(x, y));
  const flow = flowField(blocked);
  if (flow[cellKey(SPAWN.x, SPAWN.y)] === -1) return false;
  return keep.enemies.every((e) => flow[cellKey(e.tx, e.ty)] !== -1);
}

export function build(keep: Keep, x: number, y: number, kind: TowerKind): boolean {
  const { cost } = TOWERS[kind];
  if (keep.money < cost || !canBuild(keep, x, y)) return false;
  keep.money -= cost;
  keep.towers.push({ x, y, kind, level: 1, cooldown: 0, spent: cost });
  keep.flow = flowField(blockedSet(keep));
  return true;
}

export const upgradeCost = (t: Tower): number => Math.round(TOWERS[t.kind].cost * 0.8 * t.level);

export function upgrade(keep: Keep, t: Tower): boolean {
  const cost = upgradeCost(t);
  if (t.level >= 3 || keep.money < cost) return false;
  keep.money -= cost;
  t.spent += cost;
  t.level++;
  return true;
}

export const sellValue = (keep: Keep, t: Tower): number => (keep.wave === 0 ? t.spent : Math.floor(t.spent * 0.7));

export function sell(keep: Keep, t: Tower): void {
  keep.money += sellValue(keep, t);
  keep.towers = keep.towers.filter((other) => other !== t);
  keep.flow = flowField(blockedSet(keep));
}

export function waveEnemies(wave: number): EnemyKind[] {
  const list: EnemyKind[] = [];
  for (let i = 0; i < 6 + wave * 2; i++) {
    if (wave >= 4 && i % 5 === 4) list.push('tank');
    else if (wave >= 2 && i % 3 === 2) list.push('runner');
    else list.push('crawler');
  }
  if (wave === LAST_WAVE) list.push('boss');
  return list;
}

export function startWave(keep: Keep): boolean {
  if (keep.status !== 'build') return false;
  keep.wave++;
  keep.queue = waveEnemies(keep.wave);
  keep.status = 'wave';
  keep.spawnTimer = 0;
  return true;
}

function spawn(keep: Keep, kind: EnemyKind): void {
  const hp = Math.round(ENEMIES[kind].hp * (1 + (keep.wave - 1) * 0.16));
  keep.enemies.push({ id: keep.nextId++, kind, x: SPAWN.x - 0.8, y: SPAWN.y, tx: SPAWN.x, ty: SPAWN.y, hp, maxHp: hp, slow: 0 });
}

/** move towards the target cell, then pick the neighbour closest to the heart; false once it arrives */
function moveEnemy(keep: Keep, e: Enemy): boolean {
  let travel = ENEMIES[e.kind].speed * (e.slow > 0 ? (e.kind === 'boss' ? 0.8 : 0.6) : 1) * DT;
  while (travel > 0) {
    const dx = e.tx - e.x;
    const dy = e.ty - e.y;
    const d = Math.hypot(dx, dy);
    if (d > travel) {
      e.x += (dx / d) * travel;
      e.y += (dy / d) * travel;
      return true;
    }
    e.x = e.tx;
    e.y = e.ty;
    travel -= d;
    if (e.tx === HEART.x && e.ty === HEART.y) return false;
    let best = keep.flow[cellKey(e.tx, e.ty)]!;
    let next: [number, number] | null = null;
    for (const [ox, oy] of NEIGHBOURS) {
      const nx = e.tx + ox;
      const ny = e.ty + oy;
      if (!inside(nx, ny)) continue;
      const value = keep.flow[cellKey(nx, ny)]!;
      if (value !== -1 && value < best) {
        best = value;
        next = [nx, ny];
      }
    }
    if (!next) return true;
    [e.tx, e.ty] = next;
  }
  return true;
}

function fire(keep: Keep, t: Tower, events: Set<KeepEvent>): void {
  const spec = TOWERS[t.kind];
  // aim at the enemy closest to the heart
  let target: Enemy | undefined;
  let bestFlow = Infinity;
  for (const e of keep.enemies) {
    if (e.hp <= 0 || Math.hypot(e.x - t.x, e.y - t.y) > spec.range) continue;
    const value = keep.flow[cellKey(e.tx, e.ty)]!;
    if (value < bestFlow) {
      bestFlow = value;
      target = e;
    }
  }
  if (!target) return;
  t.cooldown = spec.cooldown;
  events.add('shoot');
  const damage = spec.damage * (1 + (t.level - 1) * 0.75);
  const beam = (to: Enemy, from: { x: number; y: number }) =>
    keep.beams.push({ kind: t.kind, fx: from.x, fy: from.y, tx: to.x, ty: to.y, ttl: 0.12 });
  beam(target, t);

  if (t.kind === 'shard') target.hp -= damage;
  else if (t.kind === 'frost') {
    target.hp -= damage;
    target.slow = 1.6 + t.level * 0.4;
  } else if (t.kind === 'ember') {
    const { x, y } = target;
    for (const e of keep.enemies) {
      // shatter: frozen enemies take half again as much from fire
      if (Math.hypot(e.x - x, e.y - y) <= 1.1) e.hp -= damage * (e.slow > 0 ? 1.5 : 1);
    }
  } else {
    const jumps = target.slow > 0 ? 5 : 3;
    const hit = new Set<number>();
    let current: Enemy | undefined = target;
    while (current && hit.size < jumps) {
      current.hp -= damage;
      hit.add(current.id);
      const from: Enemy = current;
      current = keep.enemies.find((e) => !hit.has(e.id) && e.hp > 0 && Math.hypot(e.x - from.x, e.y - from.y) <= 1.6);
      if (current && hit.size < jumps) beam(current, from);
    }
  }
}

export function stepKeep(keep: Keep): KeepEvent[] {
  const events = new Set<KeepEvent>();
  keep.beams = keep.beams.filter((b) => (b.ttl -= DT) > 0);
  if (keep.status !== 'wave') return [];

  keep.spawnTimer -= DT;
  if (keep.spawnTimer <= 0 && keep.queue.length) {
    spawn(keep, keep.queue.shift()!);
    keep.spawnTimer = 0.7;
  }

  keep.enemies = keep.enemies.filter((e) => {
    e.slow = Math.max(0, e.slow - DT);
    if (moveEnemy(keep, e)) return true;
    keep.hp = Math.max(0, keep.hp - ENEMIES[e.kind].leak);
    events.add('hit');
    return false;
  });

  for (const t of keep.towers) {
    t.cooldown -= DT;
    if (t.cooldown <= 0) fire(keep, t, events);
  }

  keep.enemies = keep.enemies.filter((e) => {
    if (e.hp > 0) return true;
    keep.money += ENEMIES[e.kind].bounty;
    return false;
  });

  if (keep.hp <= 0) keep.status = 'lost';
  else if (!keep.queue.length && !keep.enemies.length) {
    if (keep.wave >= LAST_WAVE) keep.status = 'won';
    else {
      keep.status = 'build';
      keep.money += 20 + keep.wave * 5;
      events.add('pickup');
    }
  }
  return [...events];
}

/** a simple maze builder used to prove the waves can be beaten */
export function botBuild(keep: Keep): void {
  const plan: [number, number, TowerKind][] = [];
  const kinds: TowerKind[] = ['shard', 'frost', 'ember', 'shard', 'arc'];
  // alternating walls force a long zig-zag
  for (const [col, from, to] of [[3, 0, 7], [6, 2, 9], [9, 0, 7], [11, 2, 9]] as const) {
    for (let y = from; y <= to; y++) plan.push([col, y, kinds[plan.length % kinds.length]!]);
  }
  for (const [x, y, kind] of plan) if (!towerAt(keep, x, y) && !build(keep, x, y, kind)) break;
  for (const t of keep.towers) if (keep.money > 300) upgrade(keep, t);
}
