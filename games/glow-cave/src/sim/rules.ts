import type { Color, Level } from './levels';

export const RADIUS = 2;

export type Action = 'up' | 'down' | 'left' | 'right' | 'orb' | `color:${number}`;
export interface Orb { x: number; y: number; color: Color }

export interface Cave {
  x: number;
  y: number;
  color: number;
  orbs: Orb[];
  /** tile indexes of sun doors that have woken */
  opened: number[];
  memory: boolean;
}

export const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

export const width = (level: Level): number => level.rows[0]!.length;
export const tileAt = (level: Level, x: number, y: number): string => level.rows[y]?.[x] ?? '#';

export function createCave(level: Level): Cave {
  const y = level.rows.findIndex((r) => r.includes('P'));
  return { x: level.rows[y]!.indexOf('P'), y, color: 0, orbs: [], opened: [], memory: false };
}

/** walls block light; a diagonal passes if either corner is open */
function reaches(level: Level, sx: number, sy: number, x: number, y: number): boolean {
  const dx = x - sx;
  const dy = y - sy;
  if (Math.abs(dx) + Math.abs(dy) > RADIUS) return false;
  if (Math.abs(dx) === 2) return tileAt(level, sx + dx / 2, sy) !== '#';
  if (Math.abs(dy) === 2) return tileAt(level, sx, sy + dy / 2) !== '#';
  if (dx !== 0 && dy !== 0) return tileAt(level, sx + dx, sy) !== '#' || tileAt(level, sx, sy + dy) !== '#';
  return true;
}

export function isLit(level: Level, cave: Cave, x: number, y: number, color: Color): boolean {
  if (level.colors[cave.color] === color && reaches(level, cave.x, cave.y, x, y)) return true;
  return cave.orbs.some((o) => o.color === color && reaches(level, o.x, o.y, x, y));
}

export function isWalkable(level: Level, cave: Cave, x: number, y: number): boolean {
  switch (tileAt(level, x, y)) {
    case '#':
    case ' ':
      return false;
    case '~':
      return isLit(level, cave, x, y, 'blue');
    case '=':
      return isLit(level, cave, x, y, 'green');
    case '%':
      return isLit(level, cave, x, y, 'red');
    case 'D':
      return cave.opened.includes(y * width(level) + x);
    default:
      return true;
  }
}

function settle(level: Level, cave: Cave): Cave {
  level.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const k = y * row.length + x;
      if (row[x] === 'D' && !cave.opened.includes(k) && isLit(level, cave, x, y, 'red') && isLit(level, cave, x, y, 'green')) {
        cave.opened = [...cave.opened, k];
      }
    }
  });
  if (tileAt(level, cave.x, cave.y) === 'm') cave.memory = true;
  return cave;
}

/** the next state, or null if the action is refused. Never changes `cave`. */
export function apply(level: Level, cave: Cave, action: Action): Cave | null {
  let next: Cave;
  if (action === 'orb') {
    const here = cave.orbs.findIndex((o) => o.x === cave.x && o.y === cave.y);
    if (here >= 0) next = { ...cave, orbs: cave.orbs.filter((_, i) => i !== here) };
    else if (cave.orbs.length < level.orbs) {
      next = { ...cave, orbs: [...cave.orbs, { x: cave.x, y: cave.y, color: level.colors[cave.color]! }] };
    } else return null;
  } else if (action.startsWith('color:')) {
    const color = Number(action.slice(6));
    if (color === cave.color || color >= level.colors.length) return null;
    next = { ...cave, color };
  } else {
    const [dx, dy] = MOVES[action as keyof typeof MOVES];
    next = { ...cave, x: cave.x + dx, y: cave.y + dy };
  }
  // the lantern moves with the player, so judge the tile under the new state
  if (!isWalkable(level, next, next.x, next.y)) return null;
  return settle(level, next);
}

export const isSolved = (level: Level, cave: Cave): boolean => tileAt(level, cave.x, cave.y) === 'E';

const keyOf = (c: Cave): string =>
  `${c.x},${c.y},${c.color},${c.opened.join('.')},${+c.memory},${c.orbs.map((o) => `${o.x}.${o.y}.${o.color}`).sort().join('|')}`;

/** breadth-first search for the shortest solution, or null if there is none */
export function solve(level: Level, from: Cave = createCave(level), needMemory = false): Action[] | null {
  const actions: Action[] = ['up', 'down', 'left', 'right', 'orb', ...level.colors.map((_, i) => `color:${i}` as const)];
  const seen = new Set([keyOf(from)]);
  const queue: { cave: Cave; path: Action[] }[] = [{ cave: from, path: [] }];
  for (let head = 0; head < queue.length && head < 400_000; head++) {
    const { cave, path } = queue[head]!;
    if (isSolved(level, cave) && (!needMemory || cave.memory)) return path;
    for (const action of actions) {
      const next = apply(level, cave, action);
      if (!next) continue;
      const key = keyOf(next);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ cave: next, path: [...path, action] });
    }
  }
  return null;
}
