import { describe, expect, it } from 'vitest';
import { emptyInput, inputOf } from '@atg/core/sim';
import { createBot, createIsle, REQUIRED_SHARDS, shardCount, stepIsle, type Isle } from '../src/sim/rules';

const apex = (isle: Isle, doubleAt?: number): number => {
  let max = 0;
  stepIsle(isle, inputOf([], ['a']));
  for (let i = 0; i < 90; i++) {
    stepIsle(isle, i === doubleAt ? inputOf([], ['a']) : inputOf(i < 40 ? ['a'] : []));
    max = Math.max(max, isle.hero.y);
  }
  return max;
};

describe('sky isles', () => {
  it('jumps about 2.5 units and higher with a double jump', () => {
    const single = apex(createIsle());
    expect(single).toBeGreaterThan(2.2);
    expect(single).toBeLessThan(2.6);
    expect(apex(createIsle(), 20)).toBeGreaterThan(single + 1);
  });

  it('still jumps just after leaving a ledge', () => {
    const isle = createIsle();
    isle.hero.ground = -1;
    isle.hero.y = 3;
    isle.hero.coyote = 0.09;
    stepIsle(isle, inputOf([], ['a']));
    expect(isle.hero.vy).toBeGreaterThan(8);
    expect(isle.hero.doubled).toBe(false);
  });

  it('returns to the checkpoint after a fall', () => {
    const isle = createIsle();
    isle.hero.x = 40;
    for (let i = 0; i < 120; i++) stepIsle(isle, emptyInput());
    expect(isle.falls).toBe(1);
    expect(isle.hero.y).toBe(0);
  });

  it('can be finished', () => {
    const isle = createIsle();
    const bot = createBot();
    for (let i = 0; i < 60 * 120 && !isle.done; i++) stepIsle(isle, bot(isle));
    const where = `stopped at z=${isle.hero.z.toFixed(1)} y=${isle.hero.y.toFixed(1)} checkpoint=${isle.checkpoint} falls=${isle.falls}`;
    expect(shardCount(isle), where).toBeGreaterThanOrEqual(REQUIRED_SHARDS);
    expect(isle.done, where).toBe(true);
  });
});
