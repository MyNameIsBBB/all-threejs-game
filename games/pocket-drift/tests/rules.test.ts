import { describe, expect, it } from 'vitest';
import { emptyInput, inputOf } from '@atg/core/sim';
import { botInput, chargeLevel, createRace, HALF_WIDTH, LAPS, nearestSample, stepRace, TRACK } from '../src/sim/rules';

describe('pocket drift', () => {
  it('has three boost levels', () => {
    expect([0.5, 0.8, 1.6, 3].map(chargeLevel)).toEqual([0, 1, 2, 3]);
  });

  it('holds the car on the grid during the countdown', () => {
    const race = createRace();
    for (let i = 0; i < 120; i++) stepRace(race, inputOf(['up']));
    expect(race.time).toBe(0);
    expect(race.car.progress).toBe(0);
  });

  it('keeps a fast car inside the walls', () => {
    const race = createRace();
    race.countdown = 0;
    for (let i = 0; i < 600; i++) {
      stepRace(race, inputOf(['up', 'left']));
      const p = TRACK[nearestSample(race.car.x, race.car.z, race.car.index)]!;
      expect(Math.hypot(race.car.x - p.x, race.car.z - p.z)).toBeLessThanOrEqual(HALF_WIDTH + 2.01);
    }
  });

  it('does not count a lap driven backwards', () => {
    const race = createRace();
    race.countdown = 0;
    for (let i = 0; i < 600; i++) stepRace(race, inputOf(['down']));
    expect(race.lap).toBe(0);
  });

  it('can be finished', () => {
    const race = createRace();
    for (let i = 0; i < 60 * 150 && !race.finished; i++) stepRace(race, race.countdown > 0 ? emptyInput() : botInput(race.car));
    expect(race.lapTimes).toHaveLength(LAPS);
    expect(race.time).toBeLessThan(90);
  });
});
