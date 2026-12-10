import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/sim/levels';
import { apply, createCave, solve, width } from '../src/sim/rules';

describe('glow cave', () => {
  it('has well formed levels', () => {
    for (const level of LEVELS) {
      expect(level.rows.every((r) => r.length === width(level)), level.name).toBe(true);
      expect(level.rows.join('').split('P'), level.name).toHaveLength(2);
      expect(level.rows.join('').split('E'), level.name).toHaveLength(2);
      expect(level.rows.join(''), level.name).toMatch(/^[#. ~=%DPEm]+$/);
    }
  });

  it('refuses to change colour while the ice is underfoot', () => {
    const level = LEVELS[0]!;
    let cave = apply(level, createCave(level), 'color:1')!;
    cave = apply(level, apply(level, cave, 'right')!, 'right')!;
    expect(apply(level, cave, 'color:0')).toBeNull();
  });

  it.each(LEVELS.map((level, i) => [i + 1, level.name, level] as const))('level %i "%s" can be solved', (_, __, level) => {
    expect(solve(level)).not.toBeNull();
  });

  it('can collect every memory shard and still leave', () => {
    for (const level of LEVELS.filter((l) => l.rows.some((r) => r.includes('m')))) {
      expect(solve(level, createCave(level), true), level.name).not.toBeNull();
    }
  });

  it('needs the orbs in every level that has them', () => {
    for (const level of LEVELS.filter((l) => l.orbs > 0)) {
      expect(solve({ ...level, orbs: 0 }), level.name).toBeNull();
    }
  });
});
