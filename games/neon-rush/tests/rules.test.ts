import { describe, expect, it } from 'vitest';
import { angleDiff, inputOf } from '@atg/core/sim';
import { botInput, createRush, maxTurn, sectorOf, speedAt, stepRush, wallMask } from '../src/sim/rules';

describe('neon rush', () => {
  it('makes the same track from the same seed', () => {
    expect(createRush(5).rings).toEqual(createRush(5).rings);
  });

  it('opens a wall around its gap', () => {
    const mask = wallMask(Math.PI, 2);
    expect(mask & (1 << sectorOf(Math.PI + 0.1))).toBe(0);
    expect(mask & (1 << sectorOf(Math.PI - 0.1))).toBe(0);
    expect(mask & (1 << sectorOf(0))).not.toBe(0);
  });

  it('does not let a fast ship pass through a wall', () => {
    const rush = createRush(1);
    rush.rings = [{ id: 0, z: 1, kind: 'wall', mask: 0xfff, gap: 0, phase: 0 }];
    rush.distance = 0.99;
    stepRush(rush, inputOf());
    expect(rush.dead).toBe(true);
  });

  it('checks the phase at a gate', () => {
    for (const phase of [0, 1]) {
      const rush = createRush(1);
      rush.rings = [{ id: 0, z: 0.1, kind: 'gate', mask: 0, gap: 0, phase }];
      stepRush(rush, inputOf());
      expect(rush.dead).toBe(phase === 1);
    }
  });

  it('never asks for a turn the player cannot make', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rush = createRush(seed);
      rush.distance = 4000;
      rush.rings = [];
      stepRush(rush, inputOf());
      let previous: { z: number; gap: number } | undefined;
      for (const ring of rush.rings.filter((r) => r.kind === 'wall')) {
        if (previous) {
          const turn = Math.abs(angleDiff(previous.gap, ring.gap));
          expect(turn).toBeLessThanOrEqual(maxTurn(ring.z - previous.z, speedAt(ring.z)) + 1e-6);
        }
        previous = ring;
      }
    }
  });

  it('can be survived for 3 km on 50 seeds', () => {
    const failed: string[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const rush = createRush(seed);
      while (!rush.dead && rush.distance < 3000) stepRush(rush, botInput(rush));
      if (rush.dead) failed.push(`seed ${seed} at ${Math.round(rush.distance)} m`);
    }
    expect(failed).toEqual([]);
  });
});
