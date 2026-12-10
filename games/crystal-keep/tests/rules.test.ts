import { describe, expect, it } from 'vitest';
import { botBuild, build, canBuild, createKeep, LAST_WAVE, ROWS, sell, startWave, stepKeep, type Keep } from '../src/sim/rules';

function play(keep: Keep, builder: (k: Keep) => void): void {
  while (keep.status === 'build') {
    builder(keep);
    startWave(keep);
    for (let i = 0; i < 60 * 300 && (keep.status as string) === 'wave'; i++) stepKeep(keep);
    expect(keep.status as string).not.toBe('wave');
  }
}

describe('crystal keep', () => {
  it('refuses a tower that would close the path', () => {
    const keep = createKeep(1);
    keep.money = 10_000;
    for (let y = 0; y < ROWS - 1; y++) expect(build(keep, 5, y, 'shard')).toBe(true);
    expect(canBuild(keep, 5, ROWS - 1)).toBe(false);
  });

  it('cannot make money by buying and selling', () => {
    const keep = createKeep(1);
    const start = keep.money;
    build(keep, 4, 4, 'shard');
    sell(keep, keep.towers[0]!);
    expect(keep.money).toBe(start);
    keep.wave = 1;
    build(keep, 4, 4, 'shard');
    sell(keep, keep.towers[0]!);
    expect(keep.money).toBeLessThan(start);
  });

  it('is lost without towers', () => {
    const keep = createKeep(1);
    play(keep, () => {});
    expect(keep.status).toBe('lost');
    expect(keep.hp).toBe(0);
  });

  it('can be won with a maze', () => {
    const keep = createKeep(1);
    play(keep, botBuild);
    expect({ status: keep.status, wave: keep.wave }).toEqual({ status: 'won', wave: LAST_WAVE });
  });
});
